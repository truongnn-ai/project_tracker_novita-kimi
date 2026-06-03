"use client";

interface Task {
  id: string;
  title: string;
  status: string;
  priority: string;
  assignee?: { email: string } | null;
}

export function TaskCard({
  task,
  onMove,
  onClick,
}: {
  task: Task;
  onMove: (id: string, status: string) => void;
  onClick?: () => void;
}) {
  const nextStatus = getNextStatus(task.status);

  return (
    <div
      className="bg-white rounded border p-3 shadow-sm cursor-pointer"
      onClick={onClick}
    >
      <p className="font-medium text-sm">{task.title}</p>
      <div className="flex items-center gap-2 mt-1">
        <span className="text-xs px-1.5 py-0.5 bg-gray-200 rounded">{task.priority}</span>
        {task.assignee && <span className="text-xs text-gray-500">{task.assignee.email}</span>}
      </div>
      {nextStatus && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onMove(task.id, nextStatus);
          }}
          className="mt-2 text-xs text-blue-600 hover:underline"
        >
          Move to {nextStatus.replace("_", " ")}
        </button>
      )}
    </div>
  );
}

function getNextStatus(status: string): string | null {
  const map: Record<string, string> = {
    todo: "in_progress",
    in_progress: "in_review",
    in_review: "done",
  };
  return map[status] ?? null;
}
