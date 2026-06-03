import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { withWorkspaceAuth } from "@/lib/auth/middleware";
import { success, error } from "@/lib/api-response";
import { ApiError } from "@/lib/errors";

async function getCommentWorkspaceId(commentId: string) {
  const comment = await prisma.comment.findUnique({
    where: { id: commentId },
    include: { task: { include: { project: true } } },
  });
  if (!comment) throw new ApiError("NOT_FOUND", "Comment not found", 404);
  return { workspaceId: comment.task.project.workspaceId, comment };
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { workspaceId, comment } = await getCommentWorkspaceId(params.id);
    const ctx = await withWorkspaceAuth(req, workspaceId);

    const isOwner = comment.authorId === ctx.userId;
    const canDeleteOthers = ctx.role === "owner" || ctx.role === "admin";

    if (!isOwner && !canDeleteOthers) {
      throw new ApiError("FORBIDDEN", "Cannot delete this comment", 403);
    }

    if (!isOwner && ctx.role === "admin") {
      const authorMember = await prisma.workspaceMember.findUnique({
        where: { userId_workspaceId: { userId: comment.authorId, workspaceId } },
      });
      if (authorMember?.role === "owner") {
        throw new ApiError("FORBIDDEN", "Cannot delete owner's comment", 403);
      }
    }

    await prisma.comment.delete({ where: { id: params.id } });
    return success({ ok: true });
  } catch (err) {
    return error(err as Error);
  }
}
