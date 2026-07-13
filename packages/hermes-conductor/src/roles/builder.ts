// Builder role — task executor.
//
// A builder takes ownership of an assigned task, executes the work (or
// delegates to an external agent via a callback), locks the related files,
// and reports completion artifacts back to the board.

import type { Board } from "../board";
import type { CompletionArtifact, TaskContract } from "../types";

export interface BuilderOptions {
  agentId: string;
  /**
   * Perform the actual work. The callback receives the task and must return
   * completion artifacts. Throw to signal failure.
   */
  execute: (task: TaskContract) => CompletionArtifact[] | Promise<CompletionArtifact[]>;
}

export interface BuilderResult {
  taskId: string;
  status: "done" | "failed" | "blocked";
  artifacts: CompletionArtifact[];
  error?: string;
}

/**
 * Run one builder cycle: pick up an assigned task, lock files, execute, and
 * update the board with the result.
 */
export async function builderCycle(board: Board, opts: BuilderOptions): Promise<BuilderResult | null> {
  const state = board.getState();
  const taskId = state.assignments[opts.agentId];
  if (!taskId) return null;

  const task = board.getTask(taskId);
  if (!task || task.status !== "assigned") return null;

  // Lock every related file before starting. Partial ownership is unsafe:
  // release anything acquired and leave the task blocked for later steering.
  const acquiredLocks: string[] = [];
  for (const filepath of task.relatedFiles) {
    const lock = board.lockFile(filepath, opts.agentId, taskId);
    if (!lock) {
      for (const acquired of acquiredLocks) {
        board.unlockFile(acquired, opts.agentId);
      }
      board.updateTaskStatus(taskId, "blocked", opts.agentId);
      board.unassign(opts.agentId);
      return {
        taskId,
        status: "blocked",
        artifacts: [],
        error: `Unable to acquire required file lock: ${filepath}`
      };
    }
    acquiredLocks.push(filepath);
  }

  board.updateTaskStatus(taskId, "in_progress", opts.agentId);
  board.updateAgentStatus(opts.agentId, "busy", taskId);

  let artifacts: CompletionArtifact[] = [];
  let status: "done" | "failed" = "done";
  let error: string | undefined;

  try {
    artifacts = await opts.execute(task);
    board.recordCompletionArtifacts(taskId, artifacts);
    board.updateTaskStatus(taskId, "review_requested", opts.agentId);
  } catch (err: unknown) {
    status = "failed";
    error = err instanceof Error ? err.message : String(err);
    board.updateTaskStatus(taskId, "failed", opts.agentId);
  } finally {
    // Release file locks
    for (const filepath of acquiredLocks) {
      board.unlockFile(filepath, opts.agentId);
    }
    // Whether work completed or failed, the builder is available for the next
    // assignment. The task retains its terminal status for conductor steering.
    board.unassign(opts.agentId);
  }

  return { taskId, status, artifacts, error };
}
