import { boss } from "./boss";
import { prisma } from "@/lib/prisma";

export async function registerHandlers() {
  boss.work("digest:send", async () => {
    const members = await prisma.workspaceMember.findMany({
      include: { user: true, workspace: true },
    });

    for (const member of members) {
      const since = member.lastDigestSentAt ?? new Date(0);

      const activity = await prisma.activityLog.findMany({
        where: {
          task: { project: { workspaceId: member.workspaceId } },
          createdAt: { gt: since },
        },
        include: {
          task: { include: { project: true } },
          actor: { select: { email: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      if (activity.length === 0) continue;

      const byProject = new Map<string, typeof activity>();
      for (const log of activity) {
        const pid = log.task.projectId;
        if (!byProject.has(pid)) byProject.set(pid, []);
        byProject.get(pid)!.push(log);
      }

      let email = `[DIGEST] Workspace: ${member.workspace.name}\n`;
      for (const [pid, logs] of byProject) {
        const project = logs[0].task.project;
        email += `\nProject: ${project.name}\n`;
        for (const log of logs) {
          email += `  - ${log.task.title}: ${log.type} by ${log.actor?.email ?? "system"}\n`;
        }
      }

      console.log(email);

      await prisma.workspaceMember.update({
        where: {
          userId_workspaceId: { userId: member.userId, workspaceId: member.workspaceId },
        },
        data: { lastDigestSentAt: new Date() },
      });
    }

    return { sent: members.length };
  });
}
