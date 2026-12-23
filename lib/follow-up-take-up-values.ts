/**
 * What the take-up model is given about one follow-up of a screenwalk: its own words, the walk it comes from, the
 * records whose words are nearest, and what an agent of the factory may do alone. Pure: no file, no network.
 *
 * It is `take-up/takeup.mjs` of Episode 587 (miadi-chronicle://587), the script that ran December's 228 items, kept to
 * the same words, the same weights and the same limits, so an answer given here compares with the ones Mia read by
 * hand (`routing-261222/follow-ups-of-december.md`). Change one of them and the comparison ends: write it down then.
 *
 * Ref: jgwill/Miadi#1323.
 */

export interface TakeUpIssue {
  /** `owner/repo#number`. */
  ref: string
  state: string
  /** The day it was closed, or empty. */
  closed: string
  title: string
}

export interface TakeUpItem {
  walk: string
  id: string
  kind: "follow-up" | "unfinished business"
  label: string
  /** Who the walk names for it. */
  owner: string
}

/** The least of a registration read here. */
export interface TakeUpWalk {
  screenwalk: string
  rounds: { proposal?: { title?: string; description?: string } }[]
  purposes: { id: string; purpose: string; segments: { id: string; label?: string; owner?: { name: string } }[] }[]
}

/** What an agent may do alone, and what always waits for a person: the model's `standing` value. */
export const TAKE_UP_STANDING =
  "An agent of the Miadi factory works on the host gaia with the repositories of jgwill (Miadi, miadi-orchestration-kit, medicine-wheel, smcraft), the chronicle's episode folders, the screenwalk records, the reviews with their transcripts, the wheel, the prompts and traces, and GitHub issues of those repositories. Alone it may read, write and correct records and pages, write documents in an episode, write code and tests, open or update issues in those repositories, and relate records. It has no phone, no body, no Google or YouTube or Facebook or Slack sign-in, and no access to Jerry's machine. A person always comes first for: a message or mail to a person, a public post, money, a deletion, access and permissions, a choice between directions, a feeling or a taste, a teaching that belongs to Ava or to a community."

/** The repositories whose issues are the records: the ones `standing` names. */
export const TAKE_UP_REPOSITORIES = ["jgwill/Miadi", "jgwill/miadi-orchestration-kit", "jgwill/medicine-wheel", "jgwill/smcraft"] as const

const STOP = new Set(
  "the a an and or of to in for on with from by as is are be it its this that into at not no all each per his her their they who what how when where which will would can could should has have had was were new more than then so up out about between within across after before one two three guillaume jgwill iggy walk follow work agent agents".split(" "),
)

export function takeUpTokens(s: string): string[] {
  return [...new Set((s.toLowerCase().match(/[a-zà-ÿ0-9]{3,}/g) ?? []).filter((w) => !STOP.has(w)))]
}

const isUnfinished = (p: { id: string; purpose: string }) => p.id === "unfinished" || p.purpose === "unfinished"

/** Every follow-up and unfinished item a walk's lists hold. */
export function takeUpItemsOf(walk: TakeUpWalk): TakeUpItem[] {
  return (walk.purposes ?? [])
    .filter((p) => ["follow-up", "unfinished"].includes(p.purpose) || ["follow-ups", "unfinished"].includes(p.id))
    .flatMap((p) => (p.segments ?? []).map((s) => ({ walk: walk.screenwalk, id: s.id, kind: isUnfinished(p) ? ("unfinished business" as const) : ("follow-up" as const), label: s.label ?? "", owner: s.owner?.name ?? "no one named" })))
}

/** The issues, and the follow-ups of later walks, whose words are nearest to an item's: at most eight and three. */
export function nearestRecords(item: Pick<TakeUpItem, "walk" | "label">, issues: TakeUpIssue[], others: TakeUpItem[]): string {
  const read = issues.map((i) => ({ i, words: new Set(takeUpTokens(i.title)) }))
  const seen = new Map<string, number>()
  for (const { words } of read) for (const w of words) seen.set(w, (seen.get(w) ?? 0) + 1)
  const weight = (w: string) => Math.log(1 + issues.length / (1 + (seen.get(w) ?? 0)))
  const mine = takeUpTokens(item.label)
  const named = [...item.label.matchAll(/#(\d+)/g)].map((m) => `jgwill/Miadi#${m[1]}`)
  const nearIssues = read
    .map(({ i, words }) => ({ i, s: mine.reduce((n, w) => n + (words.has(w) ? weight(w) : 0), 0) + (named.includes(i.ref) ? 99 : 0) }))
    .filter((x) => x.s > 0)
    .sort((x, y) => y.s - x.s)
    .slice(0, 8)
    .map(({ i }) => `${i.ref} · ${i.state.toLowerCase()}${i.closed ? ` ${i.closed}` : ""} · ${i.title}`)
  const later = others
    .filter((o) => o.walk > item.walk)
    .map((o) => {
      const theirs = new Set(takeUpTokens(o.label))
      return { o, s: mine.reduce((n, w) => n + (theirs.has(w) ? weight(w) : 0), 0) }
    })
    .filter((x) => x.s > 9)
    .sort((x, y) => y.s - x.s)
    .slice(0, 3)
    .map(({ o }) => `walk ${o.walk}/${o.id} · later follow-up · ${o.label.slice(0, 220)}`)
  return [...nearIssues, ...later].join("\n") || "No record shares its words."
}

/** The addresses of the records in a `records` value, without their titles. */
export function recordRefs(records: string): string[] {
  return records.split("\n").filter((l) => l.includes(" · ")).map((l) => l.split(" · ")[0].trim())
}

/** The model's four values for one item. */
export function takeUpValues(item: TakeUpItem, walk: TakeUpWalk, issues: TakeUpIssue[], others: TakeUpItem[]): { followup: string; walk: string; records: string; standing: string } {
  const proposal = walk.rounds?.at(-1)?.proposal
  return {
    // Trimmed as `smcx` trims a value it reads, so the words and their sha256 are the ones December's run sent.
    followup: `${item.kind}: ${item.label}\nNamed for it in the walk: ${item.owner}`.trim(),
    walk: `${proposal?.title ?? walk.screenwalk} (${walk.screenwalk})\n${(proposal?.description ?? "").slice(0, 900)}`.trim(),
    records: nearestRecords(item, issues, others),
    standing: TAKE_UP_STANDING,
  }
}
