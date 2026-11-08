"use client"

/**
 * PDE Workbench — full-viewport interactive decomposition UI
 * Ported from Claude Design (claude.ai/design)
 * On mount (and on the sidebar Refresh button) the tree is loaded from
 * GET /api/pde/list + GET /api/pde/<uuid> via `from-api.ts`. When the API is
 * unreachable, unauthorised, or returns no decompositions, SAMPLE_DATA stays in
 * place and the sidebar banner says so. Edits, steers and runner output remain
 * local state; nothing here writes back to the API yet (jgwill/Miadi#286).
 * The URL carries the place: ?pde=<uuid> (and ?workspace=, ?tab= when not the
 * default), written with history.replaceState on every selection and read
 * once on mount, so a bookmark returns to the same PDE.
 */

import React, {
  useState,
  useEffect,
  useReducer,
  useRef,
  useCallback,
  Fragment,
} from "react"
import { authenticatedFetch } from "@/lib/client-auth"
import type { PdeDetailResponse, PdeListResponse, PdeWorkspaceRef } from "@/lib/pde-types"
import { storeFromDetails, steersFromApi } from "./from-api"

// ─── UUID helper ──────────────────────────────────────────────────────────────

function newUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  // Fallback for environments without crypto.randomUUID
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16)
  })
}

// ─── Types ────────────────────────────────────────────────────────────────────

export type ChildKind =
  | "milestone"
  | "issue"
  | "sub-task"
  | "follow-up"
  | "refinement"
  | "sibling"

type DirectionKey = "east" | "south" | "west" | "north"

interface DirectionData {
  ceremony: string
  text: string
  count: number
}

interface SecondaryIntent {
  id: string
  text: string
}

interface Ambiguity {
  id: string
  text: string
  resolved: boolean
}

interface ActionItem {
  id: string
  text: string
  facet: string
}

interface Decomposition {
  prompt: string
  primary_intent: string
  secondary_intents: SecondaryIntent[]
  ambiguities: Ambiguity[]
  action_stack: ActionItem[]
  directions: Record<DirectionKey, DirectionData>
}

export interface PdeMeta {
  schema_version: number
  root_pde_id: string
  parent_pde_id: string | null
  parent_pde_dir: string | null
  child_kind: ChildKind
  children: { uuid: string; kind: ChildKind; created_at: string }[]
  provenance: Record<string, unknown>
  engine: string
  model: string
  session_id: string | null
  session_id_source: string
  created_at: string
  updated_at: string
}

interface Clarifications {
  resolved: string[]
  proposed_rewrites?: string[]
  still_open: string[]
  next_step?: string
}

interface QmdQueries {
  search_queries: string[]
  semantic_queries: string[]
  skipped: { query: string; reason: string }[]
}

interface Enrichment {
  covenant_status: string
  ledger: { status: string; q: string; facet?: string; reason?: string }[]
  clusters: {
    facet: string
    title: string
    count: number
    claim: string
    citations: string[]
  }[]
}

interface FourQuestions {
  information: { id: string; q: string; source: string }[]
  clarification: { id: string; q: string; source: string }[]
  implication: { id: string; q: string; source: string }[]
  discrepancy: { id: string; q: string; source: string }[]
}

/**
 * One `steers/<YYMMDDHHMMSS>.md` artifact, as `from-api.ts` maps it.
 * `prompt`/`response` are the parsed sections; `body` is the fallback the
 * timeline shows when a file carried neither (hand-written, or pre-header).
 */
export interface Steer {
  ts: string
  body: string
  engine: string
  model?: string | null
  sessionId?: string | null
  prompt?: string
  response?: string
  file?: string
  truncated?: boolean
}

export interface Pde {
  uuid: string
  folder: string
  timestamp: string
  title: string
  kind: ChildKind
  parent: string | null
  children: string[]
  meta: PdeMeta
  decomposition: Decomposition
  clarifications: Clarifications | null
  qmd_queries: QmdQueries | null
  enrichment: Enrichment | null
  four_questions: FourQuestions | null
  steers: Steer[]
  _runningStep?: number
}

export interface PdeStore {
  pdes: Record<string, Pde>
  rootIds: string[]
}

export type LoadState = "loading" | "live" | "sample" | "error"

// ─── Workspace selection ──────────────────────────────────────────────────────
// The tree can be scoped to one workspace (a `.pde` root known to the API) or to
// all of them. The choice is persisted per-browser; the API is the authority on
// which workspaces exist, so an unknown stored id falls back to "all".

export const ALL_WORKSPACES = "all"
const WORKSPACE_STORAGE_KEY = "pde-workbench.workspace"
const DEFAULT_TAB = "decomposition"
const KNOWN_TABS = new Set(["decomposition", "inquiry", "four-questions", "lineage", "steers", "meta", "json"])

/** ?pde=, ?workspace=, ?tab= as the browser has them right now (client only). */
function readUrlPlace(): { pde: string | null; workspace: string | null; tab: string | null } {
  try {
    const params = new URLSearchParams(window.location.search)
    const pick = (k: string) => {
      const v = params.get(k)?.trim()
      return v ? v : null
    }
    return { pde: pick("pde"), workspace: pick("workspace"), tab: pick("tab") }
  } catch {
    return { pde: null, workspace: null, tab: null }
  }
}

/** Write the place into the URL without a navigation (Next integrates replaceState). */
function writeUrlPlace(place: { pde: string | null; workspace: string; tab: string }): void {
  try {
    const params = new URLSearchParams()
    if (place.pde) params.set("pde", place.pde)
    if (place.workspace !== ALL_WORKSPACES) params.set("workspace", place.workspace)
    if (place.tab !== DEFAULT_TAB) params.set("tab", place.tab)
    const next = params.toString()
    const current = window.location.search.replace(/^\?/, "")
    if (next === current) return
    const url = next ? `${window.location.pathname}?${next}` : window.location.pathname
    // null state, as the Next docs show: the router syncs useSearchParams without a navigation.
    window.history.replaceState(null, "", url)
  } catch {
    // history unavailable: the selection still works, it is just not bookmarkable
  }
}

function readStoredWorkspace(): string {
  try {
    const stored = window.localStorage.getItem(WORKSPACE_STORAGE_KEY)
    return stored && stored.trim() ? stored : ALL_WORKSPACES
  } catch {
    return ALL_WORKSPACES
  }
}

function writeStoredWorkspace(id: string): void {
  try {
    if (id === ALL_WORKSPACES) window.localStorage.removeItem(WORKSPACE_STORAGE_KEY)
    else window.localStorage.setItem(WORKSPACE_STORAGE_KEY, id)
  } catch {
    // storage unavailable (private window, blocked site data) — selection stays in memory
  }
}

/** Tolerates a list response written before the API carried `workspaces`. */
function parseWorkspaces(raw: unknown): PdeWorkspaceRef[] {
  if (!Array.isArray(raw)) return []
  const out: PdeWorkspaceRef[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue
    const rec = entry as Record<string, unknown>
    const id = typeof rec.id === "string" ? rec.id : ""
    if (!id) continue
    out.push({
      id,
      label: typeof rec.label === "string" && rec.label ? rec.label : id,
      path: typeof rec.path === "string" ? rec.path : "",
      count: typeof rec.count === "number" ? rec.count : 0,
    })
  }
  return out
}

function workspaceLabel(workspaces: PdeWorkspaceRef[], id: string): string {
  if (id === ALL_WORKSPACES) return "all workspaces"
  return workspaces.find((w) => w.id === id)?.label ?? id
}

// ─── Kind colours ─────────────────────────────────────────────────────────────

