// types/pr-review.ts - PR Review Flow Type Definitions

/**
 * Represents a PR review session stored in Redis.
 * Maps a GitHub PR to an internal review workflow.
 */
export interface PRReviewSession {
  session_id: string;
  owner: string;
  repo: string;
  number: number;
  created_at: string;
  updated_at: string;
  status: 'active' | 'completed' | 'closed';
  active_bots: string[];
  human_reviewers: string[];
}

/**
 * A single work item in the review queue for a PR.
 * Each changed file generates one work item.
 */
export interface PRReviewWorkItem {
  item_id: string;
  file: string;
  summary: string;
  prompt: string;
  status: 'pending' | 'in_progress' | 'done';
  span_id?: string;
  created_at: string;
}

/**
 * Human feedback entry for a file in a PR review.
 */
export interface PRReviewFeedback {
  id: string;
  reviewer: string;
  text: string;
  timestamp: number;
}

/**
 * A bot task generated from a mention or system event.
 */
export interface PRBotTask {
  id: string;
  source: 'mention' | 'system';
  comment_id?: number;
  comment_body?: string;
  file?: string;
  position?: number;
  timestamp: number;
}

/**
 * Response shape for the next-item endpoint.
 */
export interface NextItemResponse {
  item_id: string;
  file: string;
  summary: string;
  prompt: string;
  span_id?: string;
}

/**
 * Request body for posting feedback.
 */
export interface FeedbackRequest {
  item_id: string;
  reviewer: string;
  feedback: string;
  mode: 'append' | 'replace';
}

/**
 * Request body for marking an item complete.
 */
export interface ItemCompleteRequest {
  item_id: string;
  reviewer: string;
}

/**
 * Request body for completing a review cycle.
 */
export interface CycleCompleteRequest {
  reviewer: string;
  mode: 'draft_review' | 'final_review';
}

/**
 * Internal event types used by the PR review system.
 */
export type PRReviewEventType =
  | 'PR_SESSION_START'
  | 'PR_SESSION_UPDATE'
  | 'BOT_REVIEW_REQUESTED'
  | 'BOT_MENTION'
  | 'HUMAN_FEEDBACK_ADDED'
  | 'REVIEW_CYCLE_COMPLETE'
  | 'MENTION_EVENT';

/**
 * Internal event structure for the PR review event bus.
 */
export interface PRReviewEvent {
  type: PRReviewEventType;
  pr_id: string;
  owner?: string;
  repo?: string;
  number?: number;
  bot_user?: string;
  requested_by?: string;
  comment_id?: number;
  body?: string;
  file?: string;
  position?: number;
  reviewer?: string;
  feedback_id?: string;
  mode?: 'draft_review' | 'final_review';
  timestamp: string;
}
