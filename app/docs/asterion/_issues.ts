/**
 * The issues this guide stands on, and the issues it proposes.
 *
 * "open" issues exist and are linked. "proposed" issues do not exist yet: each is
 * a title and a reason, shown with a Proposed label, and becomes "open" (with its
 * number) only when someone files it. Nothing here is opened by rendering a page.
 */

export type GuidePage = "overview" | "threads" | "coaia-narrative"

export interface OpenIssue {
  ref: string
  says: string
  pages: GuidePage[]
}

export interface ProposedIssue {
  code: string
  repo: string
  title: string
  why: string
  relates: string[]
  pages: GuidePage[]
}

export const OPEN_ISSUES: OpenIssue[] = [
  {
    ref: "miadisabelle/asterion#12",
    says: "The layers and docs proposal. Every segment below is one of its sub-issues.",
    pages: ["overview"],
  },
  {
    ref: "miadisabelle/asterion#17",
    says: "What Asterion's own /docs should say about the running product (DP1 to DP9). It is empty on every deployment today.",
    pages: ["overview", "coaia-narrative"],
  },
  {
    ref: "miadisabelle/asterion#19",
    says: "Where Asterion's layers and docs land in jgwill/Miadi when Asterion is absorbed.",
    pages: ["overview", "coaia-narrative"],
  },
  {
    ref: "miadisabelle/asterion#20",
    says: "What a thread is, revised 2026-10-07: the concern definition (D12), six states (D13, D17), the type names the keeper (D16). Q3 open.",
    pages: ["overview", "threads"],
  },
  {
    ref: "miadisabelle/asterion#21",
    says: "The recommendation behind D12 and D13: a thread is a concern a reader follows. Taken 2026-10-07.",
    pages: ["overview", "threads"],
  },
  {
    ref: "miadisabelle/asterion#22",
    says: "A ceremony is a room whose turns form a discussion (D14, taken 2026-10-07). Q8, the room's table name, open.",
    pages: ["overview", "threads"],
  },
  {
    ref: "miadisabelle/asterion#11",
    says: "A circle reaches Asterion with each person's consent. Retitled for the room shape. The first sync waits for the room tables.",
    pages: ["threads"],
  },
  {
    ref: "miadisabelle/asterion#10",
    says: "A thread opened with the Mino seat (seat-branch).",
    pages: ["threads"],
  },
]

/** Codes PI1, PI2, … (PI = proposed issue). A code is never reassigned. */
export const PROPOSED_ISSUES: ProposedIssue[] = [
  {
    code: "PI1",
    repo: "jgwill/Miadi",
    title: "Asterion's docs have one home before the absorption",
    why: "Asterion's own /docs is empty and its pages are proposed as Markdown files in that repository, while jgwill/Miadi now has /docs/asterion as pages of its own. Two homes for the same docs will drift. The issue decides which one is written to, and how the other points at it.",
    relates: ["miadisabelle/asterion#17", "miadisabelle/asterion#18", "miadisabelle/asterion#19"],
    pages: ["overview"],
  },
  {
    code: "PI3",
    repo: "jgwill/Miadi",
    title: "The docs name the five things the factory calls a thread",
    why: "\"Thread\" named five things across the factory (F32). D11 keeps the word for the narrative thread, and the threads page lists the other four names. The issue asks every other docs page to use them, so a reader meets one word for one thing.",
    relates: ["miadisabelle/asterion#20"],
    pages: ["overview", "threads"],
  },
  {
    code: "PI4",
    repo: "jgwill/Miadi",
    title: "Miadi's own issue charts reach Asterion as a private project",
    why: "jgwill/Miadi writes one chart per issue through coaia-narrative's writer, and it is the one chart memory not connected to Asterion, because the repository is private and Asterion serves three public sites (F27). Asterion now registers private projects that only signed-in writers see.",
    relates: ["miadisabelle/asterion#19", "miadisabelle/asterion#9"],
    pages: ["overview", "coaia-narrative"],
  },
]
