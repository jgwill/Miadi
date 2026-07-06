// Reviewer role — artifact gatekeeper.
//
// The reviewer inspects completion artifacts produced by builders, validates
// them against contract rules, and either approves or rejects the task.
// Supports a human-in-the-loop gate: when configured, the reviewer emits a
// `human_input_required` event and waits for external input before deciding.

import type { Board } from "../board";
import type { CompletionArtifact, TaskContract } from "../types";

export interface ReviewerOptions {
  agentId: string;
  /**
   * Inspect the artifacts and return `true` to approve, `false` to reject.
   * Throw to emit a human-in-the-loop interrupt instead.
   */
  review: (task: TaskContract, artifacts: CompletionArtifact[]) => boolean | Promise<boolean>;
  /**
   * Optional: if set, any rejection triggers a human prompt before deciding.
   */
  humanGate?: boolean;
}

export interface ReviewerResult {
  taskId: string;
  decision: "approved" | "rejected" | "deferred_to_human";
  notes?: string;
}

/**
 * Run one reviewer cycle: find tasks awaiting review, apply the review
 * callback, and update the board.
 */
export async function reviewerCycle(board: Board, opts: ReviewerOptions): Promise<ReviewerResult[]> {
  const state = board.getState();
  const results: ReviewerResult[] = [];

  const toReview = state.tasks.filter((t) => t.status === "review_requested");

  for (const task of toReview) {
    let decision: ReviewerResult["decision"] = "approved";
    let notes: string | undefined;

    try {
      const approved = await opts.review(task, task.completionArtifacts);
      decision = approved ? "approved" : "rejected";

      if (!approved && opts.humanGate) {
        board.emitHumanRequired(
          task.taskId,
          `Reviewer ${opts.agentId} rejected task "${task.title}". Confirm rejection or override to approve.`,
          opts.agentId
        );
        decision = "deferred_to_human";
      } else if (approved) {
        board.updateTaskStatus(task.taskId, "review_approved", opts.agentId);
        board.updateTaskStatus(task.taskId, "done", opts.agentId);
      } else {
        board.updateTaskStatus(task.taskId, "review_rejected", opts.agentId);
        // Rejected tasks go back to pending so conductor can reassign
        board.updateTaskStatus(task.taskId, "pending", opts.agentId);
      }
    } catch (err: unknown) {
      notes = `Review error: ${err instanceof Error ? err.message : String(err)}`;
      board.emitHumanRequired(task.taskId, notes, opts.agentId);
      decision = "deferred_to_human";
    }

    results.push({ taskId: task.taskId, decision, notes });
  }

  return results;
}
