"use client"

/**
 * "Drafts being prepared" on /tide (jgwill/Miadi#691, Episode 548 S2 and H3).
 *
 * Lists the drafts tide holds, as GET /api/tide/drafts projects them for this
 * reader, and lets their author withdraw one, or flag one ready to be sent at a
 * moment (in 1 h, in 4 h, at a time, or judged) and take the flag back (R1). It
 * never shows a draft's words and has no Send: the flag is the person's consent,
 * and tide sends at the moment only when nobody has the pane in front of them (R2).
 * Addresses are drawn by @miadi/reference-ui, resolved as the reader through
 * /api/chronicle/resolve, as components/ceremony/turn-text.tsx does.
 */

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { LoaderCircle, ScrollText, TriangleAlert, X } from "lucide-react"
import { createRemoteResolver, referenceKey, viewFromAnswer, type ReferenceView } from "@miadi/reference-ui"
import { Reference, type LinkLike } from "@miadi/reference-ui/react"
import { canFlagReady, changedAgo, nextMoment, windowWords, type DraftCard, type DraftListing } from "@/lib/tide-drafts"

const AppLink = Link as unknown as LinkLike

type Answer = DraftListing & { withdraw: boolean; ready?: boolean; words?: boolean }

export const DRAFTS_CARD_CSS = `
.tide-drafts { margin-bottom: 16px; border: 1px solid #2a2a2a; border-radius: 10px; background: #121212; }
.tide-drafts__head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 12px; }
.tide-drafts__open { display: inline-flex; align-items: baseline; gap: 8px; background: none; border: 0; padding: 0; cursor: pointer; text-align: left; }
.tide-drafts__title { font-family: monospace; font-size: 12px; color: #d4a843; }
.tide-drafts__count { font-family: monospace; font-size: 11px; color: #959595; }
.tide-drafts__spacer { flex: 1; }
.tide-drafts__toggle { display: inline-flex; align-items: center; gap: 4px; font-family: monospace; font-size: 11px; color: #959595; cursor: pointer; }
.tide-drafts__btn { background: #1a1a1a; color: #d8d0c0; border: 1px solid #333; border-radius: 6px; padding: 3px 9px; font-family: monospace; font-size: 11px; cursor: pointer; }
.tide-drafts__btn:disabled { opacity: 0.6; cursor: default; }
.tide-drafts__btn--danger { color: #f0a0a0; border-color: #5a2a2a; }
.tide-drafts__body { padding: 0 12px 10px; display: flex; flex-direction: column; gap: 8px; }
.tide-drafts__note { font-family: monospace; font-size: 11px; color: #959595; padding: 2px 0; }
.tide-drafts__error { font-family: monospace; font-size: 11px; color: #ef4444; }
.tide-draft { border: 1px solid #222; border-radius: 8px; padding: 8px 10px; background: #0e0e0e; display: flex; flex-direction: column; gap: 6px; }
.tide-draft__line { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 10px; font-family: monospace; font-size: 12px; color: #d8d0c0; min-width: 0; }
.tide-draft__state { color: #0e0e0e; background: #d4a843; border-radius: 4px; padding: 0 6px; font-size: 11px; }
.tide-draft__state--ready { background: #6fbf73; }
.tide-draft__team { color: #d4a843; }
.tide-draft__moment { font-family: monospace; font-size: 12px; color: #9fd8a2; }
.tide-draft__at { display: inline-flex; gap: 4px; align-items: center; }
.tide-drafts__icon { display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; padding: 0; color: #d0d0d0; border: 1px solid #404040; border-radius: 8px; cursor: pointer; }
.tide-drafts__icon[aria-expanded="true"] { color: #d4a843; border-color: #d4a843; }
.tide-draft__withdraw .tide-drafts__btn, .tide-draft__withdraw .tide-draft__time, .tide-draft__withdraw .tide-draft__reason { min-height: 34px; box-sizing: border-box; }
.tide-draft__withdraw .tide-drafts__btn { display: inline-flex; align-items: center; }
.tide-draft__words-end { display: flex; justify-content: flex-end; }
.tide-draft[data-words-open="true"] { border-color: #d4a843; }
.tide-draft__words { border-radius: 6px; background: #151515; padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; }
.tide-draft__words-facts { font-family: monospace; font-size: 11px; color: #959595; display: flex; flex-wrap: wrap; align-items: center; }
.tide-draft__words-facts > span:first-child { display: inline-flex; align-items: center; gap: 6px; }
.tide-draft__words-text { margin: 0; display: grid; grid-template-columns: max-content minmax(0, 1fr); column-gap: 10px; font-family: monospace; font-size: 12px; line-height: 1.5; color: #f9f9f9; }
.tide-draft__words-n { color: #959595; text-align: right; user-select: none; -webkit-user-select: none; }
.tide-draft__words-line { white-space: pre-wrap; overflow-wrap: anywhere; min-width: 0; min-height: 1.5em; }
.tide-draft__words-error { font-family: monospace; font-size: 11px; color: #ff7b72; display: flex; align-items: center; gap: 6px; }
.tide-draft__time { background: #1a1a1a; color: #f0f0f0; border: 1px solid #333; border-radius: 6px; padding: 2px 6px; font-family: monospace; font-size: 12px; color-scheme: dark; }
.tide-drafts__btn--ready { color: #9fd8a2; border-color: #2a4a2c; }
.tide-draft__target { overflow-wrap: anywhere; }
.tide-draft__meta { color: #959595; font-size: 11px; }
.tide-draft__labels { display: flex; flex-wrap: wrap; gap: 4px 6px; align-items: center; font-size: 11px; }
.tide-draft__chip { font-family: monospace; font-size: 11px; color: #c8c0b0; border: 1px solid #333; border-radius: 999px; padding: 1px 8px; overflow-wrap: anywhere; text-decoration: none; }
a.tide-draft__chip:hover { border-color: #d4a843; }
.tide-draft__withdraw { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.tide-draft__reason { flex: 1 1 220px; min-width: 0; background: #1a1a1a; color: #f0f0f0; border: 1px solid #333; border-radius: 6px; padding: 4px 8px; font-family: monospace; font-size: 12px; }
@media (max-width: 760px) {
  .tide-drafts { margin-bottom: 10px; }
  .tide-drafts__btn { padding: 6px 10px; }
}
`

