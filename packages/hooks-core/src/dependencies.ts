// Dependency wait contracts for Miadi hook/chronicle handoffs.
//
// This module intentionally carries data contracts only. It lets a chronicle,
// gateway, or interpreter record "this work is intentionally waiting on that
// result" without implementing queueing, tmux capture, or product persistence in
// hooks-core.

export const EPISODE_DEPENDENCY_AWAITING_EVENT = "episode.dependency.awaiting" as const;

export type DependencyStatus = "awaiting";

export type DependencyReference = {
  /** Stable episode / package / session / endeavor identifier being waited on. */
  episode: string;
  /** Desired result that would make the dependency ready to resume. */
  result: string;
  /** Current state; normalized to awaiting by the builder. */
  status: DependencyStatus;
  /** Source files, ledgers, or URLs that explain why this dependency exists. */
  evidence?: string[];
  /** Preferred pickup files once the dependency result becomes available. */
  resume_paths?: string[];
  /** Optional short note for human-facing handoffs. */
  note?: string;
};

export type DependencyReferenceInput = Omit<DependencyReference, "status"> & {
  status?: DependencyStatus;
};

export type DependencyBundle = {
  /** What kind of artifact is being safeguarded while it waits. */
  kind: "chronicle" | "package" | "plan" | "sessiondata" | "other";
  /** Local path, repo path, URL, or durable handle for the bundle. */
  path: string;
  /** Human-readable bundle name. */
  title?: string;
  /** Optional supporting artifacts for the bundle itself. */
  evidence?: string[];
};

export type EpisodeDependencyAwaitingPayload = {
  dependency_status: DependencyStatus;
  /** Work item whose realization is suspended or gated. */
  from_episode: string;
  /** Work/results required before this item should resume. */
  waiting_on: DependencyReference[];
  /** Artifact bundle that should be preserved while waiting. */
  bundle?: DependencyBundle;
  /** Desired state being protected by this wait record. */
  desired_outcome?: string;
  /** Concrete pickup action for the next agent/human. */
  next_resume_action?: string;
};

export type BuildEpisodeDependencyAwaitingInput = Omit<
  EpisodeDependencyAwaitingPayload,
  "dependency_status" | "waiting_on"
> & {
  waiting_on: DependencyReferenceInput[];
};

export function buildEpisodeDependencyAwaitingPayload(
  input: BuildEpisodeDependencyAwaitingInput
): EpisodeDependencyAwaitingPayload {
  return {
    dependency_status: "awaiting",
    from_episode: input.from_episode,
    waiting_on: input.waiting_on.map((dependency) => ({
      ...dependency,
      status: "awaiting"
    })),
    bundle: input.bundle,
    desired_outcome: input.desired_outcome,
    next_resume_action: input.next_resume_action
  };
}
