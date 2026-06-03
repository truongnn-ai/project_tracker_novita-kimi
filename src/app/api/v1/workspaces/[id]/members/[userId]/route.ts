import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { withWorkspaceAuth, requireRole } from "@/lib/auth/middleware";
import { WorkspaceRole } from "@prisma/client";
import { success, error } from "@/lib/api-response";
import { ApiError } from "@/lib/errors";

export async function PATCH(req: NextRequest, { params }: { params: { id: string; userId: string } }) {
  try {
    const ctx = await withWorkspaceAuth(req, params.id);
    requireRole(ctx, "admin");

    const { role } = await req.json();
    if (!Object.values(WorkspaceRole).includes(role)) {
      throw new ApiError("INVALID_ROLE", "Invalid role", 400);
    }

    const target = await prisma.workspaceMember.findUnique({
      where: { userId_workspaceId: { userId: params.userId, workspaceId: params.id } },
    });
    if (target?.role === "owner") {
      throw new ApiError("FORBIDDEN", "Cannot modify owner role", 403);
    }

    await prisma.workspaceMember.update({
      where: { userId_workspaceId: { userId: params.userId, workspaceId: params.id } },
      data: { role },
    });

    return success({ ok: true });
  } catch (err) {
    return error(err as Error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string; userId: string } }) {
  try {
    const ctx = await withWorkspaceAuth(req, params.id);
    requireRole(ctx, "admin");

    const target = await prisma.workspaceMember.findUnique({
      where: { userId_workspaceId: { userId: params.userId, workspaceId: params.id } },
    });
    if (target?.role === "owner") {
      throw new ApiError("FORBIDDEN", "Cannot remove owner", 403);
    }

    await prisma.workspaceMember.delete({
      where: { userId_workspaceId: { userId: params.userId, workspaceId: params.id } },
    });

    return success({ ok: true });
  } catch (err) {
    return error(err as Error);
  }
}
