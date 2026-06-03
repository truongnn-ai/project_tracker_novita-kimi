import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth/password";

async function createUser(email: string) {
  return prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword("password123"),
    },
  });
}

async function createWorkspace(userId: string, name: string) {
  return prisma.workspace.create({
    data: {
      name,
      slug: `${name.toLowerCase().replace(/\s/g, "-")}-${Date.now()}`,
      members: { create: { userId, role: "owner" } },
    },
  });
}

describe("tenant isolation", () => {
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

  it("user A cannot see workspace B's projects", async () => {
    const userA = await createUser("a@example.com");
    const userB = await createUser("b@example.com");

    const wsA = await createWorkspace(userA.id, "Workspace A");
    const wsB = await createWorkspace(userB.id, "Workspace B");

    await prisma.project.create({
      data: { name: "Project B", workspaceId: wsB.id },
    });

    const projectsA = await prisma.project.findMany({
      where: { workspaceId: wsA.id },
    });

    const projectsB = await prisma.project.findMany({
      where: { workspaceId: wsB.id },
    });

    expect(projectsA.length).toBe(0);
    expect(projectsB.length).toBe(1);
  });

  it("cross-workspace task queries return empty", async () => {
    const userA = await createUser("a2@example.com");
    const userB = await createUser("b2@example.com");

    const wsA = await createWorkspace(userA.id, "Workspace A2");
    const wsB = await createWorkspace(userB.id, "Workspace B2");

    const projectA = await prisma.project.create({
      data: { name: "Project A", workspaceId: wsA.id },
    });
    const projectB = await prisma.project.create({
      data: { name: "Project B", workspaceId: wsB.id },
    });

    await prisma.task.create({ data: { title: "Task A", projectId: projectA.id } });
    await prisma.task.create({ data: { title: "Task B", projectId: projectB.id } });

    const tasksInA = await prisma.task.findMany({
      where: { project: { workspaceId: wsA.id } },
    });

    expect(tasksInA.length).toBe(1);
    expect(tasksInA[0].title).toBe("Task A");
  });
});
