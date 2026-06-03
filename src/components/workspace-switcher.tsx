"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";

interface Workspace {
  id: string;
  name: string;
  members: { role: string }[];
}

export function WorkspaceSwitcher() {
  const router = useRouter();
  const params = useParams();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    fetch("/api/v1/workspaces", { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => r.json())
      .then((data) => setWorkspaces(data.data?.workspaces ?? []));
  }, []);

  const currentId = params.workspaceId as string;

  return (
    <select
      value={currentId ?? ""}
      onChange={(e) => {
        if (e.target.value) router.push(`/${e.target.value}`);
      }}
      className="border rounded px-2 py-1 text-sm"
    >
      <option value="">Select workspace</option>
      {workspaces.map((ws) => (
        <option key={ws.id} value={ws.id}>
          {ws.name}
        </option>
      ))}
    </select>
  );
}
