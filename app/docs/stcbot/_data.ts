/**
 * Data for the STC steering docs surface.
 *
 * Every row was read from the tree or from live command output on the date in
 * VERIFIED_ON. Nothing here is remembered. When a claim can no longer be
 * verified, it moves to OPEN_GATES rather than being quietly dropped.
 */

export const VERIFIED_ON = "2026-07-28"

export const STATUS: { label: string; value: string }[] = [
  { label: "seats", value: "five — stcissue, stcgoal, stckin, stcmastery, stcbot" },
  { label: "target", value: "tmux session stcbot, pinned to the pane running claude" },
  { label: "dispatches", value: "101 recorded in .stc/dispatches.jsonl" },
  { label: "routes", value: "nine live under app/api/stc" },
  { label: "hooks", value: "21 handlers in .github-hooks" },
]

export type Route = {
  path: string
  methods: string
  does: string
  writes: string
}

/** The nine live routes. app/api/stc/mention/ is an empty directory and is not one of them. */
export const ROUTES: Route[] = [
  {
    path: "app/api/stc/steer",
    methods: "POST, GET",
    does: "The verb. Composes the prompt, resolves the tmux pane, types the keystrokes, presses Enter. A refused dispatch returns 409, not 500.",
    writes: "keystrokes into tmux · .stc/dispatches.jsonl",
  },
  {
    path: "app/api/stc/steering",
    methods: "GET, PUT, POST",
    does: "The noun. Edits and previews the per-seat prompt set. POST accepts only { action: 'preview' } and refuses anything else with 'use POST /api/stc/steer to dispatch'.",
    writes: "config/stc-steering.json, backed up before each replace",
  },
  {
    path: "app/api/stc/store-mention",
    methods: "POST",
    does: "Records that a mention arrived, keyed by mention id, by date, and by bot.",
    writes: "Redis stc:mention:* and stc:mentions:*",
  },
  {
    path: "app/api/stc/mentions",
    methods: "GET",
    does: "Reads mentions back, joined with their webhook and beat keys.",
    writes: "—",
  },
  {
    path: "app/api/stc/triage",
    methods: "GET",
    does: "Reads the verdicts seats wrote. Exists because nothing read them back; the scan allowlist deliberately excludes the stc: prefix.",
    writes: "—",
  },
  {
    path: "app/api/stc/charts",
    methods: "GET, POST",
    does: "Thirteen chart actions — initialize, add-observation, add-action, add-beat, telescope-action, commit, sync and the rest.",
    writes: ".coaia/*.jsonl inside the resolved workspace",
  },
  {
    path: "app/api/stc/jsonl",
    methods: "GET, PUT",
    does: "Raw read and write of a workspace chart store, with auto-commit.",
    writes: ".coaia/*.jsonl",
  },
  {
    path: "app/api/stc/workspaces",
    methods: "GET, POST, DELETE",
    does: "Maps a repository to the directory a seat works in. A mapping alone is enough for the issues hook to route — no @mention required.",
    writes: "the workspace resolver config",
  },
  {
    path: "app/api/stc/stats",
    methods: "GET",
    does: "Per-seat, per-day counts.",
    writes: "—",
  },
]

export type Surface = { path: string; shows: string }

/** Pages a human can open today. */
export const SURFACES: Surface[] = [
  {
    path: "app/stc-steering/page.tsx",
    shows:
      "Live target status, the per-seat prompt editor, the rendered keystrokes with a character count, the dispatch log, and a free-text field that steers a seat from the browser through the same funnel the webhook uses.",
  },
  {
    path: "app/stc-monitor/page.tsx",
    shows:
      "Charts per workspace — desired outcome, current reality, action-step progress, telescoped sub-charts. Read-only; every edit affordance links to /stc-config.",
  },
  {
    path: "app/stc-config/page.tsx",
    shows: "Workspace mapping CRUD, with the full chart editor embedded per workspace.",
  },
  {
    path: "app/docs/kids/stc-bots/page.tsx",
    shows: "The teaching page, with three live widgets reading stats, mentions and workspaces.",
  },
]

export type Gate = { title: string; detail: string; evidence: string }

