import { TaskStatus } from "@prisma/client";

const ALLOWED: Record<TaskStatus, TaskStatus[]> = {
  todo: ["in_progress"],
  in_progress: ["in_review"],
  in_review: ["done"],
  done: ["in_progress"],
};

export function canTransition(from: TaskStatus, to: TaskStatus): boolean {
  if (from === to) return false;
  return ALLOWED[from]?.includes(to) ?? false;
}
