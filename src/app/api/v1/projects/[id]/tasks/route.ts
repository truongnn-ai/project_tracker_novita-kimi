import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { withWorkspaceAuth, requireRole } from "@/lib/auth/middleware";
import { taskCreateSchema } from "@/lib/validators";
import { success, error } from "@/lib/api-response";
import { ApiError } from "@/lib/errors";
import { emitToWorkspace } from "@/lib/sse";

async function getProjectWorkspaceId(projectId: string) {
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) throw new ApiError("NOT_FOUND", "Project not found", 404);
  return project.workspaceId;
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const workspaceId = await getProjectWorkspaceId(params.id);
    const ctx = await withWorkspaceAuth(req, workspaceId);
    requireRole(ctx, "viewer");

    const tasks = await prisma.task.findMany({
      where: { projectId: params.id, project: { workspaceId } },
      include: { assignee: { select: { id: true, email: true } } },
    });

    return success({ tasks });
  } catch (err) {
    return error(err as Error);
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const workspaceId = await getProjectWorkspaceId(params.id);
    const ctx = await withWorkspaceAuth(req, workspaceId);
    requireRole(ctx, "member");

    const body = await req.json();
    const parsed = taskCreateSchema.parse(body);

    const task = await prisma.$transaction(async (tx) => {
      const t = await tx.task.create({
        data: {
          title: parsed.title,
          description: parsed.description,
          priority: parsed.priority ?? "med",
          dueDate: parsed.dueDate ? new Date(parsed.dueDate) : null,
          projectId: params.id,
        },
      });

      await tx.activityLog.create({
        data: {
          taskId: t.id,
          actorId: ctx.userId,
          type: "created",
        },
      });

      return t;
    });

    emitToWorkspace(workspaceId, { type: "task:created", data: task });

    return success({ task }, 201);
  } catch (err) {
    return error(err as Error);
  }
}
