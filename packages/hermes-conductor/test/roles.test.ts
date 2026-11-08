import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { Board } from "../src/board";
import { FileBoardStateStore } from "../src/persistence";
import { conductorCycle, staticPlanner } from "../src/roles/conductor";
import { builderCycle } from "../src/roles/builder";
import { reviewerCycle } from "../src/roles/reviewer";
import { scoutCycle } from "../src/roles/scout";
import { makeAgent, makeTask, type PlanContract } from "../src/types";

function plan(): PlanContract {
  return {
    planId: "integration-plan",
    goal: "Create @miadi/hermes-conductor package",
    endingCondition: "all tasks done",
    createdAt: new Date().toISOString()
  };
}

test("conductor cycle plans tasks and assigns idle builder", async () => {
  const board = new Board(plan());
  board.start();

  const builder = makeAgent("builder", ["general"]);
  board.registerAgent(builder);

  const result = await conductorCycle(board, {
    agentId: "conductor-1",
    plan: staticPlanner([
      { title: "Scaffold package", description: "npm init", priority: "high" },
      { title: "Write index.ts", description: "barrel", priority: "normal" }
    ])
  });

  assert.ok(result.tasksAdded >= 1);
  assert.ok(result.buildersAssigned >= 1);
  assert.ok(board.getState().tasks.length > 0);
});

test("builder cycle executes task and marks review_requested", async () => {
  const board = new Board(plan());
  board.start();

  const builder = makeAgent("builder", ["general"], "builder-a");
  board.registerAgent(builder);
  const task = makeTask({ title: "Write tests", description: "test/board.test.ts", priority: "normal" });
  board.addTasks([task]);
  board.assign(builder.agentId, task.taskId);

  const result = await builderCycle(board, {
    agentId: "builder-a",
    execute: async (_t) => [{ kind: "test_result", path: "test/board.test.ts", summary: "10 passing" }]
  });

  assert.ok(result);
  assert.equal(result.status, "done");
  assert.equal(result.artifacts.length, 1);
  // After builder finishes, task is review_requested
  const taskState = board.getTask(task.taskId);
  assert.equal(taskState?.status, "review_requested");
});

test("builder cycle does not execute when a related file lock conflicts", async () => {
  const board = new Board(plan());
  board.start();

  const builder = makeAgent("builder", ["typescript"], "blocked-builder");
  board.registerAgent(builder);
  const task = makeTask({
    title: "Protected task",
    description: "must not run without every lock",
    priority: "high",
    relatedFiles: ["src/shared.ts"]
  });
  board.addTasks([task]);
  board.assign(builder.agentId, task.taskId);
  board.lockFile("src/shared.ts", "other-builder", "other-task");

  let executed = false;
  const result = await builderCycle(board, {
    agentId: builder.agentId,
    execute: async () => {
      executed = true;
      return [];
    }
  });

  assert.equal(executed, false);
  assert.equal((result as { status?: string } | null)?.status, "blocked");
  assert.equal(board.getTask(task.taskId)?.status, "blocked");
  assert.equal(board.getState().assignments[builder.agentId], undefined);
  assert.equal(board.getAgent(builder.agentId)?.status, "idle");
});

test("builder failure releases its assignment and returns the agent to idle", async () => {
  const board = new Board(plan());
  board.start();

  const builder = makeAgent("builder", [], "failing-builder");
  board.registerAgent(builder);
  const task = makeTask({ title: "Failing task", description: "throws", priority: "normal" });
  board.addTasks([task]);
  board.assign(builder.agentId, task.taskId);

  const result = await builderCycle(board, {
    agentId: builder.agentId,
    execute: async () => { throw new Error("boom"); }
  });

  assert.equal(result?.status, "failed");
  assert.equal(board.getState().assignments[builder.agentId], undefined);
  assert.equal(board.getAgent(builder.agentId)?.status, "idle");
});

test("reviewer cycle approves task and marks done", async () => {
  const board = new Board(plan());
  board.start();

  const builder = makeAgent("builder", [], "builder-b");
  board.registerAgent(builder);
  const task = makeTask({ title: "Approve me", description: "ready", priority: "normal" });
  board.addTasks([task]);
  board.assign(builder.agentId, task.taskId);

  // Simulate builder completing
  await builderCycle(board, {
    agentId: "builder-b",
    execute: async () => [{ kind: "doc", path: "README.md", summary: "ok" }]
  });

  const results = await reviewerCycle(board, {
    agentId: "reviewer-1",
    review: async (_t, _artifacts) => true
  });

  assert.equal(results.length, 1);
  assert.equal(results[0]?.decision, "approved");
  assert.equal(board.getTask(task.taskId)?.status, "done");
});

