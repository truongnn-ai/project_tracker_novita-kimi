import { NextRequest } from "next/server";
import { revokeRefreshToken, hashToken } from "@/lib/auth/tokens";
import { success, error } from "@/lib/api-response";
import { cookies } from "next/headers";

export async function POST(req: NextRequest) {
  try {
    const token = cookies().get("refresh_token")?.value;
    if (token) {
      await revokeRefreshToken(hashToken(token));
    }
    cookies().delete("refresh_token");
    return success({ ok: true });
  } catch (err) {
    return error(err as Error);
  }
}
