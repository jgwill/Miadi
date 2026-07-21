// Episode 128 supervised-launch record.
//
// The Episode 128 producer was started as a background shell job whose child
// kept the hook's descriptors: the permission flow stayed blocked until the
// worker returned, the producer UUID was generated inside the worker, and no
// PID, stdio paths, or attempt count were stored. This module types the launch
// record that cycle lacked, with field names taken from the reconstructed
// manifest's `producer.supervision` block so real evidence maps verbatim.

export type SupervisedLaunch = {
  /** Producer session identity — must exist before the worker starts. */
  producer_session_id: string;
  /** True only when the id above was generated and persisted pre-launch. */
  session_id_generated_before_launch: boolean;
  /** Durable owner of the worker, e.g. "herdr pane w4:pD", "queue:miette". */
  launcher: string;
  /** PID or equivalent process reference, when one was captured. */
  process_ref?: string;
  /** Child stdio must not share the hook transport ("unknown" = not proven). */
  descriptors_detached: boolean | "unknown";
  stdout_log?: string | null;
  stderr_log?: string | null;
  launched_at?: string;
  child_finished_at?: string;
  /** 1-based launch attempt; retries increment, never overwrite. */
  attempt: number;
};

export type SupervisedLaunchValidation = {
  valid: boolean;
  errors: string[];
  warnings: string[];
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

// A launch record is valid only when it proves the three Episode 128 defects
// absent: late identity, undetached descriptors, unsupervised ownership.
export function validateSupervisedLaunch(value: unknown): SupervisedLaunchValidation {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (typeof value !== "object" || value === null) {
    return { valid: false, errors: ["launch record must be an object"], warnings };
  }
  const launch = value as Partial<SupervisedLaunch>;

  if (!isNonEmptyString(launch.producer_session_id)) {
    errors.push("producer_session_id is required");
  }
  if (launch.session_id_generated_before_launch !== true) {
    errors.push(
      "producer session id must be generated and persisted before launch (episode 128: it was created inside the worker)"
    );
  }
  if (!isNonEmptyString(launch.launcher)) {
    errors.push("launcher is required — a durable pane, queue, or service must own the worker");
  }
  if (launch.descriptors_detached !== true) {
    errors.push(
      "descriptors_detached must be true (episode 128: a background `&` child kept hook descriptors and blocked the permission flow)"
    );
  }
  if (typeof launch.attempt !== "number" || !Number.isInteger(launch.attempt) || launch.attempt < 1) {
    errors.push("attempt must be an integer >= 1");
  }
  if (!isNonEmptyString(launch.stdout_log ?? undefined)) {
    warnings.push("stdout_log is not captured");
  }
  if (!isNonEmptyString(launch.stderr_log ?? undefined)) {
    warnings.push("stderr_log is not captured");
  }
  if (!isNonEmptyString(launch.launched_at ?? undefined)) {
    warnings.push("launched_at is not captured");
  }

  return { valid: errors.length === 0, errors, warnings };
}
