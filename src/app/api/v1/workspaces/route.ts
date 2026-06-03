import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { withAuth } from "@/lib/auth/middleware";
import { workspaceCreateSchema } from "@/lib/validators";
import { success, error } from "@/lib/api-response";
import { ApiError } from "@/lib/errors";

export async function GET(req: NextRequest) {
  try {
    const ctx = await withAuth(req);
    const workspaces = await prisma.workspace.findMany({
      where: { members: { some: { userId: ctx.userId } } },
      include: { members: { where: { userId: ctx.userId }, select: { role: true } } },
    });
    return success({ workspaces });
  } catch (err) {
    return error(err as Error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const ctx = await withAuth(req);
    const body = await req.json();
    const parsed = workspaceCreateSchema.parse(body);

    const slug = parsed.name.toLowerCase().replace(/\s+/g, "-") + "-" + Date.now();

    const workspace = await prisma.workspace.create({
      data: {
        name: parsed.name,
        slug,
        members: { create: { userId: ctx.userId, role: "owner" } },
      },
    });

    return success({ workspace }, 201);
  } catch (err) {
    return error(err as Error);
  }
}
