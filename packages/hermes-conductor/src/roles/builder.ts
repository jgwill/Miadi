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
  status: "done" | "failed";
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

  // Lock related files
  const acquiredLocks: string[] = [];
  for (const filepath of task.relatedFiles) {
    const lock = board.lockFile(filepath, opts.agentId, taskId);
    if (lock) acquiredLocks.push(filepath);
  }

  board.updateTaskStatus(taskId, "in_progress", opts.agentId);
  board.updateAgentStatus(opts.agentId, "busy", taskId);

  let artifacts: CompletionArtifact[] = [];
  let status: "done" | "failed" = "done";
  let error: string | undefined;

  try {
    artifacts = await opts.execute(task);
    task.completionArtifacts = artifacts;
    task.updatedAt = new Date().toISOString();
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
    if (status === "done") {
      // Builder goes idle; conductor may reassign
      board.unassign(opts.agentId);
    }
  }

  return { taskId, status, artifacts, error };
}
