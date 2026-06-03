import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { withWorkspaceAuth, requireRole } from "@/lib/auth/middleware";
import { projectCreateSchema } from "@/lib/validators";
import { success, error } from "@/lib/api-response";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const ctx = await withWorkspaceAuth(req, params.id);
    requireRole(ctx, "viewer");

    const projects = await prisma.project.findMany({
      where: { workspaceId: params.id },
    });

    return success({ projects });
  } catch (err) {
    return error(err as Error);
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const ctx = await withWorkspaceAuth(req, params.id);
    requireRole(ctx, "member");

    const body = await req.json();
    const parsed = projectCreateSchema.parse(body);

    const project = await prisma.project.create({
      data: {
        name: parsed.name,
        description: parsed.description,
        workspaceId: params.id,
      },
    });

    return success({ project }, 201);
  } catch (err) {
    return error(err as Error);
  }
}
