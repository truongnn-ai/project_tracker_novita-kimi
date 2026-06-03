import { EventEmitter } from "events";

const emitters = new Map<string, EventEmitter>();

export function getWorkspaceEmitter(workspaceId: string): EventEmitter {
  if (!emitters.has(workspaceId)) {
    emitters.set(workspaceId, new EventEmitter());
  }
  return emitters.get(workspaceId)!;
}

export type SSEEvent =
  | { type: "task:created"; data: unknown }
  | { type: "task:updated"; data: unknown }
  | { type: "task:deleted"; data: { id: string } }
  | { type: "comment:created"; data: unknown }
  | { type: "comment:deleted"; data: { id: string } };

export function emitToWorkspace(workspaceId: string, event: SSEEvent) {
  const emitter = getWorkspaceEmitter(workspaceId);
  emitter.emit("event", event);
}
