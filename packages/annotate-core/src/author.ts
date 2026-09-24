/**
 * Who a mark is by, decided once. The rule travels with the package; the
 * evidence does not. A host reads its own token or network identity and hands
 * the result in — this module never sees a header or a secret.
 */

import type { MarkAuthor } from "./types.js";

/** A principal id: a login, an e-mail, a seat name. Never empty, never a control character. */
export const AUTHOR_ID_PATTERN = /^[A-Za-z0-9@._:/+-]{1,120}$/;

export function isMarkAuthor(v: unknown): v is MarkAuthor {
  if (typeof v !== "object" || v === null) return false;
  const a = v as { id?: unknown; name?: unknown };
  return (
    typeof a.id === "string" &&
    AUTHOR_ID_PATTERN.test(a.id) &&
    typeof a.name === "string" &&
    a.name.trim().length > 0 &&
    a.name.length <= 80 &&
    !/[\p{Cc}]/u.test(a.name)
  );
}

export interface AuthorEvidence {
  /** The person a verified token belongs to. */
  signed?: MarkAuthor | null;
  /** A person the host itself vouches for, such as a trusted network identity. */
  asserted?: MarkAuthor | null;
  /** Whatever the request body claimed. Untrusted until checked here. */
  typed?: unknown;
}

export interface AuthorDecision {
  author: MarkAuthor | null;
  /** Set when the request must be refused because the claims disagree (HTTP 409). */
  refused?: string;
}

/**
 * Precedence: a signed token, then a host-asserted identity, then a typed
 * author that passes `isMarkAuthor`. A signed request whose body names a
 * different author is refused rather than silently corrected. `author: null`
 * without `refused` means nobody could be named (HTTP 400 in Miadi).
 */
export function resolveAuthor(evidence: AuthorEvidence): AuthorDecision {
  const { signed, asserted, typed } = evidence;
  if (signed) {
    if (typed !== undefined && !(isMarkAuthor(typed) && typed.id === signed.id)) {
      return {
        author: null,
        refused: `this token is ${signed.name}'s: a mark made with it carries ${signed.name}, not the author in the body`,
      };
    }
    return { author: signed };
  }
  if (asserted) return { author: asserted };
  if (isMarkAuthor(typed)) return { author: { id: typed.id, name: typed.name } };
  return { author: null };
}
