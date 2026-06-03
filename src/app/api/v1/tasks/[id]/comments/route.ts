import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { withWorkspaceAuth, requireRole } from "@/lib/auth/middleware";
import { commentCreateSchema } from "@/lib/validators";
import { success, error } from "@/lib/api-response";
import { ApiError } from "@/lib/errors";
import { emitToWorkspace } from "@/lib/sse";

async function getTaskWorkspaceId(taskId: string) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { project: true },
  });
  if (!task) throw new ApiError("NOT_FOUND", "Task not found", 404);
  return task.project.workspaceId;
}

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const workspaceId = await getTaskWorkspaceId(params.id);
    const ctx = await withWorkspaceAuth(req, workspaceId);
    requireRole(ctx, "viewer");

    const comments = await prisma.comment.findMany({
      where: { taskId: params.id },
      include: { author: { select: { id: true, email: true } } },
      orderBy: { createdAt: "asc" },
    });

    return success({ comments });
  } catch (err) {
    return error(err as Error);
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const workspaceId = await getTaskWorkspaceId(params.id);
    const ctx = await withWorkspaceAuth(req, workspaceId);
    requireRole(ctx, "member");

    const body = await req.json();
    const parsed = commentCreateSchema.parse(body);

    const comment = await prisma.$transaction(async (tx) => {
      const c = await tx.comment.create({
        data: {
          content: parsed.content,
          parentId: parsed.parentId ?? null,
          taskId: params.id,
          authorId: ctx.userId,
        },
      });

      await tx.activityLog.create({
        data: {
          taskId: params.id,
          actorId: ctx.userId,
          type: "commented",
          meta: { commentId: c.id },
        },
      });

      return c;
    });

    emitToWorkspace(workspaceId, { type: "comment:created", data: comment });

    return success({ comment }, 201);
  } catch (err) {
    return error(err as Error);
  }
}