const KIND_COLORS: Record<string, { dot: string; bg: string; fg: string }> = {
  milestone:  { dot: "var(--wb-ember-500)",   bg: "var(--wb-ember-100)",   fg: "var(--wb-ember-700)"   },
  issue:      { dot: "var(--wb-sunrise-500)", bg: "var(--wb-sunrise-100)", fg: "var(--wb-sunrise-700)" },
  "sub-task": { dot: "var(--wb-frost-500)",   bg: "var(--wb-frost-100)",   fg: "var(--wb-frost-700)"   },
  "follow-up":{ dot: "var(--wb-bloom-500)",   bg: "var(--wb-bloom-100)",   fg: "var(--wb-bloom-700)"   },
  refinement: { dot: "var(--wb-mind-500)",    bg: "var(--wb-mind-100)",    fg: "var(--wb-mind-700)"    },
  sibling:    { dot: "var(--wb-tide-500)",    bg: "var(--wb-tide-100)",    fg: "var(--wb-tide-700)"    },
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function shortUuid(uuid: string | null | undefined): string {
  return uuid ? uuid.slice(0, 8) : ""
}

function fmtRel(ts: string): string {
  const diff = (Date.now() - new Date(ts).getTime()) / 1000
  if (diff < 60) return "just now"
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  if (diff < 86400 * 30) return `${Math.floor(diff / 86400)}d ago`
  // ISO date, not toLocaleDateString(): the server printed 2026-04-12 and the
  // browser 4/12/2026, and the mismatch failed hydration on every load.
  return ts.slice(0, 10)
}

function fmtTime(ts: string): string {
  return new Date(ts).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function colorJSON(obj: unknown): string {
  return JSON.stringify(obj, null, 2)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"([^"\\]*(\\.[^"\\]*)*)":/g, '<span class="json-key">"$1"</span><span class="json-punct">:</span>')
    .replace(/: "([^"\\]*(\\.[^"\\]*)*)"/g, ': <span class="json-string">"$1"</span>')
    .replace(/: (true|false)/g, ': <span class="json-bool">$1</span>')
    .replace(/: (null)/g, ': <span class="json-null">$1</span>')
    .replace(/: (-?\d+\.?\d*)/g, ': <span class="json-num">$1</span>')
}

// ─── Sample data ──────────────────────────────────────────────────────────────

const SAMPLE_DATA: PdeStore = {
  pdes: {
    "83a2d7f9-24a5-4cf4-98d5-036c82f872e8": {
      uuid: "83a2d7f9-24a5-4cf4-98d5-036c82f872e8",
      folder: ".pde/2604121911--83a2d7f9/",
      timestamp: "2026-04-12T19:11:08.000Z",
      title: "Milestone scope — typed context-layer rollout",
      kind: "milestone",
      parent: null,
      children: ["c7f9a3b2-44d1-4e58-9f02-a8b5e6e7d234"],
      meta: {
        schema_version: 2,
        root_pde_id: "83a2d7f9-24a5-4cf4-98d5-036c82f872e8",
        parent_pde_id: null, parent_pde_dir: null, child_kind: "milestone",
        children: [{ uuid: "c7f9a3b2-44d1-4e58-9f02-a8b5e6e7d234", kind: "issue", created_at: "2026-04-12T20:02:14.000Z" }],
        provenance: { repository: "jgwill/Miadi", milestoneNumber: 42 },
        engine: "copilot", model: "gpt-5-mini",
        session_id: "cop-7c1a3e92-4b1f", session_id_source: "engine",
        created_at: "2026-04-12T19:11:08.000Z", updated_at: "2026-04-13T11:14:00.000Z",
      },
      decomposition: {
        prompt: "Roll out the typed context-layer across miaco so a downstream session can boot from any PDE folder without re-deriving enrichment.",
        primary_intent: "Establish the typed PDE context-layer as a complete, atomic handoff so any downstream session can resume from a folder rather than re-derive its context.",
        secondary_intents: [
          { id: "si-1", text: "Enforce the inquiry-routing covenant at the formatting boundary." },
          { id: "si-2", text: "Promote enrichment results into a per-facet wiki page, citation-rich." },
          { id: "si-3", text: "Emit a typed pde-context-state.json shard alongside the wiki page." },
        ],
        ambiguities: [
          { id: "amb-1", text: "Which dedup heuristic counts as 'document identity'?", resolved: false },
          { id: "amb-2", text: "Does refusing uncovenanted queries break existing CI pipelines?", resolved: false },
          { id: "amb-3", text: "Should held inquiries produce a state-shard entry?", resolved: true },
        ],
        action_stack: [
          { id: "act-1", text: "Define EnrichedInquiry envelope type with required fields.", facet: "south" },
          { id: "act-2", text: "Implement per-facet promotion (dedup → regroup → distill).", facet: "south" },
          { id: "act-3", text: "Add atomic writer that emits raw + wiki + state shard in one pass.", facet: "south" },
          { id: "act-4", text: "Validate downstream agent boot against a sample PDE folder.", facet: "west" },
        ],
        directions: {
          east:  { ceremony: "vision_inquiry",  text: "What does an oriented downstream session feel like?", count: 2 },
          south: { ceremony: "wave_counting",   text: "Build the envelope type, the promotion pipeline, the atomic writer.", count: 5 },
          west:  { ceremony: "talking_circles", text: "Validate against held inquiries; verify covenant refusals are visible.", count: 2 },
          north: { ceremony: "elder_council",   text: "Decide the dedup heuristic. Decide the migration alias. Ship.", count: 3 },
        },
      },
      clarifications: {
        resolved: ["Held inquiries DO produce state-shard entries — they are part of context."],
        proposed_rewrites: ["Reframe 'refuse uncovenanted queries' as 'hold uncovenanted queries with reason'."],
        still_open: ["Dedup heuristic — needs implementation choice.", "CI compatibility for legacy dispatchers."],
        next_step: "Run `qmd-inquiry-decompose formulate` to scope local-knowledge queries on dedup heuristics.",
      },
      qmd_queries: {
        search_queries: ["context layer artefact contract", "ceremony_hold covenant inquiry routing"],
        semantic_queries: ["What dedup strategies preserve qmd citation anchors?", "How do downstream agents boot from a typed context shard?"],
        skipped: [{ query: "Is enrichment too slow on CPU?", reason: "Performance concern, not a knowledge gap." }],
      },
      enrichment: {
        covenant_status: "enabled",
        ledger: [
          { status: "released", q: "context layer artefact contract", facet: "primary_intent" },
          { status: "released", q: "ceremony_hold covenant inquiry routing", facet: "secondary_intent#1" },
          { status: "held", q: "typed state shard schema_version pde", reason: "missing accountability field" },
          { status: "skipped", q: "Should we adopt LangGraph?", reason: "product decision" },
        ],
        clusters: [
          { facet: "primary_intent", title: "Context-Layer Contract", count: 4, claim: "A context-layer artefact must carry both the covenant envelope header and a schema_version field to be consumable by downstream agents.", citations: ["qmd://miadi/context-layer-spec", "qmd://miaco/covenant"] },
        ],
      },
      four_questions: {
        information: [{ id: "fq-i-1", q: "What is the expected file size range for a pde-context-state.json shard?", source: "action_stack#3" }],
        clarification: [{ id: "fq-c-1", q: "What does 'atomic write' mean when the wiki page and state shard are separate files?", source: "primary_intent" }],
        implication: [],
        discrepancy: [],
      },
      steers: [
        { ts: "2026-04-13T10:00:00.000Z", body: "Focus the next pass on the atomic writer — the dedup heuristic is a secondary concern.", engine: "copilot" },
      ],
    },
    "c7f9a3b2-44d1-4e58-9f02-a8b5e6e7d234": {
      uuid: "c7f9a3b2-44d1-4e58-9f02-a8b5e6e7d234",
      folder: ".pde/2604122002--c7f9a3b2/",
      timestamp: "2026-04-12T20:02:14.000Z",
      title: "Implement EnrichedInquiry envelope type and covenant gate",
      kind: "issue",
      parent: "83a2d7f9-24a5-4cf4-98d5-036c82f872e8",
      children: [],
      meta: {
        schema_version: 2,
        root_pde_id: "83a2d7f9-24a5-4cf4-98d5-036c82f872e8",
        parent_pde_id: "83a2d7f9-24a5-4cf4-98d5-036c82f872e8",
        parent_pde_dir: ".pde/2604121911--83a2d7f9/",
        child_kind: "issue", children: [],
        provenance: { issueNumber: 201 },
        engine: "copilot", model: "gpt-5-mini",
        session_id: "cop-7c1a3e92-4b1f", session_id_source: "inherited",
        created_at: "2026-04-12T20:02:14.000Z", updated_at: "2026-04-12T20:02:14.000Z",
      },
      decomposition: {
        prompt: "Implement the EnrichedInquiry envelope type with required fields and ceremony_hold gate as described in the parent milestone.",
        primary_intent: "Ship a strict TypeScript type for EnrichedInquiry that the covenant gate can narrow against, preventing malformed dispatches.",
        secondary_intents: [{ id: "si-1", text: "Add zod schema for runtime validation." }],
        ambiguities: [],
        action_stack: [
          { id: "act-1", text: "Define EnrichedInquiry interface in types/inquiry.ts.", facet: "south" },
          { id: "act-2", text: "Add zod validator with ceremony_hold discriminator.", facet: "south" },
          { id: "act-3", text: "Wire validator into dispatch router.", facet: "south" },
        ],
        directions: {
          east:  { ceremony: "vision_inquiry",  text: "A session receives an inquiry and knows immediately whether it is fully covenanted.", count: 1 },
          south: { ceremony: "wave_counting",   text: "Three implementation steps.", count: 3 },
          west:  { ceremony: "talking_circles", text: "Verify that malformed test dispatches are held, not dropped.", count: 1 },
          north: { ceremony: "elder_council",   text: "—", count: 0 },
        },
      },
      clarifications: null, qmd_queries: null, enrichment: null, four_questions: null, steers: [],
    },
    "4d2f8152-1d49-4072-9e38-b1234567890a": {
      uuid: "4d2f8152-1d49-4072-9e38-b1234567890a",
      folder: ".pde/2604121800--4d2f8152/",
      timestamp: "2026-04-12T18:00:00.000Z",
      title: "Milestone — PDE reader CLI ergonomics pass",
      kind: "milestone",
      parent: null,
      children: [],
      meta: {
        schema_version: 2, root_pde_id: "4d2f8152-1d49-4072-9e38-b1234567890a",
        parent_pde_id: null, parent_pde_dir: null, child_kind: "milestone",
        children: [],
        provenance: { repository: "jgwill/mia-code" },
        engine: "claude", model: "claude-haiku-4-5",
        session_id: "cl-99ee-1212-bb02", session_id_source: "manual",
        created_at: "2026-04-12T18:00:00.000Z", updated_at: "2026-04-12T18:00:00.000Z",
      },
      decomposition: {
        prompt: "Audit the miaco CLI for ergonomics — flag readability, error visibility, and the --pde flag inheritance pattern.",
        primary_intent: "Improve miaco CLI ergonomics across decompose, continue, steer.",
        secondary_intents: [{ id: "si-1", text: "Make --pde flag inheritance explicit in help text." }],
        ambiguities: [],
        action_stack: [{ id: "act-1", text: "Audit help text", facet: "south" }],
        directions: {
          east:  { ceremony: "vision_inquiry",  text: "Where do users currently stumble?", count: 1 },
          south: { ceremony: "wave_counting",   text: "Audit + rewrite.", count: 1 },
          west:  { ceremony: "talking_circles", text: "—", count: 0 },
          north: { ceremony: "elder_council",   text: "—", count: 0 },
        },
      },
      clarifications: null, qmd_queries: null, enrichment: null, four_questions: null, steers: [],
    },
  },
  rootIds: ["83a2d7f9-24a5-4cf4-98d5-036c82f872e8", "4d2f8152-1d49-4072-9e38-b1234567890a"],
}

// ─── Reducer ──────────────────────────────────────────────────────────────────

type Action =
  | { type: "update"; uuid: string; path: string; value?: unknown }
  | { type: "setRunning"; uuid: string; step: number }
  | { type: "completeStep"; uuid: string; step: number }
  | { type: "addPde"; pde: Pde; parentId?: string }
  | { type: "replace"; store: PdeStore }
  | { type: "setSteers"; uuid: string; steers: Steer[] }

function deepClone<T>(x: T): T {
  return structuredClone(x)
}

function reducer(state: PdeStore, action: Action): PdeStore {
  const next = deepClone(state)
  const p = next.pdes[("uuid" in action ? action.uuid : "")]
  if (action.type === "replace") return deepClone(action.store)
  if (action.type === "update" && p) {
    const path = action.path
    const val = action.value
    if (path === "title") p.title = val as string
    else if (path === "decomposition.prompt") p.decomposition.prompt = val as string
    else if (path === "decomposition.primary_intent") p.decomposition.primary_intent = val as string
    else if (path === "decomposition.secondary_intents.add")
      p.decomposition.secondary_intents.push({ id: "si-" + Date.now(), text: "New secondary intent" })
    else if (path === "decomposition.ambiguities.add")
      p.decomposition.ambiguities.push({ id: "amb-" + Date.now(), text: "New ambiguity", resolved: false })
    else if (path === "decomposition.action_stack.add")
      p.decomposition.action_stack.push({ id: "act-" + Date.now(), text: "New action", facet: "south" })
    else {
      const m = path.match(/^decomposition\.(secondary_intents|ambiguities|action_stack)\.([^.]+)\.(.+)$/)
      if (m) {
        type ArrKey = "secondary_intents" | "ambiguities" | "action_stack"
        const arr = p.decomposition[m[1] as ArrKey] as unknown as Record<string, unknown>[]
        const idx = arr.findIndex((x) => x.id === m[2])
        if (idx >= 0) {
          if (m[3] === "delete") arr.splice(idx, 1)
          else (arr[idx] as Record<string, unknown>)[m[3]] = val
        }
      }
    }
    p.meta.updated_at = new Date().toISOString()
  }
  if (action.type === "setSteers" && p) p.steers = action.steers
  if (action.type === "setRunning" && p) p._runningStep = action.step
  if (action.type === "completeStep" && p) {
    let didMutate = false
    p._runningStep = -1
    if (action.step === 1 && !p.clarifications) {
      p.clarifications = { resolved: ["(generated by run)"], proposed_rewrites: [], still_open: [], next_step: "" }
      didMutate = true
    }
    if (action.step === 2 && !p.qmd_queries) {
      p.qmd_queries = { search_queries: ["generated query 1"], semantic_queries: [], skipped: [] }
      didMutate = true
    }
    if (action.step === 3 && !p.enrichment) {
      p.enrichment = { covenant_status: "enabled", ledger: [{ status: "released", q: "sample", facet: "primary_intent" }], clusters: [{ facet: "primary_intent", title: "Generated", count: 1, claim: "Synthesized claim from enrichment run.", citations: ["qmd://example"] }] }
      didMutate = true
    }
    if (action.step === 4 && !p.four_questions) {
      p.four_questions = { information: [{ id: "fq-i-1", q: "Generated question?", source: "auto" }], clarification: [], implication: [], discrepancy: [] }
      didMutate = true
    }
    if (didMutate) p.meta.updated_at = new Date().toISOString()
  }
  if (action.type === "addPde") {
    next.pdes[action.pde.uuid] = action.pde
    if (action.parentId) {
      const parent = next.pdes[action.parentId]
      if (parent) {
        parent.children.push(action.pde.uuid)
        parent.meta.children = parent.meta.children ?? []
        parent.meta.children.push({ uuid: action.pde.uuid, kind: action.pde.kind, created_at: action.pde.timestamp })
      }
    } else {
      next.rootIds.push(action.pde.uuid)
    }
  }
  return next
}

// ─── Icon ─────────────────────────────────────────────────────────────────────

function Icon({ name, size = 16 }: { name: string; size?: number }) {
  const props: React.SVGProps<SVGSVGElement> = {
    width: size, height: size, viewBox: "0 0 24 24", fill: "none",
    stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round",
  }
  const paths: Record<string, React.ReactNode> = {
    "chevron-right": <polyline points="9 6 15 12 9 18" />,
    "chevron-down":  <polyline points="6 9 12 15 18 9" />,
    plus:            <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
    play:            <polygon points="6 4 20 12 6 20 6 4" />,
    check:           <polyline points="20 6 9 17 4 12" />,
    x:               <><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>,
    edit:            <><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></>,
    trash:           <><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /></>,
    search:          <><circle cx="11" cy="11" r="7" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></>,
    terminal:        <><polyline points="4 17 10 11 4 5" /><line x1="12" y1="19" x2="20" y2="19" /></>,
    "git-branch":    <><line x1="6" y1="3" x2="6" y2="15" /><circle cx="18" cy="6" r="3" /><circle cx="6" cy="18" r="3" /><path d="M18 9a9 9 0 0 1-9 9" /></>,
    "file-text":     <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></>,
    send:            <><line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" /></>,
    rotate:          <><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></>,
    eye:             <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>,
    "corner-down-right": <><polyline points="15 10 20 15 15 20" /><path d="M4 4v7a4 4 0 0 0 4 4h12" /></>,
    copy:            <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>,
  }
  return <svg {...props}>{paths[name] ?? null}</svg>
}

// ─── KindChip ─────────────────────────────────────────────────────────────────

function KindChip({ kind }: { kind: ChildKind }) {
  return <span className={`kind-chip kind-${kind}`}>{kind.replace("-", " ")}</span>
}

// ─── Editable ────────────────────────────────────────────────────────────────

function Editable({
  value,
  onChange,
  multiline = false,
  className = "",
  placeholder,
}: {
  value: string
  onChange?: (v: string) => void
  multiline?: boolean
  className?: string
  placeholder?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    // Only sync value from props when not actively editing, to avoid clobbering cursor position
    if (!editing && ref.current && ref.current.innerText !== (value ?? "")) {
      ref.current.innerText = value ?? ""
    }
  }, [value, editing])

  // A <span> (display:block via .editable): it sits inside <p> and <h1>, where a
  // <div> is invalid HTML and React reported it on every workbench load.
  return (
    <span
      ref={ref}
      className={`editable ${editing ? "editing" : ""} ${className}`}
      contentEditable
      suppressContentEditableWarning
      data-placeholder={placeholder ?? ""}
      onFocus={() => setEditing(true)}
      onBlur={(e) => {
        setEditing(false)
        onChange?.(e.currentTarget.innerText)
      }}
      onKeyDown={(e) => {
        if (!multiline && e.key === "Enter") {
          e.preventDefault()
          e.currentTarget.blur()
        }
      }}
    />
  )
}

// ─── Sidebar tree node ───────────────────────────────────────────────────────

function TreeNode({
  pde,
  depth,
  selectedId,
  onSelect,
  expanded,
  onToggle,
  allPdes,
}: {
  pde: Pde
  depth: number
  selectedId: string | null
  onSelect: (id: string) => void
  expanded: Record<string, boolean>
  onToggle: (id: string) => void
  allPdes: Record<string, Pde>
}) {
  const isOpen = expanded[pde.uuid] !== false
  const hasChildren = pde.children && pde.children.length > 0
  const k = KIND_COLORS[pde.kind] ?? KIND_COLORS.issue
  return (
    <>
      <div
        className={`tree-node ${selectedId === pde.uuid ? "selected" : ""}`}
        style={{ paddingLeft: 8 + depth * 14 }}
        role="button"
        tabIndex={0}
        onClick={() => onSelect(pde.uuid)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            onSelect(pde.uuid)
          }
        }}
      >
        <span
          className={`caret ${hasChildren ? "" : "empty"}`}
          onClick={(e) => {
            e.stopPropagation()
            if (hasChildren) onToggle(pde.uuid)
          }}
        >
          {hasChildren ? <Icon name={isOpen ? "chevron-down" : "chevron-right"} size={12} /> : "·"}
        </span>
        <span className="facet-dot" style={{ background: k.dot }} />
        <span className="label-text">{pde.title}</span>
        <span className="uuid-mini">{shortUuid(pde.uuid)}</span>
      </div>
      {isOpen &&
        hasChildren &&
        pde.children.map((cid) =>
          allPdes[cid] ? (
            <TreeNode
              key={cid}
              pde={allPdes[cid]}
              depth={depth + 1}
              selectedId={selectedId}
              onSelect={onSelect}
              expanded={expanded}
              onToggle={onToggle}
              allPdes={allPdes}
            />
          ) : null
        )}
    </>
  )
}

