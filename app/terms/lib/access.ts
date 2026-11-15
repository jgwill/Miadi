/**
 * Who the draft of the terms of use is shown to (jgwill/Miadi#1026).
 *
 * The draft's own record names the people it is shown to: `shown_to` in
 * docs/terms/terms.json, a list of person ids on the chronicle wheel. The page
 * follows that record and nothing else. A role does not open it: six people
 * hold the admin role, and the draft is shown to one. A shared token is held
 * by software, never by a person, so it opens nothing here.
 *
 * Showing the draft to another person is a change to `shown_to`, decided by
 * the person the terms belong to. No imports, so the test compiles it alone.
 */

export interface TermsViewer {
  person: { id: string }
  /** Set when the caller signed in with one of the shared tokens. */
  system?: "writer" | "reader"
}

export function seesTerms(shownTo: readonly string[], viewer: TermsViewer | null | undefined): boolean {
  if (!viewer || viewer.system) return false
  return shownTo.includes(viewer.person.id)
}
