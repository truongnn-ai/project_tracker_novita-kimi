import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/password";
import { createAccessToken } from "@/lib/auth/jwt";
import { createRefreshToken } from "@/lib/auth/tokens";
import { loginSchema } from "@/lib/validators";
import { success, error } from "@/lib/api-response";
import { ApiError } from "@/lib/errors";
import { cookies } from "next/headers";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.parse(body);

    const user = await prisma.user.findUnique({ where: { email: parsed.email } });
    if (!user) throw new ApiError("INVALID_CREDENTIALS", "Invalid email or password", 401);

    const valid = await verifyPassword(parsed.password, user.passwordHash);
    if (!valid) throw new ApiError("INVALID_CREDENTIALS", "Invalid email or password", 401);

    const accessToken = await createAccessToken({ sub: user.id, email: user.email });
    const refreshToken = await createRefreshToken(user.id);

    cookies().set("refresh_token", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 30 * 24 * 60 * 60,
      path: "/",
    });

    return success({ user: { id: user.id, email: user.email }, accessToken });
  } catch (err) {
    return error(err as Error);
  }
}
