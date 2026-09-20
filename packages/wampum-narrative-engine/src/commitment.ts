import type { CommitmentLog } from './types.js'

/**
 * A bond that has been challenged. Nothing is deleted: the log keeps its
 * signatories and records why it stopped counting.
 */
export function callUnderReview(log: CommitmentLog, note?: string): CommitmentLog {
  const { note: previous, ...rest } = log
  void previous
  return { ...rest, status: 'under_review', ...(note === undefined ? {} : { note }) }
}

/**
 * Re-affirm the bond. The tradition's name for the maintenance act is polishing
 * the chain, and the name is kept because it says what the operation is: the
 * bond was always there, and it is being made bright again.
 */
export function polishTheChain(log: CommitmentLog, at: string = new Date().toISOString()): CommitmentLog {
  // `note` says why the status is what it is, so it does not outlive the status
  // it explained. Carrying "the 2026 dispute" onto a renewed bond would make
  // the log state the opposite of what happened.
  const { note, ...rest } = log
  void note
  return { ...rest, status: 'renewed_bond', last_affirmed: at }
}

/**
 * A renewed bond settling back to ordinary standing. This is the step a
 * records system usually has no name for: the agreement is still true, and it
 * is due again. `last_affirmed` is kept so a consumer can say how long ago.
 */
export function restToActive(log: CommitmentLog): CommitmentLog {
  const { note, ...rest } = log
  void note
  return { ...rest, status: 'active' }
}

/** A fresh log for a bond nobody has challenged yet. */
export function openCommitment(signatories: string[], witnesses?: string[]): CommitmentLog {
  return {
    signatories: [...signatories],
    ...(witnesses === undefined ? {} : { witnesses: [...witnesses] }),
    status: 'active',
  }
}