const ISSUE = /^([\w.-]+)\/([\w.-]+)#(\d+)$/

function Chip({ text, href }: { text: string; href?: string }) {
  return href ? (
    <a className="tide-draft__chip" href={href} target="_blank" rel="noreferrer">
      {text}
    </a>
  ) : (
    <span className="tide-draft__chip">{text}</span>
  )
}

function Labels({ card, views }: { card: DraftCard; views: ReadonlyMap<string, ReferenceView> }) {
  const { addresses = [], issues = [], packages = [], repositories = [], paths = [] } = card.labels
  // A repository an issue already names is not drawn twice.
  const issueRepos = new Set(issues.map((i) => i.split("#")[0]))
  const repos = repositories.filter((r) => !issueRepos.has(r))
  if (!addresses.length && !issues.length && !packages.length && !repos.length && !paths.length) return null
  return (
    <div className="tide-draft__labels">
      {addresses.map((a) => {
        const view = views.get(referenceKey(a))
        return view ? (
          <Reference key={a} view={view} LinkComponent={AppLink} />
        ) : (
          <Chip key={a} text={a} />
        )
      })}
      {issues.map((i) => {
        const m = ISSUE.exec(i)
        return <Chip key={i} text={i} href={m ? `https://github.com/${m[1]}/${m[2]}/issues/${m[3]}` : undefined} />
      })}
      {repos.map((r) => (
        <Chip key={r} text={r} href={`https://github.com/${r}`} />
      ))}
      {packages.map((p) => (
        <Chip key={p} text={p} />
      ))}
      {paths.map((p) => (
        <Chip key={p} text={p} />
      ))}
    </div>
  )
}

/** A ready draft's moment in the reader's clock: "15:00" today, "Sat 15:00" another day. */
function momentWords(iso: string): string {
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return iso
  const time = at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  return at.toDateString() === new Date().toDateString()
    ? time
    : `${at.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })} ${time}`
}

/** "sends at 15:00", or "judged": when a ready draft goes. */
function readyWords(card: DraftCard): string {
  if (card.send_at) return `sends at ${momentWords(card.send_at)}`
  return card.scheduler === "judged" ? "judged: a scheduler chooses the moment" : "ready"
}

type Mode = null | "withdraw" | "ready"

