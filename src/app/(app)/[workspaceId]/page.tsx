"use client";

import { ProjectList } from "@/components/project-list";

export default function WorkspacePage({ params }: { params: { workspaceId: string } }) {
  return (
    <div>
      <ProjectList workspaceId={params.workspaceId} />
    </div>
  );
}