/**
 * Named, not hidden. Each of these was reproduced or read from the tree on
 * VERIFIED_ON. An open gate is preferable to an invented fact.
 */
export const OPEN_GATES: Gate[] = [
  {
    title: "A dispatch can fan out to the same seat twice",
    detail:
      "The 120-second debounce reads .stc/dispatches.jsonl to decide whether it has already steered — but the first request has not appended its record yet. Two events arriving inside that window both dispatch, and the seat receives its steering doubled.",
    evidence: ".stc/dispatches.jsonl — two records 27ms apart, same bot, repository and issue, both dispatched: true",
  },
  {
    title: "A second message about the same issue overwrites the first answer",
    detail:
      "The triage key is derived from repository and issue number, so steering a seat twice about one issue points both verdicts at the same key. There is no threading model in SteerInput and no reply-to-this-dispatch affordance.",
    evidence: "lib/stc/steering.ts — buildTriageKey",
  },
  {
    title: "The verdicts a seat writes are invisible in the browser",
    detail:
      "GET /api/stc/triage is complete and consumed by two shell scripts. No page or component fetches it. The dispatch log shows the triage key as an opaque string beside the send that minted it, and never what came back.",
    evidence: "app/api/stc/triage/route.ts · scripts/stc-outstanding.sh · scripts/stc-dispatch-work.sh",
  },
  {
    title: "The obligations have no route",
    detail:
      ".stc/drafts holds text a human is meant to send; .stc/briefs holds work handed to a lane. The README states the contract — nothing here is a log; everything here is an obligation until it is resolved. Neither directory is served by any route, so the four states stc-outstanding.sh reports exist only as terminal output.",
    evidence: ".stc/README.md · no HTTP route references .stc/drafts or .stc/briefs",
  },
  {
    title: "app/api/stc/mention is an empty directory",
    detail:
      "It contains no route.ts and exposes nothing. The live route is the plural, app/api/stc/mentions.",
    evidence: "ls app/api/stc/mention — empty",
  },
  {
    title: "Nothing rejects a bare issue reference",
    detail:
      "There is no commit-msg hook in this repository. /a/src/scripts/git_command_validator.sh polices staging breadth only — git add . / -A / --all and git commit -a — never message content. A bare #123 resolves against jgwill/Miadi regardless of which repository it meant.",
    evidence: ".git/hooks holds only commit-msg.sample · git config core.hooksPath is unset",
  },
]

export type SessionTrace = {
  date: string
  what: string
  artifact?: string
}

/**
 * The trail. Each day's published ledger is linked here so a page can be walked
 * back to the session that changed it.
 */
export const SESSION_HISTORY: SessionTrace[] = [
  {
    date: "2026-07-28",
    what:
      "Day four. Triaged miadisabelle/workspace#63 and avadisabelle/coaia-narrative#50. Established that the chart store is config-locked rather than session-locked, that the duplicate dispatch above is real, and that no wampum belt exists yet in any live store. Yesterday's branch landed on main as one squashed commit with every reference written in full.",
    artifact: "https://claude.ai/code/artifact/042f0244-ae40-4096-98a2-c74af074b192",
  },
]

export const ISSUE_REFS: { issue: string; label?: string }[] = [
  { issue: "jgwill/Miadi#529", label: "Atlas — the documentation entity this surface belongs to" },
  { issue: "jgwill/Miadi#530", label: "Event-driven documentation workflow" },
  { issue: "jgwill/Miadi#567", label: "The 260727 day, squashed onto main" },
]

export const CROSS_REPO_REFS: { ref: string; url: string; label: string }[] = [
  {
    ref: "miadisabelle/workspace#63",
    url: "https://github.com/miadisabelle/workspace/issues/63",
    label: "the chart store, and where it lives",
  },
  {
    ref: "miadisabelle/workspace#62",
    url: "https://github.com/miadisabelle/workspace/issues/62",
    label: "the seat's return path",
  },
  {
    ref: "avadisabelle/coaia-narrative#50",
    url: "https://github.com/avadisabelle/coaia-narrative/issues/50",
    label: "displaying Wampum Belt content from a chart",
  },
]