// ─── Sidebar ─────────────────────────────────────────────────────────────────

function Sidebar({
  data,
  selectedId,
  onSelect,
  onCreate,
  kindFilter,
  setKindFilter,
  search,
  setSearch,
  loadState,
  loadMessage,
  onRefresh,
  workspaces,
  workspace,
  onWorkspaceChange,
}: {
  data: PdeStore
  selectedId: string | null
  onSelect: (id: string) => void
  onCreate: () => void
  kindFilter: Record<string, boolean>
  setKindFilter: (f: Record<string, boolean>) => void
  search: string
  setSearch: (s: string) => void
  loadState: LoadState
  loadMessage: string
  onRefresh: () => void
  workspaces: PdeWorkspaceRef[]
  workspace: string
  onWorkspaceChange: (id: string) => void
}) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const toggle = (id: string) =>
    setExpanded((e) => ({ ...e, [id]: e[id] === false ? true : false }))
  const allKinds: ChildKind[] = ["milestone", "issue", "sub-task", "follow-up", "refinement", "sibling"]
  const loading = loadState === "loading"
  const totalCount = workspaces.reduce((sum, w) => sum + w.count, 0)
  // An id the roster does not know about (stale localStorage) shows as "all".
  const selectedWorkspace = workspaces.some((w) => w.id === workspace) ? workspace : ALL_WORKSPACES

  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <span className="title">PDE Tree</span>
        <button
          className="icon-btn"
          type="button"
          title={loading ? "Loading decompositions…" : "Reload decompositions from /api/pde"}
          disabled={loading}
          onClick={onRefresh}
        >
          <Icon name="rotate" size={14} />
        </button>
      </div>
      <div className="sidebar-workspace">
        <label className="label-mini" htmlFor="wb-workspace-select">workspace</label>
        <select
          id="wb-workspace-select"
          value={selectedWorkspace}
          disabled={loading || workspaces.length === 0}
          title="Scope the tree to one workspace"
          onChange={(e) => onWorkspaceChange(e.target.value)}
        >
          <option value={ALL_WORKSPACES}>
            {workspaces.length === 0 ? "All workspaces" : `All workspaces (${totalCount})`}
          </option>
          {workspaces.map((w) => (
            <option key={w.id} value={w.id} title={w.path || w.id}>
              {w.label} ({w.count})
            </option>
          ))}
        </select>
      </div>
      <div className={`sidebar-load-state ${loadState}`} role="status" title={loadMessage}>
        {loadMessage}
      </div>
      <button className="new-pde-btn" onClick={onCreate}>
        <Icon name="plus" size={14} /> New PDE — decompose a prompt
      </button>
      <div className="sidebar-search">
        <input
          placeholder="search by uuid, title, prompt…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <div className="sidebar-filter">
        <span className="label-mini">kind</span>
        {allKinds.map((k) => (
          <button
            key={k}
            className={`filter-chip ${kindFilter[k] ? "active" : ""}`}
            onClick={() => setKindFilter({ ...kindFilter, [k]: !kindFilter[k] })}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="tree">
        <div className="tree-section-title">Roots</div>
        {data.rootIds.map((rid) => {
          const pde = data.pdes[rid]
          if (!pde) return null
          const anyActive = Object.values(kindFilter).some(Boolean)
          if (anyActive && !kindFilter[pde.kind]) return null
          if (search) {
            const s = search.toLowerCase()
            if (
              !pde.title.toLowerCase().includes(s) &&
              !pde.uuid.includes(s) &&
              !(pde.decomposition?.prompt ?? "").toLowerCase().includes(s)
            )
              return null
          }
          return (
            <TreeNode
              key={rid}
              pde={pde}
              depth={0}
              selectedId={selectedId}
              onSelect={onSelect}
              expanded={expanded}
              onToggle={toggle}
              allPdes={data.pdes}
            />
          )
        })}
      </div>
    </div>
  )
}

// ─── Breadcrumb ──────────────────────────────────────────────────────────────

function Breadcrumb({
  pde,
  allPdes,
  onSelect,
}: {
  pde: Pde | null
  allPdes: Record<string, Pde>
  onSelect: (id: string | null) => void
}) {
  if (!pde) return null
  const chain: Pde[] = []
  let cur: Pde | null = pde
  while (cur) {
    chain.unshift(cur)
    cur = cur.parent ? allPdes[cur.parent] ?? null : null
  }
  return (
    <div className="breadcrumb">
      <span
        className="crumb"
        role="button"
        tabIndex={0}
        onClick={() => onSelect(null)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(null) }
        }}
      >
        .pde/
      </span>
      {chain.map((p, i) => (
        <Fragment key={p.uuid}>
          <span className="sep">/</span>
          <span
            className={`crumb ${i === chain.length - 1 ? "current" : ""}`}
            role="button"
            tabIndex={0}
            onClick={() => onSelect(p.uuid)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(p.uuid) }
            }}
          >
            <KindChip kind={p.kind} />
            <span style={{ maxWidth: 280, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {p.title}
            </span>
            <span className="uuid">{shortUuid(p.uuid)}</span>
          </span>
        </Fragment>
      ))}
    </div>
  )
}

