"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Project {
  id: string;
  name: string;
  description: string | null;
}

export function ProjectList({ workspaceId }: { workspaceId: string }) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [name, setName] = useState("");

  useEffect(() => {
    load();
  }, [workspaceId]);

  async function load() {
    const token = localStorage.getItem("access_token");
    const res = await fetch(`/api/v1/workspaces/${workspaceId}/projects`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    setProjects(data.data?.projects ?? []);
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const token = localStorage.getItem("access_token");
    await fetch(`/api/v1/workspaces/${workspaceId}/projects`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name }),
    });
    setName("");
    load();
  }

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Projects</h2>
      <form onSubmit={create} className="flex gap-2 mb-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New project name"
          className="border rounded px-2 py-1 flex-1"
          required
        />
        <button type="submit" className="bg-blue-600 text-white px-3 py-1 rounded text-sm">
          Create
        </button>
      </form>
      <div className="grid gap-3">
        {projects.map((p) => (
          <Link
            key={p.id}
            href={`/${workspaceId}/projects/${p.id}`}
            className="block p-4 bg-white rounded border hover:shadow"
          >
            <h3 className="font-medium">{p.name}</h3>
            {p.description && <p className="text-sm text-gray-500">{p.description}</p>}
          </Link>
        ))}
      </div>
    </div>
  );
}
