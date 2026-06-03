import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { withWorkspaceAuth, requireRole } from "@/lib/auth/middleware";
import { canTransition } from "@/lib/state-machine";
import { taskUpdateSchema } from "@/lib/validators";
import { success, error } from "@/lib/api-response";
import { ApiError } from "@/lib/errors";
import { emitToWorkspace } from "@/lib/sse";

async function getTaskContext(taskId: string) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { project: true },
  });
  if (!task) throw new ApiError("NOT_FOUND", "Task not found", 404);
  return { workspaceId: task.project.workspaceId, task };
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await getTaskContext(params.id);
    const ctx = await withWorkspaceAuth(req, workspaceId);
    requireRole(ctx, "viewer");

    const task = await prisma.task.findUnique({
      where: { id: params.id, project: { workspaceId } },
      include: { assignee: { select: { id: true, email: true } } },
    });

    return success({ task });
  } catch (err) {
    return error(err as Error);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId, task } = await getTaskContext(params.id);
    const ctx = await withWorkspaceAuth(req, workspaceId);
    requireRole(ctx, "member");

    const body = await req.json();
    const parsed = taskUpdateSchema.parse(body);

    if (parsed.status && !canTransition(task.status, parsed.status)) {
      throw new ApiError("INVALID_TRANSITION", `Cannot transition from ${task.status} to ${parsed.status}`, 400);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const t = await tx.task.update({
        where: { id: params.id },
        data: {
          ...parsed,
          dueDate: parsed.dueDate ? new Date(parsed.dueDate) : undefined,
        },
      });

      if (parsed.status) {
        await tx.activityLog.create({
          data: {
            taskId: t.id,
            actorId: ctx.userId,
            type: "status_changed",
            meta: { from: task.status, to: parsed.status },
          },
        });
      }

      if (parsed.assigneeId !== undefined) {
        await tx.activityLog.create({
          data: {
            taskId: t.id,
            actorId: ctx.userId,
            type: parsed.assigneeId ? "assigned" : "unassigned",
            meta: parsed.assigneeId ? { to: parsed.assigneeId } : { from: task.assigneeId },
          },
        });
      }

      return t;
    });

    emitToWorkspace(workspaceId, { type: "task:updated", data: updated });

    return success({ task: updated });
  } catch (err) {
    return error(err as Error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId } = await getTaskContext(params.id);
    const ctx = await withWorkspaceAuth(req, workspaceId);
    requireRole(ctx, "admin");

    await prisma.task.delete({ where: { id: params.id } });
    return success({ ok: true });
  } catch (err) {
    return error(err as Error);
  }
}
