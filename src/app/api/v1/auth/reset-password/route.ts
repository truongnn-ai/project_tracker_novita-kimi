import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { randomBytes, createHash } from "crypto";
import { emailSchema } from "@/lib/validators";
import { success, error } from "@/lib/api-response";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = emailSchema.parse(body.email);

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return success({ ok: true });

    const token = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await prisma.passwordResetToken.create({
      data: { userId: user.id, tokenHash, expiresAt },
    });

    console.log(`[PASSWORD RESET] Email: ${email} | Token: ${token}`);
    return success({ ok: true });
  } catch (err) {
    return error(err as Error);
  }
}
