import { NextRequest } from "next/server";
import { verifyRefreshToken } from "@/lib/auth/tokens";
import { createAccessToken } from "@/lib/auth/jwt";
import { prisma } from "@/lib/prisma";
import { success, error } from "@/lib/api-response";
import { ApiError } from "@/lib/errors";
import { cookies } from "next/headers";

export async function POST(req: NextRequest) {
  try {
    const token = cookies().get("refresh_token")?.value;
    if (!token) throw new ApiError("NO_REFRESH_TOKEN", "No refresh token", 401);

    const record = await verifyRefreshToken(token);
    if (!record) throw new ApiError("INVALID_REFRESH_TOKEN", "Invalid refresh token", 401);

    const user = await prisma.user.findUnique({ where: { id: record.userId } });
    if (!user) throw new ApiError("USER_NOT_FOUND", "User not found", 401);

    const accessToken = await createAccessToken({ sub: user.id, email: user.email });
    return success({ accessToken });
  } catch (err) {
    return error(err as Error);
  }
}
