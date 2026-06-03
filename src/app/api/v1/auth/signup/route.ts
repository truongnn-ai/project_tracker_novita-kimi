import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";
import { createAccessToken } from "@/lib/auth/jwt";
import { createRefreshToken } from "@/lib/auth/tokens";
import { signupSchema } from "@/lib/validators";
import { success, error } from "@/lib/api-response";
import { ApiError } from "@/lib/errors";
import { cookies } from "next/headers";
import { ensureJobsStarted } from "@/lib/init";

export async function POST(req: NextRequest) {
  await ensureJobsStarted();
  try {
    const body = await req.json();
    const parsed = signupSchema.parse(body);

    const existing = await prisma.user.findUnique({
      where: { email: parsed.email },
    });
    if (existing) throw new ApiError("EMAIL_EXISTS", "Email already registered", 409);

    const passwordHash = await hashPassword(parsed.password);
    const user = await prisma.user.create({
      data: { email: parsed.email, passwordHash },
    });

    const accessToken = await createAccessToken({ sub: user.id, email: user.email });
    const refreshToken = await createRefreshToken(user.id);

    cookies().set("refresh_token", refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 30 * 24 * 60 * 60,
      path: "/",
    });

    return success({ user: { id: user.id, email: user.email }, accessToken }, 201);
  } catch (err) {
    return error(err as Error);
  }
}
