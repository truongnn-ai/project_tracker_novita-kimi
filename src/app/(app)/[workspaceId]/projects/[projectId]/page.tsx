"use client";

import { KanbanBoard } from "@/components/kanban-board";

export default function ProjectBoardPage({ params }: { params: { workspaceId: string; projectId: string } }) {
  return (
    <div>
      <KanbanBoard workspaceId={params.workspaceId} projectId={params.projectId} />
    </div>
  );
}
