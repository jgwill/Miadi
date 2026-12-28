/**
 * Where the agreement of a ceremony stands on the ceremony's page, and what its closed line says
 * (jgwill/Miadi#1440, `rispecs/shared-creation/SPEC.md`). No server code: the card and the test share it.
 */

export type AgreementLang = "en" | "fr"
/** At the top where somebody holds it, at the foot where nobody makes a piece together, nowhere for a reader it does not concern. */
export type AgreementPlace = "top" | "foot" | null

export function agreementPlace({ shared, seated, closed }: { shared: boolean; seated: boolean; closed: boolean }): AgreementPlace {
  if (shared) return "top"
  return seated && !closed ? "foot" : null
}

/** Beside the title, short enough for one row of a phone: what this person has to know of it. `holding` names who holds it now, `accepted` is this person's own day. */
export function agreementLine(lang: AgreementLang, { holding, accepted, waits }: { holding: readonly string[]; accepted?: string | null; waits?: boolean }): string {
  const fr = lang === "fr"
  if (waits) return fr ? "nouvelle version" : "a new version to read"
  if (accepted) {
    const day = new Date(accepted).toLocaleDateString(fr ? "fr-CA" : "en-GB", { day: "numeric", month: "short" })
    return fr ? `accepté le ${day}` : `you accepted ${day}`
  }
  if (holding.length === 0) return fr ? "lire le texte" : "read the text"
  const and = fr ? " et " : " and "
  const who = holding.length > 2 ? `${holding[0]}${and}${holding.length - 1} ${fr ? "autres" : "others"}` : holding.join(and)
  return fr ? `${who} ${holding.length > 1 ? "ont" : "a"} accepté` : `${who} accepted`
}
