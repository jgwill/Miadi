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
    says: "A thread is an ordered line of beats. One definition, five statements per type. D10, D11.",
    pages: ["overview", "threads"],
  },
  {
    ref: "miadisabelle/asterion#21",
    says: "A thread is a concern a reader follows, and its beats are what happened about it. D12, D13.",
    pages: ["overview", "threads"],
  },
  {
    ref: "miadisabelle/asterion#22",
    says: "A ceremony is a room: its turns form a discussion, and its concerns are threads. D14.",
    pages: ["overview", "threads"],
  },
  {
    ref: "miadisabelle/asterion#11",
    says: "A ceremony held in a Miadi circle reaches Asterion with each person's consent. Built, first sync waiting.",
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
    code: "PI2",
    repo: "jgwill/Miadi",
    title: "/docs/asterion/threads states one definition once D10 to D14 are taken",
    why: "The threads page shows both definitions side by side because neither is decided. When Guillaume takes the decisions, the page states the one adopted, redraws Ada's circle if a ceremony becomes a room, and removes the comparison.",
    relates: ["miadisabelle/asterion#20", "miadisabelle/asterion#21", "miadisabelle/asterion#22"],
    pages: ["overview", "threads"],
  },
  {
    code: "PI3",
    repo: "jgwill/Miadi",
    title: "The docs name the five things the factory calls a thread",
    why: "\"Thread\" names five things across the factory (F32). If D11 is taken, the other four get their own names, and the docs need one place that lists them, so every page uses the same words.",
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
