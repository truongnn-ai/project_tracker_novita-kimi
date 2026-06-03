import { describe, it, expect } from "vitest";
import { canTransition } from "@/lib/state-machine";
import { TaskStatus } from "@prisma/client";

describe("canTransition", () => {
  it("allows todo -> in_progress", () => {
    expect(canTransition("todo", "in_progress")).toBe(true);
  });

  it("allows in_progress -> in_review", () => {
    expect(canTransition("in_progress", "in_review")).toBe(true);
  });

  it("allows in_review -> done", () => {
    expect(canTransition("in_review", "done")).toBe(true);
  });

  it("allows done -> in_progress (reopen)", () => {
    expect(canTransition("done", "in_progress")).toBe(true);
  });

  it("rejects todo -> done", () => {
    expect(canTransition("todo", "done")).toBe(false);
  });

  it("rejects done -> todo", () => {
    expect(canTransition("done", "todo")).toBe(false);
  });

  it("rejects in_progress -> todo", () => {
    expect(canTransition("in_progress", "todo")).toBe(false);
  });

  it("rejects in_review -> in_progress", () => {
    expect(canTransition("in_review", "in_progress")).toBe(false);
  });

  it("rejects done -> in_review", () => {
    expect(canTransition("done", "in_review")).toBe(false);
  });

  it("rejects same status", () => {
    expect(canTransition("todo", "todo")).toBe(false);
  });
});
