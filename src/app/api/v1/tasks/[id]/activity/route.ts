import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { withWorkspaceAuth, requireRole } from "@/lib/auth/middleware";
import { success, error } from "@/lib/api-response";
import { ApiError } from "@/lib/errors";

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

    const logs = await prisma.activityLog.findMany({
      where: { taskId: params.id },
      include: { actor: { select: { id: true, email: true } } },
      orderBy: { createdAt: "desc" },
    });

    return success({ logs });
  } catch (err) {
    return error(err as Error);
  }
}