function Draft({
  card,
  views,
  canWithdraw,
  canReady,
  canRead,
  onChanged,
}: {
  card: DraftCard
  views: ReadonlyMap<string, ReferenceView>
  canWithdraw: boolean
  canReady: boolean
  canRead: boolean
  onChanged: (id: string, notice: string, gone: boolean) => void
}) {
  const [mode, setMode] = useState<Mode>(null)
  const [wordsOpen, setWordsOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [time, setTime] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  /** One draft act: POST it, then say what changed. The route answers `error` on a refusal. */
  async function act(verb: "withdraw" | "ready" | "unready", body: unknown, done: (answer: Record<string, unknown>) => void) {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/tide/drafts/${encodeURIComponent(card.id)}/${verb}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      })
      const answer = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(answer?.error || answer?.message || `${verb} answered ${res.status}`)
        return
      }
      setMode(null)
      done(answer)
    } catch (err) {
      setError(err instanceof Error ? err.message : `${verb} failed`)
    } finally {
      setBusy(false)
    }
  }

  const short = card.id.slice(0, 8)
  const withdraw = () =>
    act("withdraw", reason.trim() ? { reason: reason.trim() } : {}, () =>
      onChanged(card.id, `Draft ${short} withdrawn. A restore will not type it back.`, true),
    )
  const ready = (when: { in: string } | { at: string } | { judged: true }) =>
    act("ready", when, (answer) => {
      const moment = typeof answer.send_at === "string" ? `sends at ${momentWords(answer.send_at)}` : "a scheduler chooses the moment"
      onChanged(card.id, `Draft ${short} is ready: ${moment}. Tide sends it only if nobody has the pane in front of them.`, false)
    })
  const readyAt = () => {
    const at = nextMoment(time)
    if (!at) {
      setError("choose a time, as 15:00")
      return
    }
    void ready({ at })
  }
  const unready = () => act("unready", {}, () => onChanged(card.id, `Draft ${short} is no longer ready. It stays at its prompt, unsent.`, false))

  const ago = changedAgo(card.changed_at)
  const isReady = card.state === "ready"
  const window = windowWords(card.window_seconds)
  return (
    <div className="tide-draft" data-draft={card.id} data-words-open={canRead && wordsOpen ? "true" : undefined}>
      <div className="tide-draft__line">
        <span className={isReady ? "tide-draft__state tide-draft__state--ready" : "tide-draft__state"}>{card.state}</span>
        {card.kind === "mctgo" ? (
          <>
            {card.team && <span className="tide-draft__team">{card.team}</span>}
            {card.target_session && <span className="tide-draft__target">→ {card.target_session}</span>}
          </>
        ) : (
          <span className="tide-draft__target">shell · {card.pane || "a shell prompt"}</span>
        )}
        <span className="tide-draft__meta">
          v{card.version}
          {ago && ` · changed ${ago}`}
          {card.session_short && ` · session ${card.session_short}`}
          {card.reason && ` · ${card.reason}`}
        </span>
      </div>
      {isReady && (
        <div className="tide-draft__moment" data-ready={card.send_at ?? card.scheduler ?? ""}>
          {readyWords(card)}
          {window && <span className="tide-draft__meta"> · window {window}</span>}
        </div>
      )}
      <Labels card={card} views={views} />
      {(canWithdraw || canReady || canRead) && (
        <div className="tide-draft__withdraw">
          {canRead && (
            <button
              type="button"
              className="tide-drafts__icon miadi-press"
              aria-expanded={wordsOpen}
              aria-controls={`draft-words-${card.id}`}
              aria-label={wordsOpen ? `Close the words of draft ${short}` : `Read the words of draft ${short}`}
              title={wordsOpen ? "Close the words" : "Read the words: you wrote this draft"}
              onClick={() => setWordsOpen((v) => !v)}
            >
              <ScrollText size={16} strokeWidth={1.9} aria-hidden="true" style={{ flex: "0 0 auto" }} />
            </button>
          )}
          {mode === "withdraw" ? (
            <>
              <input
                className="tide-draft__reason"
                value={reason}
                maxLength={400}
                placeholder="why it will not be sent (optional)"
                aria-label={`Reason for withdrawing draft ${card.id}`}
                onChange={(e) => setReason(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !busy) void withdraw()
                  if (e.key === "Escape") setMode(null)
                }}
                autoFocus
              />
              <button className="tide-drafts__btn tide-drafts__btn--danger" disabled={busy} onClick={() => void withdraw()}>
                {busy ? "…" : "Withdraw draft"}
              </button>
              <button className="tide-drafts__btn" disabled={busy} onClick={() => setMode(null)}>
                Keep it
              </button>
            </>
          ) : mode === "ready" ? (
            <>
              <span className="tide-draft__meta">send</span>
              <button className="tide-drafts__btn" disabled={busy} onClick={() => void ready({ in: "1h" })}>in 1 h</button>
              <button className="tide-drafts__btn" disabled={busy} onClick={() => void ready({ in: "4h" })}>in 4 h</button>
              <span className="tide-draft__at">
                <input
                  type="time"
                  className="tide-draft__time"
                  value={time}
                  aria-label={`Time to send draft ${card.id}`}
                  onChange={(e) => setTime(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !busy) readyAt()
                    if (e.key === "Escape") setMode(null)
                  }}
                />
                <button className="tide-drafts__btn" disabled={busy || !time} onClick={readyAt}>at this time</button>
              </span>
              <button
                className="tide-drafts__btn"
                disabled={busy}
                title="A scheduler seat chooses the moment. None runs yet, so a judged draft waits."
                onClick={() => void ready({ judged: true })}
              >
                judged
              </button>
              <button className="tide-drafts__btn" disabled={busy} onClick={() => setMode(null)}>Cancel</button>
            </>
          ) : (
            <>
              {canReady && canFlagReady(card) && (
                <button className="tide-drafts__btn tide-drafts__btn--ready" onClick={() => setMode("ready")}>
                  Ready…
                </button>
              )}
              {canReady && isReady && (
                <button className="tide-drafts__btn" disabled={busy} onClick={() => void unready()}>
                  {busy ? "…" : "Not ready"}
                </button>
              )}
              {canWithdraw && (
                <button className="tide-drafts__btn tide-drafts__btn--danger" onClick={() => setMode("withdraw")}>
                  Withdraw
                </button>
              )}
            </>
          )}
        </div>
      )}
      {canRead && wordsOpen && <DraftWords id={card.id} version={card.version} onClose={() => setWordsOpen(false)} />}
      {error && <div className="tide-drafts__error">{error}</div>}
    </div>
  )
}

