import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { withAuth } from "@/lib/auth/middleware";
import { success, error } from "@/lib/api-response";
import { ApiError } from "@/lib/errors";

export async function POST(req: NextRequest) {
  try {
    const ctx = await withAuth(req);
    const { workspaceId } = await req.json();

    const existing = await prisma.workspaceMember.findUnique({
      where: { userId_workspaceId: { userId: ctx.userId, workspaceId } },
    });
    if (existing) throw new ApiError("ALREADY_MEMBER", "Already a member", 409);

    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId },
    });
    if (!workspace) throw new ApiError("NOT_FOUND", "Workspace not found", 404);

    await prisma.workspaceMember.create({
      data: { userId: ctx.userId, workspaceId, role: "member" },
    });

    return success({ workspace });
  } catch (err) {
    return error(err as Error);
  }
}
