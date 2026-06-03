import { NextRequest } from "next/server";
import { withWorkspaceAuth } from "@/lib/auth/middleware";
import { getWorkspaceEmitter } from "@/lib/sse";
import { verifyAccessToken } from "@/lib/auth/jwt";

export async function GET(req: NextRequest, { params }: { params: { workspaceId: string } }) {
  const token = req.nextUrl.searchParams.get("token");
  if (!token) {
    return new Response("Missing token", { status: 401 });
  }

  try {
    const payload = await verifyAccessToken(token);
    await withWorkspaceAuth(req, params.workspaceId);
  } catch {
    return new Response("Unauthorized", { status: 401 });
  }

  const emitter = getWorkspaceEmitter(params.workspaceId);

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const send = (data: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      };

      send({ type: "connected" });

      const handler = (event: unknown) => send(event);
      emitter.on("event", handler);

      const interval = setInterval(() => {
        controller.enqueue(encoder.encode(":heartbeat\n\n"));
      }, 30000);

      req.signal.addEventListener("abort", () => {
        clearInterval(interval);
        emitter.off("event", handler);
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