/**
 * The words of one draft, for its author (Episode 548 PT1). Read from
 * /api/tide/drafts/<id>/words when opened and again when the draft has a newer
 * version; closing unmounts this and drops them. Never cached, never sent anywhere.
 */
function DraftWords({ id, version, onClose }: { id: string; version: number; onClose: () => void }) {
  const [state, setState] = useState<{ text: string; version: number } | { error: string } | null>(null)
  useEffect(() => {
    let live = true
    setState(null)
    fetch(`/api/tide/drafts/${encodeURIComponent(id)}/words`, { cache: "no-store" })
      .then(async (res) => {
        const body = await res.json().catch(() => ({}))
        if (!live) return
        if (!res.ok || typeof body?.text !== "string") setState({ error: body?.error || `the words answered ${res.status}` })
        else setState({ text: body.text, version: typeof body.version === "number" ? body.version : version })
      })
      .catch((err) => live && setState({ error: err instanceof Error ? err.message : "the words could not be read" }))
    return () => {
      live = false
    }
  }, [id, version])

  const lines = state && "text" in state ? state.text.split("\n") : []
  return (
    <div className="tide-draft__words" id={`draft-words-${id}`} data-draft-words={id}>
      {state === null ? (
        <div className="tide-draft__words-facts">
          <LoaderCircle size={14} strokeWidth={1.9} aria-hidden="true" className="animate-spin motion-reduce:animate-none" style={{ flex: "0 0 auto" }} />
          reading the words
        </div>
      ) : "error" in state ? (
        <div className="tide-draft__words-error" role="status">
          <TriangleAlert size={14} strokeWidth={1.9} aria-hidden="true" style={{ flex: "0 0 auto" }} />
          {state.error}
        </div>
      ) : (
        <>
          <div className="tide-draft__words-facts miadi-facts">
            <span>
              <ScrollText size={14} strokeWidth={1.9} aria-hidden="true" style={{ flex: "0 0 auto" }} />
              your words
            </span>
            <span>v{state.version}</span>
            <span>{lines.length} {lines.length === 1 ? "line" : "lines"}</span>
            <span>{state.text.length} chars</span>
          </div>
          {/* Whole, never capped: the author reads every line tide would send. A number
              starts each line the author typed, so a wrap is never mistaken for a newline. */}
          <div className="tide-draft__words-text" role="region" aria-label={`The words of draft ${id.slice(0, 8)}`}>
            {lines.map((line, i) => (
              <Fragment key={i}>
                <span className="tide-draft__words-n" aria-hidden="true">{i + 1}</span>
                <span className="tide-draft__words-line">{line}</span>
              </Fragment>
            ))}
          </div>
          {/* The end of a long draft is far from its row: close it here too. */}
          <div className="tide-draft__words-end">
            <button
              type="button"
              className="tide-drafts__icon miadi-press"
              aria-controls={`draft-words-${id}`}
              aria-label={`Close the words of draft ${id.slice(0, 8)}`}
              title="Close the words"
              onClick={onClose}
            >
              <X size={16} strokeWidth={1.9} aria-hidden="true" style={{ flex: "0 0 auto" }} />
            </button>
          </div>
        </>
      )}
    </div>
  )
}

