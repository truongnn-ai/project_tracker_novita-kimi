"use client";

import { useEffect, useState } from "react";
import { TaskCard } from "./task-card";
import { TaskDetail } from "./task-detail";

const STATUSES = ["todo", "in_progress", "in_review", "done"] as const;

type Status = (typeof STATUSES)[number];

interface Task {
  id: string;
  title: string;
  status: Status;
  priority: string;
  assignee?: { email: string } | null;
}

export function KanbanBoard({ workspaceId, projectId }: { workspaceId: string; projectId: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  useEffect(() => {
    load();
    const token = localStorage.getItem("access_token");
    const sse = new EventSource(`/api/sse/workspaces/${workspaceId}?token=${token}`);
    sse.onmessage = (e) => {
      const event = JSON.parse(e.data);
      if (event.type?.startsWith("task:")) {
        load();
      }
    };
    return () => sse.close();
  }, [workspaceId, projectId]);

  async function load() {
    const token = localStorage.getItem("access_token");
    const res = await fetch(`/api/v1/projects/${projectId}/tasks`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    setTasks(data.data?.tasks ?? []);
  }

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    const token = localStorage.getItem("access_token");
    await fetch(`/api/v1/projects/${projectId}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title }),
    });
    setTitle("");
    load();
  }

  async function moveTask(taskId: string, status: Status) {
    const token = localStorage.getItem("access_token");
    await fetch(`/api/v1/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status }),
    });
    load();
  }

  return (
    <div>
      <form onSubmit={createTask} className="flex gap-2 mb-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New task title"
          className="border rounded px-2 py-1 flex-1"
          required
        />
        <button type="submit" className="bg-blue-600 text-white px-3 py-1 rounded text-sm">
          Add Task
        </button>
      </form>

      <div className="grid grid-cols-4 gap-4">
        {STATUSES.map((status) => (
          <div key={status} className="bg-gray-100 rounded p-3">
            <h3 className="text-sm font-semibold uppercase text-gray-600 mb-2">{status.replace("_", " ")}</h3>
            <div className="space-y-2">
              {tasks
                .filter((t) => t.status === status)
                .map((task) => (
                  <TaskCard key={task.id} task={task} onMove={moveTask} onClick={() => setSelectedTaskId(task.id)} />
                ))}
            </div>
          </div>
        ))}
      </div>
      {selectedTaskId && (
        <TaskDetail taskId={selectedTaskId} workspaceId={workspaceId} onClose={() => setSelectedTaskId(null)} />
      )}
    </div>
  );
}
