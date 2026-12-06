"use client"

/**
 * The Sessions tab (jgwill/Miadi#1190, phase 2 of Returning Tide): every place an agent ran on this
 * account, found by a word, and brought back with one button.
 *
 * The list is GET /api/tide/sessions (lib/tide-sessions.ts). Restore is POST /api/tide/agents/open:
 * the plan first (where it opens, from which folder, with which launch alias), then `run` with the
 * plan's fingerprint, so what starts is what the person saw. Several can be restored in a row, one
 * at a time. A session comes back in the pane it last ran in when that pane holds an idle shell, or
 * else in a new window; nothing is typed into a pane that exists. Unfolding a row shows what the
 * session was doing (components/tide/session-content.tsx).
 *
 * No motion: the list never animates, and a wait is said in words (a person who reads this has a
 * photosensitivity that flashing and spinning make worse).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ChevronDown, ChevronRight, CircleStop, History, Hourglass, Play, RefreshCw, RotateCcw, Search, SquareArrowOutUpRight, X } from "lucide-react"
import { placeMatches, type AgentSessionFold, type SessionCounts, type SessionFilter, type SessionPlace } from "@/lib/tide-sessions"
import { copyText } from "@/components/tide/copy-chip"
import { SessionContentView, SESSION_CONTENT_CSS } from "@/components/tide/session-content"

type Place = SessionPlace & { earlier_count: number }

interface ListAnswer {
  account: string
  read_at: string
  counts: SessionCounts
  total: number
  places: Place[]
}

/** POST /api/tide/agents/open's plan (packages/tide TideAgentOpenPlan), the fields drawn here. */
interface OpenPlan {
  session_id: string
  state: "running" | "resume" | "refused"
  reason: string
  name: string
  cwd: string
  launch_alias: string
  tmux_session: string
  pane_id: string
  command: string[]
  target: "" | "new-session" | "new-window" | "in-pane"
  last_seen: string
  headless: boolean
  fingerprint: string
  changed: boolean
  executed: boolean
  code_mode?: boolean
  came_back?: "" | "running" | "exited" | "unconfirmed"
  exit_screen?: string
}

type Step =
  | { kind: "planning" }
  | { kind: "planned"; plan: OpenPlan; note?: string }
  | { kind: "starting"; plan: OpenPlan }
  | { kind: "back"; plan: OpenPlan }
  | { kind: "failed"; error: string; plan?: OpenPlan; screen?: string }

const ICON = { size: 15, strokeWidth: 1.9, "aria-hidden": true, style: { flex: "0 0 auto" } } as const
const SHOWN = 120
const BETWEEN_MS = 2500

const FILTERS: { id: SessionFilter; word: string; title: string }[] = [
  { id: "cut", word: "Cut", title: "Its agent stopped without anyone ending it: a crash, a reboot, a killed tmux server" },
  { id: "running", word: "Running", title: "An agent runs in one of its panes now" },
  { id: "exited", word: "Exited", title: "A person ended its agent (/exit, quit, clear)" },
  { id: "all", word: "All", title: "Every place an agent ran on this account" },
]

