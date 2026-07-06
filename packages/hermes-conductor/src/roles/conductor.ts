// Conductor role — planner and task router.
//
// The Conductor is Hermes-driven: it reads the board plan and metrics, then
// produces or adjusts TaskContracts and assigns them to available builders.
// Hermes-agent is the planner/strategist; this module is the orchestration
// wrapper that wires Hermes decisions into the board.

import type { Board } from "../board";
import type { TaskContract } from "../types";
import { makeTask, makeTerminalEvent } from "../types";

export interface ConductorOptions {
  agentId: string;
  /** Called to generate a task list from the current board state. */
  plan: (goal: string, currentTaskCount: number) => TaskContract[] | Promise<TaskContract[]>;
}

export interface ConductorResult {
  tasksAdded: number;
  buildersAssigned: number;
}

/**
 * Run one conductor cycle: plan tasks and assign idle builders.
 */
export async function conductorCycle(board: Board, opts: ConductorOptions): Promise<ConductorResult> {
  const state = board.getState();

  if (state.status !== "running") {
    return { tasksAdded: 0, buildersAssigned: 0 };
  }

  // Plan: generate tasks if there are no pending tasks
  const hasPending = state.tasks.some(
    (t) => t.status === "pending" || t.status === "blocked"
  );
  let tasksAdded = 0;

  if (!hasPending) {
    const newTasks = await opts.plan(state.plan.goal, state.tasks.length);
    if (newTasks.length > 0) {
      board.addTasks(newTasks);
      tasksAdded = newTasks.length;
      board.emit(
        "terminal",
        makeTerminalEvent({
          channel: "board",
          kind: "conductor_replanned",
          message: `Conductor ${opts.agentId} produced ${newTasks.length} task(s).`,
          agentId: opts.agentId,
          traceId: opts.agentId + "-replan-" + Date.now(),
          detail: { taskIds: newTasks.map((t) => t.taskId) }
        })
      );
    }
  }

  // Assign: match pending tasks to idle builders
  const pendingTasks = board.getState().tasks.filter((t) => t.status === "pending");
  const idleBuilders = board.getState().agents.filter(
    (a) => a.role === "builder" && a.status === "idle"
  );

  let buildersAssigned = 0;
  for (const task of pendingTasks) {
    const builder = idleBuilders.find(
      (b) => !board.getState().assignments[b.agentId]
    );
    if (!builder) break;
    board.assign(builder.agentId, task.taskId);
    buildersAssigned++;
  }

  return { tasksAdded, buildersAssigned };
}

/** Minimal input accepted by `staticPlanner` — required fields only; optional fields inherit defaults from `makeTask`. */
export type PartialTaskInput =
  Pick<TaskContract, "title" | "description" | "priority"> &
  Partial<Omit<TaskContract, "taskId" | "status" | "createdAt" | "updatedAt" | "completionArtifacts">>;

/**
 * Create a simple static task planner (useful for tests and minimal setups).
 * Returns the provided tasks on the first call, then an empty array.
 */
export function staticPlanner(tasks: PartialTaskInput[]): ConductorOptions["plan"] {
  let called = false;
  return (_goal, _count) => {
    if (called) return [];
    called = true;
    return tasks.map((t) => makeTask(t as Parameters<typeof makeTask>[0]));
  };
}
