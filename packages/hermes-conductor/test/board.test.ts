import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { Board } from "../src/board";
import { FileBoardStateStore } from "../src/persistence";
import { makeAgent, makeTask, type PlanContract } from "../src/types";

function makePlan(goal = "Build @miadi/hermes-conductor"): PlanContract {
  return {
    planId: "plan-test-1",
    goal,
    endingCondition: "package published",
    createdAt: new Date().toISOString()
  };
}

test("Board initializes with running status after start()", () => {
  const board = new Board(makePlan());
  assert.equal(board.getState().status, "initializing");
  board.start();
  assert.equal(board.getState().status, "running");
});

test("Board emits terminal event on start()", () => {
  const board = new Board(makePlan());
  const events: string[] = [];
  board.on("terminal", (e) => events.push(e.kind));
  board.start();
  assert.ok(events.includes("board_started"));
});

test("addTasks appends tasks and emits tasks_planned", () => {
  const board = new Board(makePlan());
  const events: string[] = [];
  board.on("terminal", (e) => events.push(e.kind));

  const task = makeTask({ title: "Create package", description: "Scaffold the package", priority: "high" });
  board.addTasks([task]);

  assert.equal(board.getState().tasks.length, 1);
  assert.ok(events.includes("tasks_planned"));
});

test("updateTaskStatus transitions task and emits agent event", () => {
  const board = new Board(makePlan());
  board.start();
  const task = makeTask({ title: "T1", description: "desc", priority: "normal" });
  board.addTasks([task]);

  const events: string[] = [];
  board.on("terminal", (e) => events.push(e.kind));

  board.updateTaskStatus(task.taskId, "in_progress", "builder-1");
  assert.equal(board.getState().tasks[0]?.status, "in_progress");
  assert.ok(events.includes("builder_started_task"));
});

test("assign links agentId → taskId and marks task as assigned", () => {
  const board = new Board(makePlan());
  board.start();
  const agent = makeAgent("builder");
  board.registerAgent(agent);
  const task = makeTask({ title: "T2", description: "desc", priority: "normal" });
  board.addTasks([task]);

  board.assign(agent.agentId, task.taskId);

  assert.equal(board.getState().assignments[agent.agentId], task.taskId);
  assert.equal(board.getState().tasks[0]?.status, "assigned");
});

test("lockFile returns a lock and rejects conflicting locks", () => {
  const board = new Board(makePlan());
  board.start();
  const task = makeTask({ title: "T3", description: "lock test", priority: "normal" });
  board.addTasks([task]);

  const lock = board.lockFile("src/foo.ts", "builder-1", task.taskId);
  assert.ok(lock);
  assert.equal(lock.ownerAgentId, "builder-1");

  const conflict = board.lockFile("src/foo.ts", "builder-2", task.taskId);
  assert.equal(conflict, null);
});

test("unlockFile releases the lock", () => {
  const board = new Board(makePlan());
  board.start();
  const task = makeTask({ title: "T4", description: "unlock test", priority: "normal" });
  board.addTasks([task]);

  board.lockFile("src/bar.ts", "builder-1", task.taskId);
  const released = board.unlockFile("src/bar.ts", "builder-1");
  assert.ok(released);
  assert.equal(board.getState().fileLocks["src/bar.ts"], undefined);
});

test("file lock lifecycle events preserve task correlation", () => {
  const board = new Board(makePlan());
  board.start();
  const task = makeTask({ title: "Correlated lock", description: "trace me", priority: "normal" });
  board.addTasks([task]);

  board.lockFile("src/correlated.ts", "builder-1", task.taskId);
  board.lockFile("src/correlated.ts", "builder-2", task.taskId);
  board.unlockFile("src/correlated.ts", "builder-1");

  const events = board.getState().terminalEvents.filter((event) =>
    event.filepath === "src/correlated.ts"
  );
  assert.equal(events.length, 3);
  assert.ok(events.every((event) => event.taskId === task.taskId));
  assert.ok(events.every((event) => event.correlationId === task.correlationId));
});