export const SESSIONS_CARD_CSS = `
.tide-sessions { display: flex; flex-direction: column; gap: 6px; font-family: system-ui, sans-serif; }
.tide-sessions__bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.tide-sessions__search { flex: 1 1 220px; min-width: 0; display: flex; align-items: center; gap: 6px; height: 36px; padding: 0 8px; border: 1px solid #404040; border-radius: 9px; background: #151515; color: #959595; }
.tide-sessions__search:focus-within { border-color: #d4a843; }
.tide-sessions__search input::-webkit-search-cancel-button { display: none; }
.tide-sessions__search input { flex: 1 1 auto; min-width: 0; height: 32px; border: 0; outline: none; background: transparent; color: #f9f9f9; font: inherit; font-size: 16px; }
.tide-sessions__filters { display: flex; flex-wrap: wrap; gap: 4px; }
.tide-sessions__filter { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px; border: 1px solid #404040; border-radius: 17px; background: transparent; color: #d0d0d0; font: inherit; font-size: 12.5px; cursor: pointer; }
.tide-sessions__filter[aria-pressed="true"] { border-color: #d4a843; color: #f9f9f9; background: #2a2416; }
.tide-sessions__filter span { font-family: monospace; font-size: 11px; color: #959595; }
.tide-sessions__icon { display: inline-flex; flex: 0 0 auto; align-items: center; justify-content: center; width: 34px; height: 34px; padding: 0; color: #d0d0d0; border: 1px solid #404040; border-radius: 8px; background: transparent; cursor: pointer; }
.tide-sessions__icon:disabled { color: #6a6a6a; cursor: default; }
.tide-sessions__note { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: #d0d0d0; padding: 2px 2px; overflow-wrap: anywhere; }
.tide-sessions__note--muted { color: #959595; }
.tide-sessions__error { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: #ff7b72; overflow-wrap: anywhere; }
.tide-sessions__select { display: flex; align-items: center; gap: 8px; min-height: 34px; font-size: 12.5px; color: #d0d0d0; }
.tide-sessions__select label { display: inline-flex; align-items: center; gap: 7px; cursor: pointer; }
.tide-sessions__batch { position: sticky; bottom: 8px; z-index: 5; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 10px; border: 1px solid #d4a843; border-radius: 11px; background: #1d1a12; font-size: 13px; color: #f0f0f0; }
.tide-sessions__batch > span { flex: 1 1 auto; min-width: 0; }
.tide-sessions__go { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border: 1px solid #d4a843; border-radius: 8px; background: #d4a843; color: #111; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
.tide-sessions__go:disabled { background: transparent; color: #959595; border-color: #404040; cursor: default; }
.tide-sessions__plain { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px; border: 1px solid #404040; border-radius: 8px; background: transparent; color: #d0d0d0; font: inherit; font-size: 13px; cursor: pointer; }
.tide-sessions__more { align-self: center; }

.tide-place { border: 1px solid #404040; border-radius: 10px; overflow: hidden; }
.tide-place[data-open="true"] { border-color: #6a6a6a; }
.tide-place[data-step="planned"], .tide-place[data-step="starting"] { border-color: #d4a843; }
.tide-place[data-step="back"] { border-color: #6cc28a; }
.tide-place[data-step="failed"] { border-color: #ff7b72; }
.tide-place__row { display: flex; align-items: center; gap: 4px; padding: 3px; min-height: 42px; box-sizing: border-box; }
.tide-place__check { display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; flex: 0 0 auto; }
.tide-place__check input { width: 18px; height: 18px; accent-color: #d4a843; }
.tide-place__open { flex: 1 1 auto; min-width: 0; display: flex; align-items: center; gap: 8px; min-height: 34px; padding: 2px 6px; border: 0; border-radius: 7px; background: transparent; color: #f9f9f9; font: inherit; text-align: left; cursor: pointer; }
.tide-place__dot { flex: 0 0 auto; width: 9px; height: 9px; border-radius: 50%; border: 2px solid #959595; box-sizing: border-box; }
.tide-place__dot[data-state="running"] { background: #6cc28a; border-color: #6cc28a; }
.tide-place__dot[data-state="cut"] { border-color: #d4a843; }
.tide-place__words { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.tide-place__name { font-family: monospace; font-size: 13px; color: #f9f9f9; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tide-place[data-open="true"] .tide-place__name { white-space: normal; overflow-wrap: anywhere; }
.tide-place__sub { display: flex; flex-wrap: wrap; gap: 4px 10px; font-size: 11.5px; color: #959595; }
.tide-place__sub b { font-weight: 600; color: #d0d0d0; }
.tide-place__act { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px; border: 1px solid #d4a843; border-radius: 8px; background: transparent; color: #f0d58a; font: inherit; font-size: 12.5px; font-weight: 600; cursor: pointer; }
.tide-place__act[data-kind="open"] { border-color: #6cc28a; color: #a6e3bc; }
.tide-place__act:disabled { border-color: #404040; color: #959595; cursor: default; }
.tide-place__unfold { display: flex; flex-direction: column; gap: 8px; padding: 9px 10px 11px; border-top: 1px solid #404040; background: #1c1c1c; }
.tide-place__facts { display: grid; grid-template-columns: max-content 1fr; gap: 3px 12px; font-size: 12px; color: #d0d0d0; }
.tide-place__facts dt { color: #959595; }
.tide-place__facts dd { margin: 0; font-family: monospace; font-size: 11.5px; overflow-wrap: anywhere; }
.tide-place__copy { border: 0; padding: 0; background: transparent; color: inherit; font: inherit; text-decoration: underline dotted #6a6a6a; cursor: copy; text-align: left; }
.tide-place__plan { display: flex; flex-direction: column; gap: 8px; padding: 9px 10px 11px; border-top: 1px solid #404040; background: #1d1a12; font-size: 13px; color: #f0f0f0; }
.tide-place__plan[data-kind="back"] { background: #132018; }
.tide-place__plan[data-kind="failed"] { background: #241515; }
.tide-place__plan p { margin: 0; overflow-wrap: anywhere; }
.tide-place__plan code { font-family: monospace; font-size: 12px; color: #f9f9f9; }
.tide-place__plan details { font-size: 12px; color: #d0d0d0; }
.tide-place__plan details pre { margin: 6px 0 0; padding: 8px; max-height: 160px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; border-radius: 6px; background: #0e0e0e; font-size: 11px; color: #d0d0d0; }
.tide-place__screen { margin: 6px 0 0; padding: 8px; max-height: 220px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; border-radius: 6px; background: #0e0e0e; font-size: 11px; color: #d0d0d0; }
.tide-place__choices { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.tide-place__earlier { display: flex; flex-direction: column; gap: 4px; }
.tide-place__earlier h4 { margin: 4px 0 0; font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #959595; }
.tide-place__old { display: flex; align-items: center; gap: 8px; min-height: 34px; font-size: 12px; color: #d0d0d0; }
.tide-place__old > span { flex: 1 1 auto; min-width: 0; font-family: monospace; font-size: 11.5px; overflow-wrap: anywhere; }
@media (max-width: 520px) {
  .tide-place__sub .tide-place__wide { display: none; }
  .tide-place__act { padding: 0 8px; }
}
${SESSION_CONTENT_CSS}
`

