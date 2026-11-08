import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { Board } from "../src/board";
import { FileBoardStateStore, parseConductorState } from "../src/persistence";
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

test("status transitions without terminal events survive restart with current metrics", () => {
  const directory = mkdtempSync(join(tmpdir(), "hermes-conductor-status-"));
  try {
    const store = new FileBoardStateStore(join(directory, "board.json"));
    const board = Board.open(makePlan(), store);
    const task = makeTask({ title: "Revise me", description: "persist pending", priority: "normal" });
    board.addTasks([task]);
    board.updateTaskStatus(task.taskId, "review_rejected");
    board.updateTaskStatus(task.taskId, "pending");

    const pending = Board.open(makePlan(), store);
    assert.equal(pending.getTask(task.taskId)?.status, "pending");
    assert.equal(pending.getState().boardMetrics.queueDepth, 1);

    pending.updateTaskStatus(task.taskId, "blocked");
    const blocked = Board.open(makePlan(), store);
    assert.equal(blocked.getTask(task.taskId)?.status, "blocked");
    assert.equal(blocked.getState().boardMetrics.queueDepth, 0);

    blocked.updateTaskStatus(task.taskId, "done");
    const done = Board.open(makePlan(), store);
    assert.equal(done.getTask(task.taskId)?.status, "done");
    assert.equal(done.getState().boardMetrics.totalCompleted, 1);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("parseConductorState rejects null records and missing required state", () => {
  const board = new Board(makePlan());
  const snapshot = JSON.parse(board.snapshot()) as Record<string, unknown>;

  assert.throws(
    () => parseConductorState("{"),
    /Invalid conductor state snapshot/
  );
  assert.throws(
    () => parseConductorState({ ...snapshot, assignments: null }),
    /Invalid conductor state snapshot/
  );
  assert.throws(
    () => parseConductorState({ ...snapshot, fileLocks: null }),
    /Invalid conductor state snapshot/
  );
  assert.throws(
    () => parseConductorState({ ...snapshot, humanSteering: null }),
    /Invalid conductor state snapshot/
  );
  const { plan: _plan, ...withoutPlan } = snapshot;
  assert.throws(
    () => parseConductorState(withoutPlan),
    /Invalid conductor state snapshot/
  );
  assert.throws(
    () => parseConductorState({ ...snapshot, tasks: [null] }),
    /Invalid conductor state snapshot/
  );
  assert.throws(
    () => parseConductorState({ ...snapshot, agents: [{ agentId: "a1" }] }),
    /Invalid conductor state snapshot/
  );
});

test("parseConductorState rejects malformed nested artifacts, events, and steering lifecycles", () => {
  const board = new Board(makePlan());
  board.start();
  const task = makeTask({ title: "Validated task", description: "nested state", priority: "normal" });
  board.addTasks([task]);
  board.recordCompletionArtifacts(task.taskId, [{ kind: "test_result", path: "results.json" }]);
  const request = board.requestHumanSteering(task.taskId, "Approve?");
  const snapshot = JSON.parse(board.snapshot()) as Record<string, unknown>;

  const invalidArtifact = structuredClone(snapshot) as any;
  invalidArtifact.tasks[0].completionArtifacts = [null];
  assert.throws(
    () => parseConductorState(invalidArtifact),
    /Invalid conductor state snapshot/
  );

  const invalidArtifactKind = structuredClone(snapshot) as any;
  invalidArtifactKind.tasks[0].completionArtifacts[0].kind = "executable";
  assert.throws(
    () => parseConductorState(invalidArtifactKind),
    /Invalid conductor state snapshot/
  );

  const invalidEventKind = structuredClone(snapshot) as any;
  invalidEventKind.terminalEvents[0].kind = "unknown_event";
  assert.throws(
    () => parseConductorState(invalidEventKind),
    /Invalid conductor state snapshot/
  );

  const respondedWithoutResponse = structuredClone(snapshot) as any;
  respondedWithoutResponse.humanSteering[request.requestId].status = "responded";
  assert.throws(
    () => parseConductorState(respondedWithoutResponse),
    /Invalid conductor state snapshot/
  );

  const pendingWithResponse = structuredClone(snapshot) as any;
  pendingWithResponse.humanSteering[request.requestId].response = { decision: "approve" };
  pendingWithResponse.humanSteering[request.requestId].respondedAt = new Date().toISOString();
  assert.throws(
    () => parseConductorState(pendingWithResponse),
    /Invalid conductor state snapshot/
  );

  const resumedWithoutTimestamp = structuredClone(snapshot) as any;
  resumedWithoutTimestamp.humanSteering[request.requestId] = {
    ...resumedWithoutTimestamp.humanSteering[request.requestId],
    status: "resumed",
    response: { decision: "approve" },
    respondedAt: new Date().toISOString()
  };
  assert.throws(
    () => parseConductorState(resumedWithoutTimestamp),
    /Invalid conductor state snapshot/
  );
});

test("parseConductorState rejects array-wrapped enums that String() would coerce", () => {
  // `String(["done"]) === "done"`, so any membership test that coerces admits a
  // single-element array. structuredClone would then hand the array to the live
  // board, where kindMap[status] misses and the next save re-validates it.
  const board = new Board(makePlan());
  board.start();
  const task = makeTask({ title: "Coercion", description: "enum", priority: "normal" });
  board.addTasks([task]);
  board.registerAgent({ agentId: "b1", role: "builder", status: "idle", capabilities: [] });
  const snapshot = JSON.parse(board.snapshot()) as Record<string, unknown>;

  const coercions: Array<[string, (s: any) => void]> = [
    ["state.status", (s) => { s.status = ["running"]; }],
    ["task.status", (s) => { s.tasks[0].status = ["done"]; }],
    ["task.priority", (s) => { s.tasks[0].priority = ["critical"]; }],
    ["agent.role", (s) => { s.agents[0].role = ["builder"]; }],
    ["agent.status", (s) => { s.agents[0].status = ["busy"]; }],
    ["event.channel", (s) => { s.terminalEvents[0].channel = ["board"]; }]
  ];

  for (const [label, corrupt] of coercions) {
    const corrupted = structuredClone(snapshot) as any;
    corrupt(corrupted);
    assert.throws(
      () => parseConductorState(corrupted),
      /Invalid conductor state snapshot/,
      `${label} must reject an array-wrapped enum`
    );
  }
});

test("parseConductorState rejects keyed maps that disagree with the ids they hold", () => {
  // Board reads fileLocks/humanSteering by key but reports the id inside the
  // value. A snapshot that disagrees with itself defeats file mutual exclusion.
  const board = new Board(makePlan());
  board.start();
  const task = makeTask({ title: "Keys", description: "map", priority: "normal" });
  board.addTasks([task]);
  board.registerAgent({ agentId: "b1", role: "builder", status: "idle", capabilities: [] });
  board.lockFile("/real/path.ts", "b1", task.taskId);
  const request = board.requestHumanSteering(task.taskId, "Approve?");
  const snapshot = JSON.parse(board.snapshot()) as Record<string, unknown>;

  // A lock filed under a decoy key while naming another file: the restored
  // board would hand /real/path.ts to a second builder while b1 still holds it.
  const movedLock = structuredClone(snapshot) as any;
  movedLock.fileLocks = { "/decoy/path.ts": movedLock.fileLocks["/real/path.ts"] };
  assert.throws(
    () => parseConductorState(movedLock),
    /Invalid conductor state snapshot/
  );

  const movedRequest = structuredClone(snapshot) as any;
  movedRequest.humanSteering = { "not-the-request-id": movedRequest.humanSteering[request.requestId] };
  assert.throws(
    () => parseConductorState(movedRequest),
    /Invalid conductor state snapshot/
  );
});

test("a fully populated board round-trips through parseConductorState", () => {
  // Every other validator test is negative; without a positive round-trip an
  // over-strict rule reads as "hardened" while making a real board unrestorable.
  const board = new Board(makePlan(), {
    sessionName: "round-trip",
    panes: [
      { paneId: "board-summary", label: "Board", filter: { channel: "board" }, priority: 0 },
      { paneId: "agent-b1", label: "b1", filter: { agentId: "b1" }, priority: 1 }
    ]
  });
  board.start();
  board.registerAgent({ agentId: "b1", role: "builder", status: "idle", capabilities: ["ts"] });
  board.registerAgent({ agentId: "r1", role: "reviewer", status: "idle", capabilities: [] });

  const done = makeTask({ title: "Done", description: "finished", priority: "high" });
  const blocked = makeTask({ title: "Blocked", description: "waiting", priority: "low" });
  board.addTasks([done, blocked]);
  board.assign(done.taskId, "b1");
  board.updateTaskStatus(done.taskId, "in_progress", "b1");
  board.recordCompletionArtifacts(done.taskId, [
    { kind: "diff", path: "a.patch", summary: "with summary" },
    { kind: "test_result", path: "results.json" }
  ]);
  board.updateTaskStatus(done.taskId, "done", "b1");
  board.updateTaskStatus(blocked.taskId, "blocked");
  board.lockFile("/held.ts", "b1", done.taskId);

  const request = board.requestHumanSteering(blocked.taskId, "Approve?");
  board.respondToHuman(request.requestId, { decision: "revise", message: "narrow it" });
  board.resumeHumanSteering(request.requestId);

  const restored = parseConductorState(board.snapshot());
  assert.equal(restored.tasks.length, 2);
  assert.equal(restored.agents.length, 2);
  assert.equal(restored.fileLocks["/held.ts"]?.ownerAgentId, "b1");
  assert.equal(restored.humanSteering[request.requestId]?.status, "resumed");
  assert.equal(restored.multiplexerLayout?.panes.length, 2);
});