// ─── Four Directions card ────────────────────────────────────────────────────

function FourDirections({ directions }: { directions: Decomposition["directions"] }) {
  const dirs = [
    { key: "east" as const,  label: "East",  emoji: "🌅", glyph: "E", cls: "dir-east"  },
    { key: "south" as const, label: "South", emoji: "🔥", glyph: "S", cls: "dir-south" },
    { key: "west" as const,  label: "West",  emoji: "🌊", glyph: "W", cls: "dir-west"  },
    { key: "north" as const, label: "North", emoji: "❄️", glyph: "N", cls: "dir-north" },
  ]
  return (
    <div className="directions">
      {dirs.map((d) => {
        const v = directions?.[d.key] ?? { ceremony: "—", text: "—", count: 0 }
        return (
          <div key={d.key} className={`direction ${d.cls}`}>
            <div className="direction-head">
              <span className="direction-glyph">{d.glyph}</span>
              <div>
                <div className="direction-title">
                  {d.emoji} {d.label}
                </div>
                <div className="direction-ceremony">{v.ceremony}</div>
              </div>
            </div>
            <div className="body">{v.text}</div>
            <span className="count">{v.count}</span>
          </div>
        )
      })}
    </div>
  )
}

// ─── ItemRow ─────────────────────────────────────────────────────────────────

function ItemRow({
  kind,
  marker,
  text,
  onChange,
  onDelete,
  onResolve,
  resolved,
  meta,
}: {
  kind: string
  marker: number | string
  text: string
  onChange?: (v: string) => void
  onDelete?: () => void
  onResolve?: () => void
  resolved?: boolean
  meta?: React.ReactNode
}) {
  return (
    <li className={`item ${kind} ${resolved ? "resolved" : ""}`}>
      <span className="marker">{marker}</span>
      <div className="body">
        <Editable className="text" value={text} onChange={onChange} multiline />
        {meta && <div className="meta-row">{meta}</div>}
      </div>
      <div className="actions">
        {onResolve && (
          <button className="btn tiny subtle" onClick={onResolve}>
            {resolved ? "reopen" : "resolve"}
          </button>
        )}
        {onDelete && (
          <button className="btn tiny subtle" onClick={onDelete}>
            <Icon name="trash" size={12} />
          </button>
        )}
      </div>
    </li>
  )
}

// ─── Decomposition view ───────────────────────────────────────────────────────

function DecompositionView({
  pde,
  onUpdate,
}: {
  pde: Pde
  onUpdate: (uuid: string, path: string, value?: unknown) => void
}) {
  const d = pde.decomposition
  const update = (path: string, value?: unknown) => onUpdate(pde.uuid, path, value)

  return (
    <div className="content">
      <div className="editorial">
        <div className="doc-header">
          <div className="doc-eyebrow">
            <KindChip kind={pde.kind} />
            <span className="dot-sep" />
            <span className="path">{pde.folder}</span>
            <span className="dot-sep" />
            <span>{fmtRel(pde.timestamp)}</span>
          </div>
          <h1 className="doc-title">
            <Editable value={pde.title} onChange={(v) => update("title", v)} />
          </h1>
          <p className="doc-subtitle">
            <Editable
              value={d.prompt}
              onChange={(v) => update("decomposition.prompt", v)}
              multiline
              placeholder="Original prompt…"
            />
          </p>
        </div>

        <div className="section">
          <div className="section-head">
            <h2 className="section-title">
              <span className="facet-emoji">🌅</span>Primary intent
            </h2>
          </div>
          <Editable
            value={d.primary_intent}
            onChange={(v) => update("decomposition.primary_intent", v)}
            multiline
          />
        </div>

        <div className="section">
          <div className="section-head">
            <h2 className="section-title">
              <span className="facet-emoji">🌊</span>Secondary intents
            </h2>
            <div className="section-actions">
              <button className="btn tiny" onClick={() => update("decomposition.secondary_intents.add")}>
                <Icon name="plus" size={11} /> add
              </button>
            </div>
          </div>
          <ul className="item-list">
            {d.secondary_intents.map((si, i) => (
              <ItemRow
                key={si.id}
                kind="intent"
                marker={i + 1}
                text={si.text}
                onChange={(v) => update(`decomposition.secondary_intents.${si.id}.text`, v)}
                onDelete={() => update(`decomposition.secondary_intents.${si.id}.delete`)}
              />
            ))}
          </ul>
        </div>

        <div className="section">
          <div className="section-head">
            <h2 className="section-title">
              <span className="facet-emoji">🌅</span>Ambiguities
            </h2>
            <div className="section-actions">
              <button className="btn tiny" onClick={() => update("decomposition.ambiguities.add")}>
                <Icon name="plus" size={11} /> add
              </button>
            </div>
          </div>
          <ul className="item-list">
            {d.ambiguities.map((a) => (
              <ItemRow
                key={a.id}
                kind="ambiguity"
                marker="?"
                text={a.text}
                resolved={a.resolved}
                onChange={(v) => update(`decomposition.ambiguities.${a.id}.text`, v)}
                onResolve={() => update(`decomposition.ambiguities.${a.id}.resolved`, !a.resolved)}
                onDelete={() => update(`decomposition.ambiguities.${a.id}.delete`)}
              />
            ))}
            {d.ambiguities.length === 0 && (
              <div className="placeholder-block">No ambiguities flagged.</div>
            )}
          </ul>
        </div>

        <div className="section">
          <div className="section-head">
            <h2 className="section-title">
              <span className="facet-emoji">🔥</span>Action stack
            </h2>
            <div className="section-actions">
              <button className="btn tiny" onClick={() => update("decomposition.action_stack.add")}>
                <Icon name="plus" size={11} /> add
              </button>
            </div>
          </div>
          <ul className="item-list">
            {d.action_stack.map((a, i) => (
              <ItemRow
                key={a.id}
                kind="action"
                marker={i + 1}
                text={a.text}
                onChange={(v) => update(`decomposition.action_stack.${a.id}.text`, v)}
                onDelete={() => update(`decomposition.action_stack.${a.id}.delete`)}
                meta={<span className="tag" style={{ textTransform: "uppercase" }}>{a.facet}</span>}
              />
            ))}
          </ul>
        </div>

        <div className="section">
          <div className="section-head">
            <h2 className="section-title">
              <span className="facet-emoji">🧠</span>Four Directions
            </h2>
          </div>
          <FourDirections directions={d.directions} />
        </div>
      </div>
    </div>
  )
}

// ─── Meta view ────────────────────────────────────────────────────────────────