function ago(iso: string | null | undefined, now: number): string {
  if (!iso) return "never"
  const t = Date.parse(iso)
  if (!Number.isFinite(t)) return iso
  const s = Math.max(0, Math.round((now - t) / 1000))
  if (s < 90) return "just now"
  const m = Math.round(s / 60)
  if (m < 90) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 36) return `${h} h ago`
  const d = Math.round(h / 24)
  return d < 60 ? `${d} days ago` : new Date(t).toISOString().slice(0, 10)
}

function howItEnded(s: AgentSessionFold): string {
  if (!s.ended) return "no end was recorded: the agent was cut (crash, reboot or a tmux server that stopped)"
  switch (s.end_source) {
    case "prompt_input_exit": return "a person typed /exit"
    case "quit": return "a person quit"
    case "logout": return "a person logged out"
    case "clear": return "a person cleared it: a new session followed"
    case "resume": return "it was resumed as another session"
    case "other": return "it was stopped from outside (the tmux server ended or the process was killed)"
    default: return s.end_source ? `ended (${s.end_source})` : "ended"
  }
}

function whereItOpens(plan: OpenPlan): string {
  if (plan.target === "in-pane") return `in pane ${plan.pane_id} of the tmux session ${plan.tmux_session}, where it last ran. The idle shell there gives its place to the agent: no new window, and nothing typed.`
  if (plan.target === "new-window") return `in a new window of the tmux session ${plan.tmux_session}, which is open now. Its other windows are left as they are.`
  if (plan.target === "new-session") return `in a new tmux session named ${plan.tmux_session}.`
  return `in tmux session ${plan.tmux_session}.`
}