test("reviewer cycle rejects task and resets to pending", async () => {
  const board = new Board(plan());
  board.start();

  const builder = makeAgent("builder", [], "builder-c");
  board.registerAgent(builder);
  const task = makeTask({ title: "Reject me", description: "bad work", priority: "normal" });
  board.addTasks([task]);
  board.assign(builder.agentId, task.taskId);

  await builderCycle(board, {
    agentId: "builder-c",
    execute: async () => []
  });

  const results = await reviewerCycle(board, {
    agentId: "reviewer-2",
    review: async () => false
  });

  assert.equal(results[0]?.decision, "rejected");
  // Task reset to pending for conductor to reassign
  assert.equal(board.getTask(task.taskId)?.status, "pending");
});

test("scout cycle spawns builder when queue is deep", async () => {
  const board = new Board(plan());
  board.start();

  // Add tasks to create queue depth >= 3
  board.addTasks([
    makeTask({ title: "T1", description: "d", priority: "normal" }),
    makeTask({ title: "T2", description: "d", priority: "normal" }),
    makeTask({ title: "T3", description: "d", priority: "normal" })
  ]);

  const spawned: string[] = [];
  const result = await scoutCycle(board, {
    agentId: "scout-1",
    spawnBuilder: (agent) => { spawned.push(agent.agentId); },
    retireBuilder: (_id) => {},
    maxBuilders: 3,
    minBuilders: 1,
    scaleUpAt: 3
  });

  assert.equal(result.action, "spawned");
  assert.ok(result.count > 0);
  assert.ok(spawned.length > 0);
});

test("end-to-end: conductor → builder → reviewer → done", async () => {
  const board = new Board(plan());
  board.start();

  const builder = makeAgent("builder", ["general"], "e2e-builder");
  board.registerAgent(builder);

  // Conductor plans and assigns
  await conductorCycle(board, {
    agentId: "e2e-conductor",
    plan: staticPlanner([
      { title: "E2E task", description: "full flow", priority: "normal" }
    ])
  });

  // Builder executes
  await builderCycle(board, {
    agentId: "e2e-builder",
    execute: async () => [{ kind: "diff", path: "src/index.ts", summary: "+42 lines" }]
  });

  // Reviewer approves
  await reviewerCycle(board, {
    agentId: "e2e-reviewer",
    review: async () => true
  });

  const doneCount = board.getState().tasks.filter((t) => t.status === "done").length;
  assert.ok(doneCount >= 1, `expected at least 1 done task, got ${doneCount}`);
  assert.ok(board.getState().terminalEvents.length > 0);
});

test("end-to-end: plan → assign → lock → review → ask human → restore → resume", async () => {
  const directory = mkdtempSync(join(tmpdir(), "hermes-conductor-e2e-"));
  try {
    const store = new FileBoardStateStore(join(directory, "board.json"));
    const board = Board.open(plan(), store);
    board.start();
    const builder = makeAgent("builder", ["typescript"], "durable-builder");
    board.registerAgent(builder);

    await conductorCycle(board, {
      agentId: "durable-conductor",
      plan: staticPlanner([{
        title: "Durable flow",
        description: "prove pause and resume",
        priority: "high",
        relatedFiles: ["src/durable.ts"]
      }])
    });
    const task = board.getState().tasks[0]!;
    await builderCycle(board, {
      agentId: builder.agentId,
      execute: async () => {
        assert.equal(board.getState().fileLocks["src/durable.ts"]?.taskId, task.taskId);
        return [{ kind: "diff", path: "src/durable.ts", summary: "implemented" }];
      }
    });

    const review = await reviewerCycle(board, {
      agentId: "durable-reviewer",
      review: async () => false,
      humanGate: true
    });
    const requestId = review[0]?.humanRequestId;
    assert.ok(requestId);
    assert.equal(board.getState().status, "paused");

    const restored = Board.open(plan(), store);
    assert.equal(restored.getState().humanSteering[requestId]?.status, "pending");
    assert.equal(restored.getTask(task.taskId)?.status, "review_requested");

    restored.respondToHuman(requestId, {
      decision: "approve",
      message: "The protected change is acceptable."
    });
    const responded = Board.open(plan(), store);
    assert.equal(responded.getState().humanSteering[requestId]?.status, "responded");
    responded.resumeHumanSteering(requestId);

    const resumed = Board.open(plan(), store);
    assert.equal(resumed.getState().status, "running");
    assert.equal(resumed.getState().humanSteering[requestId]?.status, "resumed");
    assert.equal(resumed.getTask(task.taskId)?.status, "done");
    const taskEvents = resumed.getState().terminalEvents.filter((event) => event.taskId === task.taskId);
    assert.ok(taskEvents.some((event) => event.kind === "human_input_required"));
    assert.ok(taskEvents.some((event) => event.kind === "human_input_received"));
    assert.ok(taskEvents.some((event) => event.kind === "human_input_resumed"));
    assert.ok(taskEvents.every((event) => event.correlationId === task.correlationId));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