function MetaView({ pde }: { pde: Pde }) {
  const m = pde.meta
  const rows: [string, React.ReactNode][] = [
    ["UUID", <span className="mono">{pde.uuid}</span>],
    ["Folder", <span className="mono">{pde.folder}</span>],
    ["Kind", <KindChip kind={pde.kind} />],
    ["Root PDE", <span className="mono">{shortUuid(m.root_pde_id)}</span>],
    ["Parent PDE", m.parent_pde_id ? <span className="mono">{shortUuid(m.parent_pde_id)}</span> : <span style={{ color: "var(--wb-fg-4)" }}>— (root)</span>],
    ["Children", <span>{m.children.length} <span className="pill">{m.children.map((c) => c.kind).join(", ") || "—"}</span></span>],
    ["Engine", <span>{m.engine}<span className="pill engine">{m.model}</span></span>],
    ["Session ID", <span>{m.session_id || "—"}<span className={`pill ${m.session_id_source}`}>{m.session_id_source}</span></span>],
    ["Created", <span suppressHydrationWarning>{fmtTime(m.created_at)}</span>],
    ["Updated", <span suppressHydrationWarning>{fmtTime(m.updated_at)}</span>],
    ["Provenance", <span>{Object.keys(m.provenance ?? {}).length === 0 ? "—" : JSON.stringify(m.provenance)}</span>],
  ]
  return (
    <div className="content">
      <div className="editorial">
        <div className="doc-header">
          <div className="doc-eyebrow">
            <span>meta.json</span>
            <span className="dot-sep" />
            <span>schema v{m.schema_version}</span>
          </div>
          <h1 className="doc-title" style={{ fontSize: 28 }}>Session &amp; lineage</h1>
        </div>
        <div className="meta-grid">
          {rows.map(([k, v]) => (
            <div key={k} className="meta-row">
              <div className="k">{k}</div>
              <div className="v">{v}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─── Inquiry view ─────────────────────────────────────────────────────────────

function InquiryView({ pde, onRunStep, onOpenRunner }: { pde: Pde; onRunStep: (uuid: string, step: number | "all") => void; onOpenRunner: () => void }) {
  const steps = [
    { num: 1, cmd: "qmd-inquiry-decompose clarify",   title: "Clarify",          artifact: "pde-clarifications.md",       exists: !!pde.clarifications },
    { num: 2, cmd: "qmd-inquiry-decompose formulate",  title: "Formulate queries", artifact: "pde-qmd-queries.json",        exists: !!pde.qmd_queries },
    { num: 3, cmd: "qmd-inquiry-decompose enrich",     title: "Enrich",           artifact: "pde-inquiry-enrichment.md",   exists: !!pde.enrichment },
    { num: 4, cmd: "qmd-inquiry-decompose pde-to-st",  title: "Four Questions",   artifact: "pde-four-questions.md",       exists: !!pde.four_questions },
  ]
  const runningIdx = pde._runningStep ?? -1

  return (
    <div className="content">
      <div className="editorial">
        <div className="doc-header">
          <div className="doc-eyebrow"><span>inquiry chain</span><span className="dot-sep" /><span className="path">{pde.folder}</span></div>
          <h1 className="doc-title" style={{ fontSize: 28 }}>Ground the PDE in local knowledge</h1>
          <p className="doc-subtitle">Clarify obvious ambiguity, formulate focused QMD queries, enrich with retrieved context, then hand off to structural thinking.</p>
        </div>

        <div className="pipe-controls">
          <button className="btn primary" onClick={() => onRunStep(pde.uuid, "all")}>
            <Icon name="play" size={12} /> Run full chain
          </button>
          <button className="btn" type="button" onClick={onOpenRunner}><Icon name="terminal" size={12} /> View commands</button>
          <span style={{ flex: 1 }} />
          <span style={{ fontSize: 12, color: "var(--wb-fg-3)" }}>
            covenant: <span style={{ color: "var(--wb-mind-700)", fontWeight: 600 }}>enabled</span>
          </span>
        </div>

        <div className="pipeline">
          {steps.map((s, i) => {
            const cls = i === runningIdx ? "running" : s.exists ? "done" : "pending"
            return (
              <div key={i} className={`pipe-step ${cls}`}>
                <div className="pipe-head">
                  <span className="pipe-num">{s.exists ? "✓" : s.num}</span>
                  <span className="pipe-title">{s.title}</span>
                </div>
                <div className="pipe-cmd">{s.cmd}</div>
                <div className={`pipe-artifact ${s.exists ? "exists" : ""}`}>
                  <Icon name="file-text" size={11} /> {s.artifact}
                </div>
                <div style={{ marginTop: 8 }}>
                  <button className="btn tiny" onClick={() => onRunStep(pde.uuid, s.num)}>
                    <Icon name="play" size={10} /> {s.exists ? "re-run" : "run"}
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        {pde.clarifications && (
          <div className="section">
            <div className="section-head"><h2 className="section-title">Clarifications</h2></div>
            <div style={{ fontFamily: "var(--wb-font-serif)" }}>
              <h4 style={{ marginTop: 0 }}>Resolved</h4>
              <ul>{pde.clarifications.resolved.map((r, i) => <li key={i}>{r}</li>)}</ul>
              {(pde.clarifications.proposed_rewrites?.length ?? 0) > 0 && (
                <><h4>Proposed rewrites</h4><ul>{pde.clarifications.proposed_rewrites!.map((r, i) => <li key={i}>{r}</li>)}</ul></>
              )}
              <h4>Still open</h4>
              <ul>{pde.clarifications.still_open.map((r, i) => <li key={i}>{r}</li>)}</ul>
              {pde.clarifications.next_step && <p><strong>Next step.</strong> {pde.clarifications.next_step}</p>}
            </div>
          </div>
        )}

        {pde.qmd_queries && (
          <div className="section">
            <div className="section-head"><h2 className="section-title">QMD queries</h2></div>
            <div style={{ padding: 0 }}>
              <p style={{ marginTop: 0, fontSize: 11, color: "var(--wb-fg-3)", textTransform: "uppercase", letterSpacing: "0.08em" }}>SEARCH (fast / BM25)</p>
              <ul className="item-list">
                {pde.qmd_queries.search_queries.map((q, i) => (
                  <li key={i} className="item"><span className="marker mono">S</span><div className="body"><div className="text" style={{ fontFamily: "var(--wb-font-mono)", fontSize: 13 }}>{q}</div></div></li>
                ))}
              </ul>
              <p style={{ fontSize: 11, color: "var(--wb-fg-3)", textTransform: "uppercase", letterSpacing: "0.08em" }}>SEMANTIC</p>
              <ul className="item-list">
                {pde.qmd_queries.semantic_queries.map((q, i) => (
                  <li key={i} className="item"><span className="marker mono">Q</span><div className="body"><div className="text" style={{ fontFamily: "var(--wb-font-serif)", fontSize: 14 }}>{q}</div></div></li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {pde.enrichment && (
          <>
            <div className="covenant">
              <div className="covenant-head">
                <span className="icon">🧠</span>
                <h4>Inquiry-Routing Covenant</h4>
                <span className="status">status: {pde.enrichment.covenant_status}</span>
              </div>
              <div className="ledger">
                {pde.enrichment.ledger.map((l, i) => (
                  <div key={i} className="ledger-row">
                    <span className={`status ${l.status}`}>{l.status}</span>
                    <span className="q">{l.q}</span>
                    <span className="reason">{l.facet ? <code>{l.facet}</code> : l.reason}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="section">
              <div className="section-head"><h2 className="section-title">Enrichment — per-facet wiki</h2></div>
              {pde.enrichment.clusters.map((c, i) => (
                <div key={i} className="enrichment-cluster">
                  <div className="cluster-head">
                    <span className="cluster-facet">{c.facet}</span>
                    <span className="cluster-title">{c.title}</span>
                    <span className="cluster-count">{c.count} hits</span>
                  </div>
                  <div className="cluster-body">
                    <div className="claim">{c.claim}</div>
                    <div className="citations">
                      {c.citations.map((cit, j) => <span key={j} className="citation-pill">{cit}</span>)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {!pde.clarifications && !pde.enrichment && (
          <div className="placeholder-block">
            No inquiry artifacts yet. Run <code>miaco clarify run --pde {shortUuid(pde.uuid)}</code> to begin.
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Four Questions view ──────────────────────────────────────────────────────

function FourQuestionsView({ pde }: { pde: Pde }) {
  const fq = pde.four_questions
  if (!fq)
    return (
      <div className="content"><div className="editorial">
        <div className="placeholder-block">
          Four Questions not yet generated. Run <code>miaco pde-to-st run --pde {shortUuid(pde.uuid)}</code> after enrichment.
        </div>
      </div></div>
    )
  const cards = [
    { key: "information" as const,  cls: "fq-info",        glyph: "I", title: "Information", trigger: "vague pictures",     items: fq.information  },
    { key: "clarification" as const,cls: "fq-clarify",     glyph: "C", title: "Clarification", trigger: "undefined terms",  items: fq.clarification },
    { key: "implication" as const,  cls: "fq-implication", glyph: "M", title: "Implication", trigger: "hedging language",   items: fq.implication  },
    { key: "discrepancy" as const,  cls: "fq-discrepancy", glyph: "D", title: "Discrepancy", trigger: "contradictions",     items: fq.discrepancy  },
  ]
  return (
    <div className="content">
      <div className="editorial">
        <div className="doc-header">
          <div className="doc-eyebrow"><span>structural thinking handoff</span><span className="dot-sep" /><span>pde-four-questions.md</span></div>
          <h1 className="doc-title" style={{ fontSize: 28 }}>Four Questions — picture what is said</h1>
          <p className="doc-subtitle">Trigger-driven; each question cites the PDE source that motivated it.</p>
        </div>
        <div className="fq-grid">
          {cards.map((c) => (
            <div key={c.key} className={`fq-card ${c.cls}`}>
              <div className="fq-head">
                <span className="fq-glyph">{c.glyph}</span>
                <div><h3>{c.title}</h3><div className="trigger">trigger: {c.trigger}</div></div>
                <span className="fq-count">{c.items.length}</span>
              </div>
              <div className="fq-list">
                {c.items.length === 0 && <div style={{ fontStyle: "italic", fontSize: 13, color: "var(--wb-fg-3)" }}>No trigger present — none generated.</div>}
                {c.items.map((it) => (
                  <div key={it.id} className="fq-item">
                    <div className="question">{it.q}</div>
                    <div className="source"><span className="from">FROM</span>{it.source}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ─── Steers view ──────────────────────────────────────────────────────────────

/** `miaco steer` runs from the folder holding `.pde/`, not from the PDE folder. */
function workdirOf(folder: string): string {
  const i = folder.indexOf("/.pde/")
  if (i > 0) return folder.slice(0, i)
  if (folder.startsWith(".pde/")) return "."
  return folder
}

/** POSIX single-quoting: the prompt is arbitrary prose and must survive a shell. */
function shellQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`
}

/** The equivalent terminal command — shown when the server could not run it. */
function steerCommand(pde: Pde, draft: string, persist: boolean): string {
  const workdir = workdirOf(pde.folder)
  const parts = ["miaco steer", `--pde ${pde.uuid}`]
  if (workdir && workdir !== ".") parts.push(`--workdir ${shellQuote(workdir)}`)
  parts.push(`--prompt ${shellQuote(draft.trim())}`)
  if (!persist) parts.push("--no-persist")
  return parts.join(" ")
}

interface SteerJobView {
  id: string
  status: "running" | "done" | "failed"
  prompt: string
  engine: string | null
  model: string | null
  error: string | null
  progress: string
  artifact: string | null
  response?: string | null
}

const STEER_POLL_MS = 2500

/**
 * The Steers tab: the `steers/*.md` timeline, and a composer that actually runs
 * `miaco steer` on the server (POST /api/pde/<uuid>/steer, then poll the job).
 *
 * The POST is writer-gated — the workbench's browser token is reader-tier, so a
 * run works from this host or with a writer token stored in the browser, and
 * anywhere else the failure says so and hands over the terminal command.
 */
function SteersView({
  pde,
  onSteersLoaded,
}: {
  pde: Pde
  onSteersLoaded: (uuid: string, steers: Steer[]) => void
}) {
  const [draft, setDraft] = useState("")
  const [persist, setPersist] = useState(true)
  const [job, setJob] = useState<SteerJobView | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const pollRef = useRef<number | null>(null)
  const liveRef = useRef<HTMLDivElement | null>(null)

  const steers = pde.steers ?? []
  const busy = job?.status === "running"
  // Only a PDE the API resolved on disk carries an absolute folder, and only
  // such a PDE can be steered — the sample store's relative folders cannot.
  const runnable = pde.folder.startsWith("/")
  const ready = draft.trim().length > 0 && !busy && runnable

  const stopPolling = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current)
      pollRef.current = null
    }
  }
  // A pending poll must not outlive the tab or a switch to another PDE.
  useEffect(() => stopPolling, [pde.uuid])

  const poll = useCallback(
    async (jobId: string) => {
      const res = await authenticatedFetch(`/api/pde/${pde.uuid}/steer?job=${jobId}`)
      if (!res.ok) {
        stopPolling()
        setFailure(`polling the steer returned ${res.status}`)
        setJob((j) => (j ? { ...j, status: "failed" } : j))
        return
      }
      const body = await res.json()
      const next = body.job as SteerJobView | null
      const landed = Array.isArray(body.steers) ? steersFromApi(body.steers) : null
      if (landed) onSteersLoaded(pde.uuid, landed)
      if (next && next.status !== "running") {
        stopPolling()
        if (next.status !== "done") {
          setJob(next)
          setFailure(next.error ?? "the steer failed")
          return
        }
        setDraft("")
        // The artifact is now in the timeline below, so the live entry would be
        // the same steer twice. It stays only when nothing was persisted —
        // then it is the one place the answer exists.
        const persisted = next.artifact && landed?.some((x) => x.file === next.artifact)
        setJob(persisted ? null : next)
        return
      }
      if (next) setJob(next)
    },
    [pde.uuid, onSteersLoaded]
  )

  // The timeline is newest-first, so a steer sent from the composer at the
  // bottom appears at the top, off screen. Bring it to the eye that sent it.
  useEffect(() => {
    if (job) liveRef.current?.scrollIntoView({ block: "center", behavior: "smooth" })
  }, [job?.status])

  // A steer outlives the page: it runs on the server. On mount, adopt whatever
  // is still in flight for this PDE so a reload (or a second tab) rejoins it
  // instead of showing a timeline that is quietly one artifact behind.
  useEffect(() => {
    if (!runnable) return
    let live = true
    void (async () => {
      try {
        const res = await authenticatedFetch(`/api/pde/${pde.uuid}/steer`)
        if (!res.ok || !live) return
        const body = await res.json()
        if (Array.isArray(body.steers)) onSteersLoaded(pde.uuid, steersFromApi(body.steers))
        const open = body.job as SteerJobView | null
        if (open && open.status === "running") {
          setJob(open)
          stopPolling()
          pollRef.current = window.setInterval(() => void poll(open.id), STEER_POLL_MS)
        }
      } catch {
        // an unreachable runner is reported when a steer is actually sent
      }
    })()
    return () => { live = false }
  }, [pde.uuid, runnable, poll, onSteersLoaded])

  const send = useCallback(async () => {
    const prompt = draft.trim()
    if (!prompt || busy) return
    setFailure(null)
    setJob({ id: "", status: "running", prompt, engine: pde.meta.engine || null, model: pde.meta.model || null, error: null, progress: "", artifact: null, response: null })
    try {
      const res = await authenticatedFetch(`/api/pde/${pde.uuid}/steer`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt, persist }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setJob((j) => (j ? { ...j, status: "failed" } : j))
        setFailure(
          res.status === 401
            ? "Steering needs a writer token. Open the workbench on the host, or store MIADI_API_TOKEN_WRITER in this browser."
            : body.message || `POST returned ${res.status}`
        )
        return
      }
      const started = body.job as SteerJobView
      setJob(started)
      stopPolling()
      pollRef.current = window.setInterval(() => void poll(started.id), STEER_POLL_MS)
    } catch (err) {
      setJob((j) => (j ? { ...j, status: "failed" } : j))
      setFailure(err instanceof Error ? err.message : String(err))
    }
  }, [draft, busy, persist, pde.uuid, pde.meta.engine, pde.meta.model, poll])

  return (
    <div className="content"><div className="editorial">
      <div className="doc-header">
        <div className="doc-eyebrow"><span>steers timeline</span><span className="dot-sep" /><span>steers/</span></div>
        <h1 className="doc-title" style={{ fontSize: 28 }}>Nudge the session</h1>
        <p className="doc-subtitle">
          Non-interactive prompts into this PDE&apos;s engine session. Send one here and the server
          runs <code>miaco steer</code> against the folder; the answer is persisted as a markdown
          artifact under <code>steers/</code> and appears below when it lands.
        </p>
      </div>

      <div className="timeline">
        {job ? (
          <div ref={liveRef} className={`steer steer-live steer-${job.status}`}>
            <div className="steer-head">
              <span className="steer-time">
                {job.status === "running" ? "running…" : job.status === "done" ? "just now" : "failed"}
              </span>
              <span className="steer-meta">
                via {job.engine || pde.meta.engine || "—"}
                {job.model || pde.meta.model ? ` (${job.model || pde.meta.model})` : ""}
                {" · session "}
                {pde.meta.session_id?.slice(0, 12) ?? "—"}
              </span>
              {job.status !== "running" ? (
                <button className="btn tiny subtle" onClick={() => { setJob(null); setFailure(null) }}>dismiss</button>
              ) : null}
            </div>
            <div className="steer-prompt">{job.prompt}</div>
            {job.progress ? <pre className="steer-progress">{job.progress}</pre> : null}
            {job.response ? <div className="steer-body">{job.response}</div> : null}
            {job.status === "done" && !job.artifact ? (
              <div className="steer-note">Not persisted — this answer is not on disk.</div>
            ) : null}
            {failure ? (
              <div className="steer-error">
                <div>{failure}</div>
                <div className="steer-cmd-label">run it in a terminal instead</div>
                <pre className="steer-cmd">{steerCommand(pde, job.prompt, persist)}</pre>
              </div>
            ) : null}
          </div>
        ) : null}

        {steers.length > 0 ? (
          steers.map((s, i) => (
            <div key={s.file || `${s.ts}-${i}`} className="steer">
              <div className="steer-head">
                <span className="steer-time" suppressHydrationWarning>{fmtTime(s.ts)}</span>
                <span className="steer-meta">
                  via {s.engine || "—"}{s.model ? ` (${s.model})` : ""}
                  {" · session "}
                  {(s.sessionId ?? pde.meta.session_id)?.slice(0, 12) ?? "—"}
                </span>
                {s.file ? <span className="steer-file">steers/{s.file}</span> : null}
              </div>
              {s.prompt ? <div className="steer-prompt">{s.prompt}</div> : null}
              {s.response ? (
                <div className="steer-body">{s.response}</div>
              ) : !s.prompt && s.body ? (
                <div className="steer-body">{s.body}</div>
              ) : null}
              {s.truncated ? (
                <div className="steer-note">Cut at 64 KB — the artifact on disk holds the rest.</div>
              ) : null}
            </div>
          ))
        ) : job ? null : (
          <div className="placeholder-block">No steers yet. Send the first nudge below.</div>
        )}
      </div>

      <div className="steer-input-row">
        <textarea
          className="steer-input"
          placeholder="Steering prompt — focus the next pass…"
          value={draft}
          disabled={busy}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void send() }}
        />
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <button className="btn primary" disabled={!ready} onClick={() => void send()}>
            <Icon name="send" size={12} /> {busy ? "Steering…" : "Send steer"}
          </button>
          <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--wb-fg-3)" }}>
            <input type="checkbox" checked={persist} disabled={busy} onChange={(e) => setPersist(e.target.checked)} /> persist artifact
          </label>
          <span className="steer-hint">{runnable ? "⌘/Ctrl + Enter" : "sample data"}</span>
        </div>
      </div>
    </div></div>
  )
}

// ─── Lineage graph ────────────────────────────────────────────────────────────

function LineageGraph({
  pde,
  allPdes,
  onSelect,
}: {
  pde: Pde
  allPdes: Record<string, Pde>
  onSelect: (id: string) => void
}) {
  let root: Pde = pde
  while (root.parent && allPdes[root.parent]) root = allPdes[root.parent]

  const levels: Pde[][] = [[root]]
  let cur: Pde[] = [root]
  while (cur.length > 0) {
    const next: Pde[] = []
    cur.forEach((n) => (n.children ?? []).forEach((cid) => allPdes[cid] && next.push(allPdes[cid])))
    if (next.length === 0) break
    levels.push(next)
    cur = next
  }

  const colW = 280, rowH = 130, padX = 50, padY = 40
  const positions: Record<string, { x: number; y: number }> = {}
  levels.forEach((row, lvl) => {
    row.forEach((n, i) => { positions[n.uuid] = { x: padX + lvl * colW, y: padY + i * rowH } })
  })

  const edges: { from: { x: number; y: number }; to: { x: number; y: number }; inheritedSession: boolean }[] = []
  levels.forEach((row) =>
    row.forEach((n) =>
      (n.children ?? []).forEach((cid) => {
        if (positions[cid]) edges.push({ from: positions[n.uuid], to: positions[cid], inheritedSession: allPdes[cid]?.meta.session_id_source === "inherited" })
      })
    )
  )

  const W = padX + levels.length * colW + 100
  const H = padY + Math.max(...levels.map((l) => l.length)) * rowH + 80

  return (
    <div className="graph-view">
      <div className="graph-canvas" style={{ minWidth: W, minHeight: H }}>
        <svg className="graph-edges" width={W} height={H}>
          {edges.map((e, i) => {
            const x1 = e.from.x + 240, y1 = e.from.y + 40
            const x2 = e.to.x, y2 = e.to.y + 40
            const mx = (x1 + x2) / 2
            return <path key={i} className={e.inheritedSession ? "session-inherit" : ""} d={`M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`} />
          })}
        </svg>
        {Object.entries(positions).map(([uuid, p]) => {
          const n = allPdes[uuid]
          if (!n) return null
          const k = KIND_COLORS[n.kind] ?? KIND_COLORS.issue
          return (
            <div key={uuid} className={`graph-node ${n.uuid === pde.uuid ? "selected" : ""}`}
              style={{ left: p.x, top: p.y }} onClick={() => onSelect(n.uuid)}>
              <div className="graph-node-head">
                <span className="facet-dot" style={{ background: k.dot, width: 8, height: 8, borderRadius: 2 }} />
                <KindChip kind={n.kind} />
              </div>
              <div className="title">{n.title}</div>
              <div className="meta">{shortUuid(n.uuid)} · {n.meta.engine} · {n.meta.session_id_source}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ─── Create-PDE wizard ────────────────────────────────────────────────────────

function CreatePdeView({
  allPdes,
  mode,
  onCreate,
  prefilledParent,
}: {
  allPdes: Record<string, Pde>
  mode: "simple" | "expert"
  onCreate: (opts: { prompt: string; engine: string; model: string; kind: ChildKind; parent: string; sessionId: string; uuid: string; meta: string; workdir: string }) => void
  prefilledParent: string | null
}) {
  const [prompt, setPrompt] = useState("")
  const [engine, setEngine] = useState("copilot")
  const [model, setModel] = useState("gpt-5-mini")
  const [kind, setKind] = useState<ChildKind>("milestone")
  const [parent, setParent] = useState(prefilledParent ?? "")
  const [sessionId, setSessionId] = useState("")
  const [uuidOverride, setUuidOverride] = useState("")
  const [meta, setMeta] = useState("")
  const [workdir, setWorkdir] = useState("")

  const engines = [
    { id: "copilot", name: "copilot", desc: "GitHub Copilot — captures session id", captures: true },
    { id: "claude",  name: "claude",  desc: "Anthropic Claude — captures session id", captures: true },
    { id: "codex",   name: "codex",   desc: "OpenAI codex — captures session id", captures: true },
    { id: "gemini",  name: "gemini",  desc: "Google Gemini — --resume only", captures: false },
  ]
  const kinds: { id: ChildKind; desc: string }[] = [
    { id: "milestone",  desc: "Top-level umbrella" },
    { id: "issue",      desc: "Aligned to a milestone" },
    { id: "sub-task",   desc: "Aligned to an issue" },
    { id: "follow-up",  desc: "Spin-off discovered during work" },
    { id: "refinement", desc: "New version of an artifact" },
    { id: "sibling",    desc: "Peer relationship, no hierarchy" },
  ]
  const requiresParent = kind !== "milestone"
  const promptKB = (new Blob([prompt]).size / 1024).toFixed(1)
  const overCeiling = parseFloat(promptKB) > 16

  return (
    <div className="content"><div className="create-stage">
      <div className="doc-header">
        <div className="doc-eyebrow"><span>miaco decompose run</span><span className="dot-sep" /><span>new PDE</span></div>
        <h1 className="doc-title" style={{ fontSize: 32 }}>Decompose a prompt</h1>
        <p className="doc-subtitle">Build a parent-aware system prompt, dispatch through the selected engine, and write a flat folder under <code>.pde/</code>.</p>
      </div>

      <div className="field">
        <label>Prompt</label>
        <textarea className="prompt-area" value={prompt} onChange={(e) => setPrompt(e.target.value)}
          placeholder="What should miaco decompose? Be specific about scope, constraints, and the desired outcome." />
        <div className={`prompt-meta ${overCeiling ? "warn" : ""}`}>
          <span>{prompt.length} chars · {promptKB} KB{overCeiling && " — over the 16 KB advisory ceiling"}</span>
          <span>—prompt</span>
        </div>
      </div>

      <div className="field">
        <label>Engine</label>
        <div className="engine-grid">
          {engines.map((e) => (
            <button key={e.id} className={`engine-card ${engine === e.id ? "selected" : ""}`} onClick={() => setEngine(e.id)}>
              <div className="name">{e.name}</div>
              <div className="desc">{e.desc}</div>
              <div className="session-flag">{e.captures ? "✓ captures session" : "⚠ inherit only"}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Model <span style={{ textTransform: "none", fontWeight: 400, color: "var(--wb-fg-4)" }}>— optional, engine default if blank</span></label>
        <input className="wb-input" value={model} onChange={(e) => setModel(e.target.value)} placeholder="gpt-5-mini, claude-haiku-4-5, …" />
      </div>

      <div className="field">
        <label>Child kind</label>
        <div className="kind-grid">
          {kinds.map((k) => (
            <button key={k.id}
              className={`kind-option kind-${k.id} ${kind === k.id ? "selected" : ""}`}
              style={{ color: KIND_COLORS[k.id]?.fg }}
              onClick={() => setKind(k.id)}>
              <div className="name">{k.id.replace("-", " ")}</div>
              <div className="desc">{k.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {requiresParent && (
        <div className="field">
          <label>Parent PDE — required for {kind}</label>
          <select className="wb-input" value={parent} onChange={(e) => setParent(e.target.value)}>
            <option value="">— select parent —</option>
            {Object.values(allPdes).map((p) => (
              <option key={p.uuid} value={p.uuid}>{p.kind} · {shortUuid(p.uuid)} · {p.title}</option>
            ))}
          </select>
          <div className="help">Parent's primary intent will be injected as background only.</div>
        </div>
      )}

      {mode === "expert" && (
        <div className="expert-section">
          <h4>Expert flags</h4>
          <div className="expert-grid">
            <div><label>--session-id</label><input className="wb-input" value={sessionId} onChange={(e) => setSessionId(e.target.value)} placeholder="manual session capture" /></div>
            <div><label>--uuid</label><input className="wb-input" value={uuidOverride} onChange={(e) => setUuidOverride(e.target.value)} placeholder="caller-owned uuid" /></div>
            <div style={{ gridColumn: "1/3" }}><label>--meta (JSON)</label><input className="wb-input" value={meta} onChange={(e) => setMeta(e.target.value)} placeholder='{"issueNumber":457}' /></div>
            <div><label>--workdir</label><input className="wb-input" value={workdir} onChange={(e) => setWorkdir(e.target.value)} placeholder="-w /path/to/repo" /></div>
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: 10, marginTop: 24, alignItems: "center" }}>
        <button className="btn primary"
          disabled={!prompt.trim() || (requiresParent && !parent)}
          onClick={() => onCreate({ prompt, engine, model, kind, parent, sessionId, uuid: uuidOverride, meta, workdir })}>
          <Icon name="play" size={12} /> Decompose
        </button>
        <button className="btn">Save as draft</button>
        <span style={{ flex: 1 }} />
        <span style={{ fontFamily: "var(--wb-font-mono)", fontSize: 11, color: "var(--wb-fg-3)" }}>
          miaco decompose run -p &quot;…&quot; -e {engine} {requiresParent && parent && `--parent ${shortUuid(parent)}`} --child-kind {kind}
        </span>
      </div>
    </div></div>
  )
}

// ─── JSON inspector ───────────────────────────────────────────────────────────

function JsonInspectorView({ pde }: { pde: Pde }) {
  return (
    <div className="json-pane">
      <div style={{ color: "var(--wb-fg-inverse-2)", marginBottom: 12, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em" }}>meta.json</div>
      <pre style={{ margin: 0, fontFamily: "var(--wb-font-mono)", fontSize: 12.5, lineHeight: 1.65 }}
        dangerouslySetInnerHTML={{ __html: colorJSON(pde.meta) }} />
      <div style={{ color: "var(--wb-fg-inverse-2)", margin: "24px 0 12px", fontSize: 11, textTransform: "uppercase", letterSpacing: "0.08em" }}>
        pde-{shortUuid(pde.uuid)}.json
      </div>
      <pre style={{ margin: 0, fontFamily: "var(--wb-font-mono)", fontSize: 12.5, lineHeight: 1.65 }}
        dangerouslySetInnerHTML={{ __html: colorJSON({ id: pde.uuid, timestamp: pde.timestamp, engine: pde.meta.engine, model: pde.meta.model, prompt: pde.decomposition.prompt, folder_name: pde.folder, parent_pde_id: pde.parent, child_kind: pde.kind }) }} />
    </div>
  )
}

// ─── Main App ─────────────────────────────────────────────────────────────────

export function PdeWorkbench() {
  const [data, dispatch] = useReducer(reducer, SAMPLE_DATA)
  const [selectedId, setSelectedId] = useState<string | null>(data.rootIds[0] ?? null)
  const [tab, setTab] = useState("decomposition")
  const [mode, setMode] = useState<"simple" | "expert">("simple")
  const [search, setSearch] = useState("")
  const [kindFilter, setKindFilter] = useState<Record<string, boolean>>({})
  const [creating, setCreating] = useState(false)
  const [runnerOpen, setRunnerOpen] = useState(false)
  const [runnerLines, setRunnerLines] = useState<{ text: string; cls: string }[]>([])
  const [loadState, setLoadState] = useState<LoadState>("loading")
  const [loadMessage, setLoadMessage] = useState("Loading decompositions from /api/pde…")
  const [workspaces, setWorkspaces] = useState<PdeWorkspaceRef[]>([])
  const [workspace, setWorkspace] = useState<string>(ALL_WORKSPACES)
  // localStorage is read after mount so the server and first client render agree.
  const [hydrated, setHydrated] = useState(false)
  // The PDE a bookmark asked for; honoured by the next successful load even
  // when the workspace filter would not have listed it.
  const wantedPdeRef = useRef<string | null>(null)
  // Monotonic counter so a stale load (Refresh pressed twice) cannot land after a newer one.
  const loadSeq = useRef(0)

  const pde = creating ? null : (selectedId ? data.pdes[selectedId] ?? null : null)

  const loadFromApi = useCallback(async (wsId: string = ALL_WORKSPACES) => {
    const seq = ++loadSeq.current
    const isCurrent = () => seq === loadSeq.current
    setLoadState("loading")
    setLoadMessage("Loading decompositions from /api/pde…")

    const fallback = (state: "sample" | "error", reason: string) => {
      if (!isCurrent()) return
      setLoadState(state)
      setLoadMessage(`Sample data — ${reason}`)
    }
    const describe = (res: Response, what: string) =>
      res.status === 401 ? "reader token missing" : `${what} returned ${res.status}`

    try {
      const query =
        wsId && wsId !== ALL_WORKSPACES
          ? `/api/pde/list?limit=60&workspace=${encodeURIComponent(wsId)}`
          : "/api/pde/list?limit=60"
      const listRes = await authenticatedFetch(query)
      if (!listRes.ok) return fallback("error", describe(listRes, "GET /api/pde/list"))
      const list = (await listRes.json()) as PdeListResponse
      // The roster is the full set regardless of the filter; keep the previous
      // one if this response predates the workspaces field.
      const roster = parseWorkspaces(list.workspaces)
      if (isCurrent() && roster.length > 0) setWorkspaces(roster)
      const ids = (list.items ?? []).map((it) => it.id).filter(Boolean)
      const wanted = wantedPdeRef.current
      if (wanted && !ids.includes(wanted)) ids.push(wanted)
      if (ids.length === 0) return fallback("sample", "API returned no decompositions")

      const details: PdeDetailResponse[] = []
      const BATCH = 8
      for (let i = 0; i < ids.length; i += BATCH) {
        const batch = ids.slice(i, i + BATCH)
        const responses = await Promise.all(batch.map((id) => authenticatedFetch(`/api/pde/${id}`)))
        for (let j = 0; j < responses.length; j++) {
          const res = responses[j]
          if (!res.ok) {
            // A bookmarked uuid that no longer exists is dropped, not fatal.
            if (batch[j] === wanted) {
              wantedPdeRef.current = null
              continue
            }
            return fallback("error", describe(res, `GET /api/pde/${shortUuid(batch[j])}`))
          }
          details.push((await res.json()) as PdeDetailResponse)
        }
      }

      const store = storeFromDetails(details)
      if (!isCurrent()) return
      if (store.rootIds.length === 0) return fallback("sample", "API returned no decompositions")
      dispatch({ type: "replace", store })
      // Bookmark first, then whatever was selected before a refresh, then the newest root.
      setSelectedId((prev) =>
        wanted && store.pdes[wanted] ? wanted : prev && store.pdes[prev] ? prev : store.rootIds[0]
      )
      wantedPdeRef.current = null
      setLoadState("live")
      setLoadMessage(
        `Live — ${Object.keys(store.pdes).length} decompositions · ${workspaceLabel(roster, wsId)}`
      )
    } catch (err) {
      fallback("error", err instanceof Error ? err.message : String(err))
    }
  }, [])

  useEffect(() => {
    // A bookmark wins over the browser's stored workspace.
    const place = readUrlPlace()
    if (place.workspace) {
      setWorkspace(place.workspace)
      writeStoredWorkspace(place.workspace)
    } else {
      setWorkspace(readStoredWorkspace())
    }
    if (place.pde) wantedPdeRef.current = place.pde
    if (place.tab && KNOWN_TABS.has(place.tab)) setTab(place.tab)
    setHydrated(true)
  }, [])

  // Keep the URL on the place the person is looking at, once live data is in.
  useEffect(() => {
    if (!hydrated || loadState !== "live") return
    writeUrlPlace({ pde: creating ? null : selectedId, workspace, tab })
  }, [hydrated, loadState, creating, selectedId, workspace, tab])

  useEffect(() => {
    if (!hydrated) return
    void loadFromApi(workspace)
  }, [hydrated, workspace, loadFromApi])

  // A stored id the API no longer knows about falls back to all workspaces.
  useEffect(() => {
    if (workspace === ALL_WORKSPACES || workspaces.length === 0) return
    if (!workspaces.some((w) => w.id === workspace)) {
      setWorkspace(ALL_WORKSPACES)
      writeStoredWorkspace(ALL_WORKSPACES)
    }
  }, [workspaces, workspace])

  const onWorkspaceChange = useCallback((id: string) => {
    writeStoredWorkspace(id)
    setWorkspace(id)
  }, [])

  const onUpdate = useCallback(
    (uuid: string, path: string, value?: unknown) => dispatch({ type: "update", uuid, path, value }),
    []
  )
  const onSteersLoaded = useCallback(
    (uuid: string, steers: Steer[]) => dispatch({ type: "setSteers", uuid, steers }),
    []
  )

  const appendRun = useCallback(
    (line: string, cls = "dim") => setRunnerLines((ls) => [...ls, { text: line, cls }]),
    []
  )

  const onRunStep = useCallback(
    async (uuid: string, step: number | "all") => {
      setRunnerOpen(true)
      const stepCommands: Record<number, string> = {
        1: "qmd-inquiry-decompose clarify",
        2: "qmd-inquiry-decompose formulate",
        3: "qmd-inquiry-decompose enrich",
        4: "qmd-inquiry-decompose pde-to-st",
      }
      const steps = step === "all" ? [1, 2, 3, 4] : [step as number]
      for (const s of steps) {
        appendRun(`$ ${stepCommands[s]} --pde ${shortUuid(uuid)}`, "cmd")
        dispatch({ type: "setRunning", uuid, step: s - 1 })
        await new Promise((r) => setTimeout(r, 1100))
        appendRun("  ✓ engine session captured · session_id_source: engine", "ok")
        appendRun("  → wrote artifact", "dim")
        dispatch({ type: "completeStep", uuid, step: s })
      }
      appendRun("done.", "ok")
    },
    [appendRun]
  )

  const onCreatePde = useCallback(
    (opts: { prompt: string; engine: string; model: string; kind: ChildKind; parent: string; sessionId: string; uuid: string; meta: string; workdir: string }) => {
      const newId = opts.uuid || newUuid()
      const ts = new Date().toISOString()
      const folder = `.pde/${ts.slice(2, 4)}${ts.slice(5, 7)}${ts.slice(8, 10)}${ts.slice(11, 13)}${ts.slice(14, 16)}--${newId}/`
      const parentPde = opts.parent ? data.pdes[opts.parent] : null
      const newPde: Pde = {
        uuid: newId, folder, timestamp: ts,
        title: opts.prompt.slice(0, 80) + (opts.prompt.length > 80 ? "…" : ""),
        kind: opts.kind, parent: opts.parent || null, children: [],
        meta: {
          schema_version: 2,
          root_pde_id: parentPde ? parentPde.meta.root_pde_id : newId,
          parent_pde_id: opts.parent || null,
          parent_pde_dir: parentPde ? parentPde.folder : null,
          child_kind: opts.kind, children: [],
          provenance: opts.meta
            ? (() => {
                try {
                  return JSON.parse(opts.meta) as Record<string, unknown>
                } catch (e) {
                  console.warn("PDE Workbench: could not parse --meta JSON:", e)
                  return {}
                }
              })()
            : {},
          engine: opts.engine, model: opts.model || "default",
          session_id: opts.sessionId || parentPde?.meta.session_id || null,
          session_id_source: opts.sessionId ? "manual" : (opts.parent ? "inherited" : "engine"),
          created_at: ts, updated_at: ts,
        },
        decomposition: {
          prompt: opts.prompt, primary_intent: "(decomposing…)",
          secondary_intents: [], ambiguities: [], action_stack: [],
          directions: {
            east:  { ceremony: "vision_inquiry",  text: "", count: 0 },
            south: { ceremony: "wave_counting",   text: "", count: 0 },
            west:  { ceremony: "talking_circles", text: "", count: 0 },
            north: { ceremony: "elder_council",   text: "", count: 0 },
          },
        },
        clarifications: null, qmd_queries: null, enrichment: null, four_questions: null, steers: [],
      }
      dispatch({ type: "addPde", pde: newPde, parentId: opts.parent || undefined })
      setSelectedId(newId)
      setCreating(false)
      setTab("decomposition")
      setRunnerOpen(true)
      const wdFlag = opts.workdir ? ` -w ${opts.workdir}` : ""
      setRunnerLines([
        { text: `$ miaco decompose run -p "${opts.prompt.slice(0, 40)}…" -e ${opts.engine} --child-kind ${opts.kind}${wdFlag}`, cls: "cmd" },
        { text: `  → wrote .pde/…--${shortUuid(newId)}/`, cls: "ok" },
        { text: `  ✓ session_id_source: ${newPde.meta.session_id_source}`, cls: "ok" },
      ])
    },
    [data.pdes]
  )

  const tabs = pde
    ? [
        { id: "decomposition",   label: "Decomposition",  badge: pde.decomposition.action_stack.length },
        { id: "inquiry",         label: "Inquiry chain",  badge: pde.enrichment ? "✓" : "○" },
        { id: "four-questions",  label: "Four Questions", badge: pde.four_questions ? (pde.four_questions.information.length + pde.four_questions.clarification.length + pde.four_questions.implication.length + pde.four_questions.discrepancy.length) : "○" },
        { id: "lineage",         label: "Lineage graph" },
        { id: "steers",          label: "Steers",         badge: (pde.steers ?? []).length },
        { id: "meta",            label: "Meta · session" },
        { id: "json",            label: "JSON" },
      ]
    : []

  return (
    <div className="wb-root">
      <div className="app">
        {/* Titlebar */}
        <div className="app-titlebar">
          <div className="titlebar">
            <div className="titlebar-brand">
              <span className="glyph">M</span>
              Miadi <small>PDE Workbench</small>
            </div>
            <a className="titlebar-home" href="/pde" title="Back to the PDE dashboard">
              ← PDE
            </a>
            <div className="titlebar-spacer" />
            {pde && (
              <div className="global-session">
                <span className="dot" />
                <span className="label">session</span>
                <span>{pde.meta.session_id ?? "—"}</span>
                <span className="label">·</span>
                <span>{pde.meta.engine}</span>
              </div>
            )}
            <div className="mode-toggle">
              <button className={mode === "simple" ? "active" : ""} onClick={() => setMode("simple")}>Simple</button>
              <button className={mode === "expert" ? "active" : ""} onClick={() => setMode("expert")}>Expert</button>
            </div>
            <button className="icon-btn" title="Toggle command runner" onClick={() => setRunnerOpen((o) => !o)}>
              <Icon name="terminal" size={16} />
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="app-toolbar">
          <div className="toolbar">
            {creating ? (
              <div className="breadcrumb">
                <span className="crumb">.pde/</span>
                <span className="sep">/</span>
                <span className="crumb current"><Icon name="plus" size={11} /> new decomposition</span>
              </div>
            ) : pde ? (
              <Breadcrumb pde={pde} allPdes={data.pdes} onSelect={(id) => setSelectedId(id)} />
            ) : null}
            <div className="toolbar-actions">
              {pde && !creating && (
                <>
                  <button className="btn" onClick={() => onRunStep(pde.uuid, "all")}>
                    <Icon name="play" size={12} /> Run chain
                  </button>
                  <button className="btn" onClick={() => setCreating(true)}>
                    <Icon name="corner-down-right" size={12} /> Decompose child
                  </button>
                  <button className="btn subtle"><Icon name="rotate" size={12} /></button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="app-sidebar">
          <Sidebar
            data={data}
            selectedId={creating ? null : selectedId}
            onSelect={(id) => { setCreating(false); setSelectedId(id) }}
            onCreate={() => setCreating(true)}
            kindFilter={kindFilter}
            setKindFilter={setKindFilter}
            search={search}
            setSearch={setSearch}
            loadState={loadState}
            loadMessage={loadMessage}
            onRefresh={() => { void loadFromApi(workspace) }}
            workspaces={workspaces}
            workspace={workspace}
            onWorkspaceChange={onWorkspaceChange}
          />
        </div>

        {/* Main canvas */}
        <div className="app-main">
          <div className="main">
            {creating ? (
              <CreatePdeView
                allPdes={data.pdes}
                mode={mode}
                onCreate={onCreatePde}
                prefilledParent={selectedId}
              />
            ) : pde ? (
              <>
                <div className="tabs">
                  {tabs.map((t) => (
                    <button key={t.id} className={`tab ${tab === t.id ? "active" : ""}`} onClick={() => setTab(t.id)}>
                      {t.label}
                      {t.badge !== undefined && <span className="badge">{t.badge}</span>}
                    </button>
                  ))}
                  <span className="tabs-spacer" />
                  <span className="tabs-inline-action" style={{ fontFamily: "var(--wb-font-mono)", fontSize: 11, color: "var(--wb-fg-3)" }}>
                    {pde.folder}
                  </span>
                </div>
                {tab === "decomposition"  && <DecompositionView pde={pde} onUpdate={onUpdate} />}
                {tab === "inquiry"        && <InquiryView pde={pde} onRunStep={onRunStep} onOpenRunner={() => setRunnerOpen(true)} />}
                {tab === "four-questions" && <FourQuestionsView pde={pde} />}
                {tab === "lineage"        && <LineageGraph pde={pde} allPdes={data.pdes} onSelect={(id) => setSelectedId(id)} />}
                {tab === "steers"         && <SteersView pde={pde} onSteersLoaded={onSteersLoaded} />}
                {tab === "meta"           && <MetaView pde={pde} />}
                {tab === "json"           && <JsonInspectorView pde={pde} />}
              </>
            ) : (
              <div className="content">
                <div className="placeholder-block" style={{ margin: "80px auto", maxWidth: 480 }}>
                  Select a PDE from the tree, or create a new one.
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Status bar */}
        <div className="app-statusbar">
          <div className="statusbar">
            <span className="item" title={loadMessage}><span className={`dot ${loadState}`} />{loadMessage}</span>
            <span className="item">{Object.keys(data.pdes).length} PDEs · {data.rootIds.length} roots</span>
            {pde && <span className="item">{pde.kind} · {shortUuid(pde.uuid)} · updated {fmtRel(pde.meta.updated_at)}</span>}
            <span className="spacer" />
            <span className="item">mode: {mode}</span>
            <span className="item">covenant: enabled</span>
          </div>
        </div>
      </div>

      {/* Runner drawer */}
      <div className={`runner-drawer ${runnerOpen ? "open" : ""}`}>
        <div className="runner-head">
          <Icon name="terminal" size={14} />
          <span className="title">command runner</span>
          <span style={{ color: "var(--wb-fg-inverse-2)" }}>· miaco</span>
          <span className="spacer" />
          <button className="icon-btn" style={{ color: "var(--wb-fg-inverse-2)" }} onClick={() => setRunnerLines([])}>clear</button>
          <button className="icon-btn" style={{ color: "var(--wb-fg-inverse-2)" }} onClick={() => setRunnerOpen(false)}>
            <Icon name="x" size={14} />
          </button>
        </div>
        <div className="runner-body">
          {runnerLines.length === 0 && (
            <div className="line dim">(no output yet — run a command from the toolbar or inquiry chain)</div>
          )}
          {runnerLines.map((l, i) => (
            <div key={i} className={`line ${l.cls}`}>{l.text}</div>
          ))}
          <div className="line"><span className="cursor" /></div>
        </div>
      </div>
    </div>
  )
}
