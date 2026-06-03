import { NextRequest } from "next/server";
import { verifyAccessToken } from "./jwt";
import { prisma } from "@/lib/prisma";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { WorkspaceRole } from "@prisma/client";

const ROLE_WEIGHT: Record<WorkspaceRole, number> = {
  owner: 4,
  admin: 3,
  member: 2,
  viewer: 1,
};

export interface AuthContext {
  userId: string;
  email: string;
  workspaceId?: string;
  role?: WorkspaceRole;
}

export async function withAuth(req: NextRequest): Promise<AuthContext> {
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) {
    throw UnauthorizedError;
  }

  const token = header.slice(7);
  const payload = await verifyAccessToken(token);

  return { userId: payload.sub, email: payload.email };
}

export async function withWorkspaceAuth(
  req: NextRequest,
  workspaceId: string
): Promise<AuthContext> {
  const ctx = await withAuth(req);

  const member = await prisma.workspaceMember.findUnique({
    where: { userId_workspaceId: { userId: ctx.userId, workspaceId } },
  });

  if (!member) {
    throw ForbiddenError;
  }

  return { ...ctx, workspaceId, role: member.role };
}

export function requireRole(ctx: AuthContext, minRole: WorkspaceRole) {
  if (!ctx.role || ROLE_WEIGHT[ctx.role] < ROLE_WEIGHT[minRole]) {
    throw ForbiddenError;
  }
}