export function DraftsCard() {
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [shell, setShell] = useState(false)
  const [open, setOpen] = useState(true)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [views, setViews] = useState<ReadonlyMap<string, ReferenceView>>(() => new Map())
  // Each address is asked once; one that resolves to nothing stays a plain chip.
  const asked = useRef(new Set<string>())

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/tide/drafts${shell ? "?shell=1" : ""}`, { cache: "no-store" })
      const body = await res.json().catch(() => null)
      if (!res.ok || !body || !Array.isArray(body.drafts)) {
        setError(body?.error || body?.message || `drafts answered ${res.status}`)
        return
      }
      setAnswer(body as Answer)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "drafts could not be read")
    } finally {
      setLoading(false)
    }
  }, [shell])

  useEffect(() => {
    void load()
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load()
    }, 60_000)
    return () => clearInterval(timer)
  }, [load])

  const addresses = useMemo(
    () => [...new Set((answer?.drafts ?? []).flatMap((d) => d.labels.addresses ?? []))],
    [answer],
  )
  useEffect(() => {
    const missing = addresses.filter((a) => !asked.current.has(referenceKey(a)))
    if (missing.length === 0) return
    for (const a of missing) asked.current.add(referenceKey(a))
    // Not cancelled by the next listing: an address is asked once, so its answer is always kept.
    const resolve = createRemoteResolver({ origin: window.location.origin })
    void Promise.all(missing.map(async (a) => [referenceKey(a), viewFromAnswer(a, await resolve(a))] as const)).then((pairs) => {
      setViews((prev) => {
        const next = new Map(prev)
        for (const [key, view] of pairs) if (view) next.set(key, view)
        return next
      })
    })
  }, [addresses])

  const onChanged = (id: string, said: string, gone: boolean) => {
    if (gone) setAnswer((prev) => (prev ? { ...prev, drafts: prev.drafts.filter((d) => d.id !== id) } : prev))
    setNotice(said)
    void load()
  }

  const drafts = answer?.drafts ?? []
  const sessions = drafts.filter((d) => d.kind === "mctgo").length
  return (
    <section className="tide-drafts" aria-label="Drafts being prepared">
      <div className="tide-drafts__head">
        <button type="button" className="tide-drafts__open" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          <span aria-hidden="true" className="tide-drafts__count">{open ? "▾" : "▸"}</span>
          <span className="tide-drafts__title">Drafts being prepared</span>
          <span className="tide-drafts__count">
            {answer ? `${sessions} session${sessions === 1 ? "" : "s"}` : loading ? "…" : ""}
            {answer?.shell ? ` · ${drafts.length - sessions} shell` : ""}
          </span>
        </button>
        <span className="tide-drafts__spacer" />
        {answer?.reach === "author" && (answer.shell_count ?? 0) > 0 && (
          <label className="tide-drafts__toggle">
            <input type="checkbox" checked={shell} onChange={(e) => setShell(e.target.checked)} />
            shell drafts ({answer.shell_count})
          </label>
        )}
        <button
          type="button"
          className="tide-drafts__btn"
          onClick={() => void load()}
          disabled={loading}
          aria-label="Read the drafts again"
          title="Read the drafts again"
        >
          {loading ? "…" : "↻"}
        </button>
      </div>
      {open && (
        <div className="tide-drafts__body">
          {error && <div className="tide-drafts__error">{error}</div>}
          {notice && <div className="tide-drafts__note" role="status">{notice}</div>}
          {answer && drafts.length === 0 && <div className="tide-drafts__note">No drafts being prepared.</div>}
          {drafts.map((card) => (
            <Draft
              key={card.id}
              card={card}
              views={views}
              canWithdraw={answer?.withdraw === true}
              canReady={answer?.ready === true}
              canRead={answer?.words === true}
              onChanged={onChanged}
            />
          ))}
        </div>
      )}
    </section>
  )
}