async function askOpen(session: string, run: boolean, expect?: string): Promise<{ status: number; plan: OpenPlan | null; error: string | null }> {
  const res = await fetch("/api/tide/agents/open", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ session, ...(run ? { run: true, expect } : {}) }),
  })
  const body = (await res.json().catch(() => null)) as { plan?: OpenPlan | null; error?: string; message?: string } | null
  const plan = body?.plan ?? null
  const error = res.ok ? null : body?.message || body?.error || `the cockpit answered ${res.status}`
  return { status: res.status, plan, error }
}

export function SessionsCard({
  active = true,
  onOpenSession,
}: {
  active?: boolean
  /** Show a tmux session's pane in the Panes tab. */
  onOpenSession?: (tmuxSession: string) => void
}) {
  const [answer, setAnswer] = useState<ListAnswer | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<SessionFilter>("cut")
  /** Only the places whose tmux session is open now: what the last crash left holding shells. */
  const [openOnly, setOpenOnly] = useState(true)
  const [query, setQuery] = useState("")
  const [shown, setShown] = useState(SHOWN)
  const [open, setOpen] = useState<string | null>(null)
  const [earlier, setEarlier] = useState<Record<string, AgentSessionFold[] | "reading" | string>>({})
  const [steps, setSteps] = useState<Record<string, Step>>({})
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [batch, setBatch] = useState<{ done: number; of: number } | null>(null)
  const stopBatch = useRef(false)
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/tide/sessions?state=all", { cache: "no-store" })
      const body = await res.json().catch(() => null)
      if (!res.ok) throw new Error(body?.message || body?.error || `the cockpit answered ${res.status}`)
      setAnswer(body as ListAnswer)
      setNow(Date.now())
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [])

  const loaded = useRef(false)
  useEffect(() => {
    if (!active || loaded.current) return
    loaded.current = true
    void load()
  }, [active, load])

  const places = useMemo(() => {
    const all = answer?.places ?? []
    return all.filter(p => (filter === "all" || p.state === filter) && (!openOnly || filter === "running" || p.state === "running" || p.tmux_open) && placeMatches(p, query))
  }, [answer, filter, openOnly, query])

  const setStep = useCallback((id: string, step: Step | null) => {
    setSteps(s => {
      const next = { ...s }
      if (step) next[id] = step
      else delete next[id]
      return next
    })
  }, [])

  const plan = useCallback(async (sessionId: string) => {
    setStep(sessionId, { kind: "planning" })
    try {
      const r = await askOpen(sessionId, false)
      if (r.plan?.state === "running") {
        setStep(sessionId, { kind: "back", plan: r.plan })
        return null
      }
      if (!r.plan || r.plan.state !== "resume") {
        setStep(sessionId, { kind: "failed", error: r.plan?.reason || r.error || "tide gave no plan", plan: r.plan ?? undefined })
        return null
      }
      setStep(sessionId, { kind: "planned", plan: r.plan })
      return r.plan
    } catch (e) {
      setStep(sessionId, { kind: "failed", error: e instanceof Error ? e.message : String(e) })
      return null
    }
  }, [setStep])

  const run = useCallback(async (p: OpenPlan): Promise<boolean> => {
    setStep(p.session_id, { kind: "starting", plan: p })
    try {
      const r = await askOpen(p.session_id, true, p.fingerprint)
      if (r.plan?.changed) {
        setStep(p.session_id, { kind: "planned", plan: r.plan, note: "The plan changed since it was shown, and nothing started. This is the new plan." })
        return false
      }
      if (r.error || !r.plan) {
        setStep(p.session_id, { kind: "failed", error: r.error ?? "tide gave no answer", plan: r.plan ?? p })
        return false
      }
      if (r.plan.came_back === "exited") {
        setStep(p.session_id, {
          kind: "failed",
          error: `its agent started in pane ${r.plan.pane_id} and stopped at once. The pane is a shell again. Its last lines:`,
          plan: r.plan,
          screen: r.plan.exit_screen ?? "",
        })
        return false
      }
      setStep(p.session_id, { kind: "back", plan: r.plan })
      return true
    } catch (e) {
      setStep(p.session_id, { kind: "failed", error: e instanceof Error ? e.message : String(e), plan: p })
      return false
    }
  }, [setStep])

  const restorePicked = useCallback(async () => {
    const ids = [...picked]
    if (ids.length === 0) return
    stopBatch.current = false
    setBatch({ done: 0, of: ids.length })
    for (let i = 0; i < ids.length; i++) {
      if (stopBatch.current) break
      const p = await plan(ids[i])
      if (p) await run(p)
      setPicked(s => {
        const next = new Set(s)
        next.delete(ids[i])
        return next
      })
      setBatch({ done: i + 1, of: ids.length })
      if (i < ids.length - 1 && !stopBatch.current) await new Promise(r => setTimeout(r, BETWEEN_MS))
    }
    setBatch(null)
    void load()
  }, [picked, plan, run, load])

  const readEarlier = useCallback(async (key: string) => {
    setEarlier(e => ({ ...e, [key]: "reading" }))
    try {
      const res = await fetch(`/api/tide/sessions?place=${encodeURIComponent(key)}`, { cache: "no-store" })
      const body = await res.json().catch(() => null)
      if (!res.ok) throw new Error(body?.error || `the cockpit answered ${res.status}`)
      setEarlier(e => ({ ...e, [key]: (body.place?.earlier ?? []) as AgentSessionFold[] }))
    } catch (err) {
      setEarlier(e => ({ ...e, [key]: err instanceof Error ? err.message : String(err) }))
    }
  }, [])

  const restorable = places.filter(p => p.state !== "running")
  const allPicked = restorable.length > 0 && restorable.slice(0, shown).every(p => picked.has(p.current.session_id))
  const counts = answer?.counts

  return (
    <section id="tide-panel-sessions" role="tabpanel" aria-labelledby="tide-tab-sessions" hidden={!active} className={active ? "tide-sessions" : undefined}>
      <div className="tide-sessions__bar">
        <label className="tide-sessions__search">
          <Search {...ICON} />
          <input
            type="search"
            value={query}
            onChange={e => { setQuery(e.target.value); setShown(SHOWN) }}
            placeholder="Find a session: name, id, team, episode, folder"
            aria-label="Find a session by its name, id, team, episode or folder"
            enterKeyHint="search"
          />
          {query && (
            <button type="button" className="tide-sessions__icon" style={{ width: 28, height: 28, border: 0 }} onClick={() => setQuery("")} aria-label="Clear the search" title="Clear the search">
              <X {...ICON} />
            </button>
          )}
        </label>
        <button type="button" className="tide-sessions__icon miadi-press" onClick={() => void load()} disabled={loading} aria-label="Read the sessions again" title="Read the sessions again">
          {loading ? <Hourglass {...ICON} /> : <RefreshCw {...ICON} />}
        </button>
      </div>
      <div className="tide-sessions__filters" role="group" aria-label="Which sessions">
        {FILTERS.map(f => (
          <button key={f.id} type="button" className="tide-sessions__filter miadi-press" aria-pressed={filter === f.id} title={f.title} onClick={() => { setFilter(f.id); setShown(SHOWN) }}>
            {f.word}
            {counts && <span>{f.id === "all" ? counts.all : counts[f.id]}</span>}
          </button>
        ))}
        {filter !== "running" && (
          <button type="button" className="tide-sessions__filter miadi-press" aria-pressed={openOnly} onClick={() => { setOpenOnly(v => !v); setShown(SHOWN) }}
            title={openOnly ? "Showing only sessions whose tmux session is open now. Press to show the closed ones too." : "Showing closed tmux sessions too. Press to show only the open ones."}>
            tmux open only
            {answer && <span>{answer.places.filter(x => x.state !== "running" && (filter === "all" || x.state === filter) && x.tmux_open).length}</span>}
          </button>
        )}
      </div>

      {answer && (
        <div className="tide-sessions__note tide-sessions__note--muted">
          {answer.account} · read {ago(answer.read_at, now)}
          {filter === "cut" && " · cut: the agent stopped without anyone ending it. Restore resumes the conversation where it stopped."}
        </div>
      )}
      {loading && !answer && (
        <div className="tide-sessions__note" role="status"><Hourglass {...ICON} />Reading every session recorded on this account…</div>
      )}
      {error && <div className="tide-sessions__error" role="alert">{error}</div>}

      {answer && restorable.length > 0 && (
        <div className="tide-sessions__select">
          <label>
            <input
              type="checkbox"
              checked={allPicked}
              disabled={batch !== null}
              onChange={e => {
                const ids = restorable.slice(0, shown).map(p => p.current.session_id)
                setPicked(s => {
                  const next = new Set(s)
                  for (const id of ids) {
                    if (e.target.checked) next.add(id)
                    else next.delete(id)
                  }
                  return next
                })
              }}
            />
            Choose all {Math.min(restorable.length, shown)} shown
          </label>
        </div>
      )}

      {answer && places.length === 0 && (
        <div className="tide-sessions__note">{query ? `No session matches "${query}" here${openOnly && filter !== "running" ? " with its tmux session open. Turn off \"tmux open only\" to look in the closed ones." : "."}` : filter === "cut" ? (openOnly ? "No open tmux session lost its agent." : "No session was cut.") : "None."}</div>
      )}

      {places.slice(0, shown).map(p => {
        const c = p.current
        const id = c.session_id
        const step = steps[id]
        const isOpen = open === p.key
        const busy = step?.kind === "planning" || step?.kind === "starting" || batch !== null
        const old = earlier[p.key]
        return (
          <div key={p.key} className="tide-place" data-open={isOpen ? "true" : undefined} data-step={step?.kind}>
            <div className="tide-place__row">
              {p.state !== "running" ? (
                <span className="tide-place__check">
                  <input
                    type="checkbox"
                    checked={picked.has(id)}
                    disabled={batch !== null}
                    aria-label={`Choose ${p.key} to restore`}
                    onChange={e => setPicked(s => {
                      const next = new Set(s)
                      if (e.target.checked) next.add(id)
                      else next.delete(id)
                      return next
                    })}
                  />
                </span>
              ) : (
                <span className="tide-place__check" aria-hidden />
              )}
              <button type="button" className="tide-place__open" aria-expanded={isOpen} onClick={() => {
                const next = isOpen ? null : p.key
                setOpen(next)
                if (next && p.earlier_count > 0 && earlier[p.key] === undefined) void readEarlier(p.key)
              }}>
                <span className="tide-place__dot" data-state={p.state} title={p.state} />
                <span className="tide-place__words">
                  <span className="tide-place__name">{p.key}</span>
                  <span className="tide-place__sub">
                    <span>{p.state === "running" ? <b>running</b> : p.state === "cut" ? <b>cut</b> : "exited"} {ago(c.last_seen, now)}</span>
                    {c.team && c.team !== "unassigned" && <span>{c.team}</span>}
                    {c.agent && c.agent !== "claude" && <span>{c.agent}</span>}
                    {p.state !== "running" && <span className="tide-place__wide">{p.tmux_open ? "tmux open" : "tmux closed"}</span>}
                    {p.earlier_count > 0 && <span className="tide-place__wide">+{p.earlier_count} earlier</span>}
                  </span>
                </span>
                {isOpen ? <ChevronDown {...ICON} /> : <ChevronRight {...ICON} />}
              </button>
              {p.state === "running" ? (
                <button type="button" className="tide-place__act miadi-press" data-kind="open" onClick={() => onOpenSession?.(p.tmux_session ?? p.key)} title="Show its pane in the Panes tab">
                  <SquareArrowOutUpRight {...ICON} />Open
                </button>
              ) : step?.kind === "back" ? (
                <button type="button" className="tide-place__act miadi-press" data-kind="open" onClick={() => onOpenSession?.(step.plan.tmux_session || p.key)} title="Show its pane in the Panes tab">
                  <SquareArrowOutUpRight {...ICON} />Open
                </button>
              ) : (
                <button type="button" className="tide-place__act miadi-press" disabled={busy} onClick={() => void plan(id)} title="See where and how it comes back, then confirm">
                  {step?.kind === "planning" ? <Hourglass {...ICON} /> : <RotateCcw {...ICON} />}Restore
                </button>
              )}
            </div>

            {step && step.kind !== "planning" && (
              <div className="tide-place__plan" data-kind={step.kind === "back" ? "back" : step.kind === "failed" ? "failed" : "plan"} role={step.kind === "failed" ? "alert" : "status"}>
                {step.kind === "planned" && (
                  <>
                    {step.note && <p><b>{step.note}</b></p>}
                    <p>Resumes <code>{step.plan.name || id.slice(0, 8)}</code> {whereItOpens(step.plan)}</p>
                    <p>From <code>{step.plan.cwd}</code> with <code>{step.plan.launch_alias || "its agent"}</code>.{step.plan.headless ? " It was a headless call: it opens as a conversation, without its prompt." : ""}{step.plan.target === "new-window" ? " Its old pane is not an idle shell (an agent or a person's words are there), so it gets a window of its own." : ""}</p>
                    {step.plan.code_mode && <p>It was started in Code Mode, so it resumes in Code Mode.</p>}
                    <details>
                      <summary>The command</summary>
                      <pre>{step.plan.code_mode ? "CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 " : ""}{step.plan.command.join(" ")}</pre>
                    </details>
                    <div className="tide-place__choices">
                      <button type="button" className="tide-sessions__go miadi-press" disabled={batch !== null} onClick={() => void run(step.plan)}>
                        <Play {...ICON} fill="currentColor" />Restore now
                      </button>
                      <button type="button" className="tide-sessions__plain miadi-press" disabled={batch !== null} onClick={() => setStep(id, null)}>Not now</button>
                    </div>
                  </>
                )}
                {step.kind === "starting" && <p><Hourglass {...ICON} /> Starting <code>{step.plan.launch_alias}</code> in <code>{step.plan.tmux_session}</code>. Tide watches its pane until the agent runs, up to 45 seconds…</p>}
                {step.kind === "back" && (
                  <p>
                    {step.plan.executed ? "Back" : "Already running"} in <code>{step.plan.tmux_session}</code>
                    {step.plan.pane_id ? <>, pane <code>{step.plan.pane_id}</code></> : null}.{" "}
                    {step.plan.came_back === "unconfirmed"
                      ? "Tide did not see its agent running within 45 seconds: open its pane to look."
                      : "Its agent runs and reads the conversation where it stopped."}
                  </p>
                )}
                {step.kind === "failed" && (
                  <>
                    <p>Not restored: {step.error}</p>
                    {step.screen && <pre className="tide-place__screen">{step.screen}</pre>}
                    <div className="tide-place__choices">
                      <button type="button" className="tide-sessions__plain miadi-press" onClick={() => void plan(id)}>Ask again</button>
                      <button type="button" className="tide-sessions__plain miadi-press" onClick={() => setStep(id, null)}>Close</button>
                    </div>
                  </>
                )}
              </div>
            )}

            {isOpen && (
              <div className="tide-place__unfold">
                <SessionContentView sessionId={id} />
                <dl className="tide-place__facts">
                  <dt>session</dt>
                  <dd><button type="button" className="tide-place__copy" onClick={() => void copyText(id)} title="Copy the session id">{id}</button></dd>
                  {c.name && c.name !== p.key && (<><dt>name</dt><dd>{c.name}</dd></>)}
                  <dt>how it stopped</dt><dd>{p.state === "running" ? `running in ${p.running_pane ?? "a pane"}` : howItEnded(c)}</dd>
                  <dt>last active</dt><dd>{c.last_seen ? `${ago(c.last_seen, now)} · ${c.last_seen}` : "unknown"}</dd>
                  <dt>started</dt><dd>{c.first_seen ?? "unknown"}</dd>
                  {c.cwd && (<><dt>folder</dt><dd>{c.cwd}</dd></>)}
                  {c.launch_alias && (<><dt>launched with</dt><dd>{c.launch_alias}</dd></>)}
                  {c.episode && (<><dt>episode</dt><dd>{c.episode}</dd></>)}
                  {c.team && (<><dt>team</dt><dd>{c.team}</dd></>)}
                  <dt>tmux</dt><dd>{p.tmux_session ? `${p.tmux_session} · ${p.tmux_open ? "open now" : "closed"}` : "never ran in tmux"}</dd>
                </dl>
                {p.earlier_count > 0 && (
                  <div className="tide-place__earlier">
                    <h4><History {...ICON} size={13} /> {p.earlier_count} earlier {p.earlier_count === 1 ? "session" : "sessions"} here</h4>
                    {old === "reading" && <div className="tide-sessions__note tide-sessions__note--muted">Reading…</div>}
                    {typeof old === "string" && old !== "reading" && <div className="tide-sessions__error">{old}</div>}
                    {Array.isArray(old) && old.slice(0, 12).map(e => {
                      const st = steps[e.session_id]
                      return (
                        <div key={e.session_id} className="tide-place__old">
                          <span>{e.session_id.slice(0, 8)} · {ago(e.last_seen, now)} · {e.ended ? (e.end_source === "prompt_input_exit" ? "/exit" : e.end_source ?? "ended") : "cut"}{st?.kind === "back" ? " · back" : st?.kind === "failed" ? ` · ${st.error}` : ""}</span>
                          {st?.kind === "planned" ? (
                            <button type="button" className="tide-sessions__go miadi-press" onClick={() => void run(st.plan)}><Play {...ICON} fill="currentColor" />Restore now</button>
                          ) : (
                            <button type="button" className="tide-sessions__plain miadi-press" disabled={st?.kind === "planning" || st?.kind === "starting" || st?.kind === "back"} onClick={() => void plan(e.session_id)} title="See where and how this one comes back">
                              <RotateCcw {...ICON} />Restore this one
                            </button>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}

      {places.length > shown && (
        <button type="button" className="tide-sessions__plain tide-sessions__more miadi-press" onClick={() => setShown(n => n + SHOWN)}>
          Show {Math.min(SHOWN, places.length - shown)} more of {places.length - shown}
        </button>
      )}

      {counts && counts.shells_only > 0 && (
        <div className="tide-sessions__note tide-sessions__note--muted">
          {counts.shells_only} open tmux {counts.shells_only === 1 ? "session holds" : "sessions hold"} only shells: no agent was ever recorded there.
        </div>
      )}

      {(picked.size > 0 || batch) && (
        <div className="tide-sessions__batch" role="status">
          <span>
            {batch ? `Restoring ${Math.min(batch.done + 1, batch.of)} of ${batch.of}, one at a time…` : `${picked.size} chosen. Each one is planned, then started, one at a time.`}
          </span>
          {batch ? (
            <button type="button" className="tide-sessions__plain miadi-press" onClick={() => { stopBatch.current = true }}>
              <CircleStop {...ICON} />Stop after this one
            </button>
          ) : (
            <>
              <button type="button" className="tide-sessions__plain miadi-press" onClick={() => setPicked(new Set())}>Clear</button>
              <button type="button" className="tide-sessions__go miadi-press" onClick={() => void restorePicked()}>
                <Play {...ICON} fill="currentColor" />Restore {picked.size}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