test("expireFileLocks removes expired locks", () => {
  const board = new Board(makePlan());
  board.start();
  const task = makeTask({ title: "T5", description: "expire test", priority: "normal" });
  board.addTasks([task]);

  // Lock with 1ms TTL — will expire immediately
  board.lockFile("src/expired.ts", "builder-1", task.taskId, 1);
  // Small delay to ensure expiry
  const deadline = Date.now() + 20;
  while (Date.now() < deadline) { /* spin */ }

  board.expireFileLocks();
  assert.equal(board.getState().fileLocks["src/expired.ts"], undefined);
});

test("boardMetrics reflect task and builder counts", () => {
  const board = new Board(makePlan());
  board.start();

  const builder = makeAgent("builder", ["general"]);
  board.registerAgent(builder);
  const t1 = makeTask({ title: "A", description: "d", priority: "normal" });
  const t2 = makeTask({ title: "B", description: "d", priority: "normal" });
  board.addTasks([t1, t2]);

  assert.equal(board.getState().boardMetrics.queueDepth, 2);

  board.assign(builder.agentId, t1.taskId);
  assert.equal(board.getState().boardMetrics.activeBuilders, 1);

  board.updateTaskStatus(t1.taskId, "done", builder.agentId);
  assert.equal(board.getState().boardMetrics.totalCompleted, 1);
});

test("stop() transitions board to done", () => {
  const board = new Board(makePlan());
  board.start();
  board.stop();
  assert.equal(board.getState().status, "done");
});

test("snapshot() returns parseable JSON", () => {
  const board = new Board(makePlan());
  board.start();
  const snap = board.snapshot();
  const parsed = JSON.parse(snap);
  assert.equal(parsed.status, "running");
  assert.ok(parsed.boardId);
});

test("FileBoardStateStore restores assignments, locks, and run correlation", () => {
  const directory = mkdtempSync(join(tmpdir(), "hermes-conductor-state-"));
  try {
    const store = new FileBoardStateStore(join(directory, "board.json"));
    const board = Board.open(makePlan(), store);
    const builder = makeAgent("builder", [], "persistent-builder");
    const task = makeTask({
      title: "Persistent task",
      description: "survives restart",
      priority: "normal",
      relatedFiles: ["src/persistent.ts"]
    });
    board.registerAgent(builder);
    board.addTasks([task]);
    board.assign(builder.agentId, task.taskId);
    board.lockFile("src/persistent.ts", builder.agentId, task.taskId);

    const restored = Board.open(makePlan("ignored because state exists"), store);
    assert.equal(restored.getState().runId, board.getState().runId);
    assert.equal(restored.getState().assignments[builder.agentId], task.taskId);
    assert.equal(restored.getState().fileLocks["src/persistent.ts"]?.taskId, task.taskId);

    const taskEvents = restored.getState().terminalEvents.filter((event) => event.taskId === task.taskId);
    assert.ok(taskEvents.length > 0);
    assert.ok(taskEvents.every((event) => event.runId === board.getState().runId));
    assert.ok(taskEvents.every((event) => event.correlationId === task.correlationId));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("board remains paused until every human steering request is resumed", () => {
  const board = new Board(makePlan());
  board.start();
  const first = makeTask({ title: "First gate", description: "one", priority: "normal" });
  const second = makeTask({ title: "Second gate", description: "two", priority: "normal" });
  board.addTasks([first, second]);

  const firstRequest = board.requestHumanSteering(first.taskId, "Approve first?");
  const secondRequest = board.requestHumanSteering(second.taskId, "Approve second?");
  board.respondToHuman(firstRequest.requestId, { decision: "approve" });
  board.resumeHumanSteering(firstRequest.requestId);

  assert.equal(board.getState().status, "paused");
  assert.equal(board.getState().humanSteering[secondRequest.requestId]?.status, "pending");

  board.respondToHuman(secondRequest.requestId, { decision: "revise" });
  board.resumeHumanSteering(secondRequest.requestId);
  assert.equal(board.getState().status, "running");
});
