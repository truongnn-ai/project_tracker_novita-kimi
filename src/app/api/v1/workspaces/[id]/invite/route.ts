import { NextRequest } from "next/server";
import { withWorkspaceAuth, requireRole } from "@/lib/auth/middleware";
import { randomBytes } from "crypto";
import { success, error } from "@/lib/api-response";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const ctx = await withWorkspaceAuth(req, params.id);
    requireRole(ctx, "admin");

    const token = randomBytes(16).toString("hex");
    return success({ inviteToken: token });
  } catch (err) {
    return error(err as Error);
  }
}
