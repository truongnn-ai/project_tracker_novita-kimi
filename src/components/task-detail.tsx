"use client";

import { useEffect, useState } from "react";

interface Comment {
  id: string;
  content: string;
  author: { email: string };
  createdAt: string;
}

interface Log {
  id: string;
  type: string;
  actor: { email: string } | null;
  createdAt: string;
}

export function TaskDetail({ taskId, workspaceId, onClose }: { taskId: string; workspaceId: string; onClose: () => void }) {
  const [task, setTask] = useState<any>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [newComment, setNewComment] = useState("");

  useEffect(() => {
    load();
  }, [taskId]);

  async function load() {
    const token = localStorage.getItem("access_token");
    const [taskRes, commentsRes, logsRes] = await Promise.all([
      fetch(`/api/v1/tasks/${taskId}`, { headers: { Authorization: `Bearer ${token}` } }),
      fetch(`/api/v1/tasks/${taskId}/comments`, { headers: { Authorization: `Bearer ${token}` } }),
      fetch(`/api/v1/tasks/${taskId}/activity`, { headers: { Authorization: `Bearer ${token}` } }),
    ]);
    const [taskData, commentsData, logsData] = await Promise.all([taskRes.json(), commentsRes.json(), logsRes.json()]);
    setTask(taskData.data?.task);
    setComments(commentsData.data?.comments ?? []);
    setLogs(logsData.data?.logs ?? []);
  }

  async function submitComment(e: React.FormEvent) {
    e.preventDefault();
    const token = localStorage.getItem("access_token");
    await fetch(`/api/v1/tasks/${taskId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ content: newComment }),
    });
    setNewComment("");
    load();
  }

  if (!task) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex justify-end z-50">
      <div className="w-full max-w-md bg-white h-full overflow-auto p-4">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-bold">{task.title}</h2>
          <button onClick={onClose} className="text-gray-500">&times;</button>
        </div>
        <p className="text-sm text-gray-600 mb-4">{task.description ?? "No description"}</p>
        <div className="flex gap-2 text-xs text-gray-500 mb-4">
          <span className="bg-gray-100 px-2 py-1 rounded">{task.status}</span>
          <span className="bg-gray-100 px-2 py-1 rounded">{task.priority}</span>
          {task.assignee && <span>Assignee: {task.assignee.email}</span>}
        </div>

        <h3 className="font-semibold text-sm mb-2">Comments</h3>
        <div className="space-y-2 mb-4">
          {comments.map((c) => (
            <div key={c.id} className="text-sm border rounded p-2">
              <p className="text-xs text-gray-500 mb-1">{c.author.email}</p>
              <p>{c.content}</p>
            </div>
          ))}
        </div>
        <form onSubmit={submitComment} className="flex gap-2 mb-6">
          <input
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Add a comment"
            className="border rounded px-2 py-1 flex-1 text-sm"
            required
          />
          <button type="submit" className="bg-blue-600 text-white px-3 py-1 rounded text-sm">
            Post
          </button>
        </form>

        <h3 className="font-semibold text-sm mb-2">Activity</h3>
        <div className="space-y-1 text-xs text-gray-600">
          {logs.map((l) => (
            <div key={l.id}>
              {l.type} by {l.actor?.email ?? "system"}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
