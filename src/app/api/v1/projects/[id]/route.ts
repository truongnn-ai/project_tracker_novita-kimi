import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { withWorkspaceAuth, requireRole } from "@/lib/auth/middleware";
import { success, error } from "@/lib/api-response";
import { ApiError } from "@/lib/errors";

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

    const project = await prisma.project.findUnique({
      where: { id: params.id, workspaceId },
    });

    return success({ project });
  } catch (err) {
    return error(err as Error);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const workspaceId = await getProjectWorkspaceId(params.id);
    const ctx = await withWorkspaceAuth(req, workspaceId);
    requireRole(ctx, "member");

    const body = await req.json();
    const project = await prisma.project.update({
      where: { id: params.id, workspaceId },
      data: body,
    });

    return success({ project });
  } catch (err) {
    return error(err as Error);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const workspaceId = await getProjectWorkspaceId(params.id);
    const ctx = await withWorkspaceAuth(req, workspaceId);
    requireRole(ctx, "admin");

    await prisma.project.delete({ where: { id: params.id, workspaceId } });

    return success({ ok: true });
  } catch (err) {
    return error(err as Error);
  }
}
