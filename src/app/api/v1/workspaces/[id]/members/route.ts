import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { withWorkspaceAuth, requireRole } from "@/lib/auth/middleware";
import { success, error } from "@/lib/api-response";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const ctx = await withWorkspaceAuth(req, params.id);
    requireRole(ctx, "member");

    const members = await prisma.workspaceMember.findMany({
      where: { workspaceId: params.id },
      include: { user: { select: { id: true, email: true } } },
    });

    return success({ members });
  } catch (err) {
    return error(err as Error);
  }
}
