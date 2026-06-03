import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";

async function seedDigestData() {
  const user = await prisma.user.create({
    data: {
      email: "digest-test@example.com",
      passwordHash: await hashPassword("password123"),
    },
  });

  const workspace = await prisma.workspace.create({
    data: {
      name: "Digest Workspace",
      slug: "digest-ws",
      members: { create: { userId: user.id, role: "owner" } },
    },
  });

  const project = await prisma.project.create({
    data: { name: "Project A", workspaceId: workspace.id },
  });

  const task = await prisma.task.create({
    data: { title: "Task 1", projectId: project.id },
  });

  await prisma.activityLog.create({
    data: { taskId: task.id, actorId: user.id, type: "created" },
  });

  return { user, workspace, project, task };
}

describe("digest job composition", () => {
  beforeAll(async () => {
    await prisma.activityLog.deleteMany();
    await prisma.comment.deleteMany();
    await prisma.task.deleteMany();
    await prisma.project.deleteMany();
    await prisma.workspaceMember.deleteMany();
    await prisma.workspace.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("includes activity since last digest", async () => {
    const { workspace, task } = await seedDigestData();

    const member = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId: (await prisma.user.findFirst({ where: { email: "digest-test@example.com" } }))!.id,
          workspaceId: workspace.id,
        },
      },
    });

    const since = member?.lastDigestSentAt ?? new Date(0);
    const activity = await prisma.activityLog.findMany({
      where: {
        task: { project: { workspaceId: workspace.id } },
        createdAt: { gt: since },
      },
      include: { task: true },
    });

    expect(activity.length).toBe(1);
    expect(activity[0].task.title).toBe("Task 1");
  });

  it("skips users with no activity", async () => {
    const user = await prisma.user.create({
      data: {
        email: "no-activity@example.com",
        passwordHash: await hashPassword("password123"),
      },
    });

    const workspace = await prisma.workspace.create({
      data: {
        name: "Empty Workspace",
        slug: "empty-ws",
        members: { create: { userId: user.id, role: "owner" } },
      },
    });

    const member = await prisma.workspaceMember.findUnique({
      where: { userId_workspaceId: { userId: user.id, workspaceId: workspace.id } },
    });

    const since = member?.lastDigestSentAt ?? new Date(0);
    const activity = await prisma.activityLog.findMany({
      where: {
        task: { project: { workspaceId: workspace.id } },
        createdAt: { gt: since },
      },
    });

    expect(activity.length).toBe(0);
  });
});
