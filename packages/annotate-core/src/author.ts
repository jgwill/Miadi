/**
 * Who a mark is by, decided once. The rule travels with the package; the
 * evidence does not. A host reads its own token or network identity and hands
 * the result in — this module never sees a header or a secret.
 *
 * The decision keeps two people apart, as a commit keeps its author apart from
 * its committer: `author` is the name the mark carries, `by` is whose request
 * carried it. `basis` says how the author was known. A reader can then tell a
 * mark Mia signed from a mark someone else typed as "Mia".
 */

import type { AnnotatorLabels, AuthorBasis, MarkAuthor, StoredMark } from "./types.js";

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
  /** The request says the typed author was entered on purpose (`MarkRequest.entered`). */
  entered?: boolean;
}

export interface AuthorDecision {
  author: MarkAuthor | null;
  /** How `author` was known. Set whenever `author` is. */
  basis?: AuthorBasis;
  /** Whose request carried the mark: the signer, else the vouched identity. Null when nobody could be named. */
  by?: MarkAuthor | null;
  /** Set when the request must be refused because the claims disagree (HTTP 409). */
  refused?: string;
}

const copy = (a: MarkAuthor): MarkAuthor => ({ id: a.id, name: a.name });

/**
 * Precedence: a signed token, then a host-asserted identity, then a typed
 * author that passes `isMarkAuthor`.
 *
 * A signed request whose body names a different author is refused rather than
 * silently corrected, unless the request says the name was entered on purpose:
 * then the mark carries the typed name with `basis: "typed"` and `by` naming
 * the signer, so the name is the person's choice and the token stays
 * accountable for it. A host-asserted identity ignores a body author unless it
 * was entered on purpose, the same way. `author: null` without `refused` means
 * nobody could be named (HTTP 400 in Miadi).
 */
export function resolveAuthor(evidence: AuthorEvidence): AuthorDecision {
  const { signed, asserted, typed, entered } = evidence;
  const voucher = signed ?? asserted ?? null;
  if (voucher) {
    const basis: AuthorBasis = signed ? "signed" : "asserted";
    const by = copy(voucher);
    if (typed === undefined || (isMarkAuthor(typed) && typed.id === voucher.id)) {
      return { author: copy(voucher), basis, by };
    }
    if (entered === true && isMarkAuthor(typed)) return { author: copy(typed), basis: "typed", by };
    if (signed) {
      return {
        author: null,
        refused: `this token is ${signed.name}'s: a mark made with it carries ${signed.name}, not the author in the body, unless the request says the name was entered (entered: true)`,
      };
    }
    return { author: copy(voucher), basis, by };
  }
  if (isMarkAuthor(typed)) return { author: copy(typed), basis: "typed", by: null };
  return { author: null };
}

/**
 * What a reader is told about a stored mark's author besides the name: whose
 * request carried a typed name, or that nobody vouched for it. Null when there
 * is nothing to add — a signed or asserted author, an unsigned mark, or a mark
 * made before the basis was recorded.
 */
export function attributionNote(
  mark: Pick<StoredMark, "author" | "author_name" | "author_basis" | "author_by" | "author_by_name">,
  labels: Pick<AnnotatorLabels, "enteredBy" | "unverified">,
): string | null {
  if (!mark.author_name || mark.author_basis !== "typed") return null;
  if (!mark.author_by) return labels.unverified;
  return labels.enteredBy(mark.author_by_name ?? mark.author_by);
}
