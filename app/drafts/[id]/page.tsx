"use client"

/**
 * One draft, as the reader its author showed it to sees it (jgwill/Miadi#1023; Episode 548,
 * pre-session-draft-audience.md, the observer W3).
 *
 * The page shows the draft by its relations: its state, its team, the session it would
 * start, and the addresses, capabilities and packages it touches, limited to what this
 * person can open (GET /api/tide/drafts/<id>/reader). It never shows the draft's words.
 * The reader may ask what the draft implies: the plan of that question unfolds first,
 * then Ask sends it (POST /api/tide/drafts/<id>/implication). The answer is wording
 * about the draft and appears here. Read again every minute, so a new version, a
 * withdrawal or an answer shows without a second delivery.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import {
  AlarmClock,
  ArrowUpRight,
  Ban,
  ChevronDown,
  ChevronUp,
  CircleCheck,
  CircleDashed,
  CircleEllipsis,
  CircleSlash,
  Eye,
  Gavel,
  LoaderCircle,
  Lock,
  LogIn,
  MessageCircleQuestion,
  MessageSquareText,
  RefreshCw,
  RotateCw,
  Send,
  SquareTerminal,
  TriangleAlert,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react"
import { createRemoteResolver, referenceKey, viewFromAnswer, type ReferenceView } from "@miadi/reference-ui"
import { Reference, type LinkLike } from "@miadi/reference-ui/react"
import { FONT_MONO, FONT_SANS, PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { changedAgo, cockpitSessionHref } from "@/lib/tide-drafts"
import type { ReaderDraft, ReaderRequest } from "@/lib/tide-draft-readers"

const AppLink = Link as unknown as LinkLike

type Answer = { draft: ReaderDraft; request: ReaderRequest | null; may_ask: boolean; preview: boolean }
type Loaded = { answer: Answer } | { refused: "sign in" | "not shown" } | { error: string }

const ICON = { size: 16, strokeWidth: 1.9, "aria-hidden": true, style: { flex: "0 0 auto" } } as const
const WARN = "#ff7b72"

const CSS = `
.draft-reader { min-height: 100dvh; background: ${PALETTE.bg}; color: ${PALETTE.text}; font-family: ${FONT_SANS}; padding: 20px 16px 40px; }
.draft-reader__column { max-width: 720px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; }
.draft-reader__head { display: flex; align-items: center; gap: 8px; min-height: 34px; }
.draft-reader__title { flex: 1 1 auto; min-width: 0; margin: 0; font-size: 17px; font-weight: 700; color: ${PALETTE.text}; }
.draft-reader__icon { display: inline-flex; flex: 0 0 auto; align-items: center; justify-content: center; width: 34px; height: 34px; padding: 0; color: ${PALETTE.textDim}; border: 1px solid ${PALETTE.border}; border-radius: 8px; }
.draft-reader__icon[aria-expanded="true"] { color: ${PALETTE.accent}; border-color: ${PALETTE.accent}; }
.draft-reader__card { background: ${PALETTE.card}; border: 1px solid ${PALETTE.border}; border-radius: 10px; padding: 15px; display: flex; flex-direction: column; gap: 10px; }
.draft-reader__label { display: flex; align-items: center; gap: 7px; font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: ${PALETTE.faint}; }
.draft-reader__row { display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0; min-height: 40px; box-sizing: border-box; padding: 3px 3px 3px 10px; border: 1px solid ${PALETTE.borderMid}; border-radius: 10px; color: inherit; font: inherit; text-align: left; }
a.draft-reader__row { text-decoration: none; }
/* The question and its plan, in one border that turns gold while the plan is open. */
.draft-reader__group { border: 1px solid ${PALETTE.borderMid}; border-radius: 10px; overflow: hidden; }
.draft-reader__group[data-open="true"] { border-color: ${PALETTE.accent}; }
.draft-reader__group > .draft-reader__row { border: 0; border-radius: 0; }
.draft-reader__plan { display: flex; flex-direction: column; gap: 8px; padding: 10px 10px 12px; border-top: 1px solid ${PALETTE.border}; background: ${PALETTE.bg}; }
.draft-reader__act { flex: 1 1 auto; min-width: 0; font-size: 13.5px; color: ${PALETTE.text}; padding: 6px 0; }
.draft-reader__go-mark { display: inline-flex; flex: 0 0 auto; align-items: center; justify-content: center; width: 34px; height: 34px; color: ${PALETTE.accent}; }
.draft-reader__team { flex: 0 0 auto; font-family: ${FONT_MONO}; font-size: 12px; color: ${PALETTE.textDim}; }
.draft-reader__session { flex: 1 1 auto; min-width: 0; font-family: ${FONT_MONO}; font-size: 13px; color: ${PALETTE.text}; overflow-wrap: anywhere; padding: 4px 0; }
.draft-reader__said { flex: 1 1 auto; min-width: 0; font-size: 13px; line-height: 1.45; color: ${PALETTE.textDim}; padding: 6px 0; }
.draft-reader__gold { flex: 1 1 auto; min-width: 0; font-size: 13px; color: ${PALETTE.accent}; }
.draft-reader__facts { font-family: ${FONT_MONO}; font-size: 11.5px; color: ${PALETTE.faint}; overflow-wrap: anywhere; }
/* A fact stays whole: a line breaks between facts, never inside one. */
.draft-reader__facts > span { display: inline-block; }
.draft-reader__chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.draft-reader__chip { display: inline-flex; align-items: center; min-height: 34px; box-sizing: border-box; font-family: ${FONT_MONO}; font-size: 11.5px; line-height: 1.3; color: ${PALETTE.textDim}; border: 1px solid ${PALETTE.border}; border-radius: 12px; padding: 5px 12px; overflow-wrap: anywhere; }
/* An address that opens: a touch target (reference-ui draws its chip 22px tall), in the page's one
   accent, with corners and padding that hold two lines at 400px. */
.draft-reader__chips a.mr-ref { --mr-accent: ${PALETTE.accent}; min-height: 34px; box-sizing: border-box; padding: 5px 12px; max-width: 100%; border-radius: 12px; line-height: 1.3; }
.draft-reader__kind { font-size: 11.5px; color: ${PALETTE.faint}; }
.draft-reader__fact { display: grid; grid-template-columns: 18px minmax(0, 1fr); column-gap: 8px; align-items: start; font-size: 13px; line-height: 1.45; color: ${PALETTE.textDim}; }
.draft-reader__fact > svg { margin-top: 2px; color: ${PALETTE.faint}; }
.draft-reader__fact[data-warn="true"], .draft-reader__fact[data-warn="true"] > svg { color: ${WARN}; }
.draft-reader__choices { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.draft-reader__go { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 14px; border: 1px solid ${PALETTE.accent}; border-radius: 9px; background: ${PALETTE.accent}; color: ${PALETTE.bg}; font-family: inherit; font-size: 13px; font-weight: 700; }
.draft-reader__go:hover:not(:disabled) { background: ${PALETTE.accentHover}; }
.draft-reader__wording { margin: 0; padding: 10px 12px; border-radius: 8px; border: 1px solid ${PALETTE.borderSubtle}; background: ${PALETTE.bg}; font-size: 14px; line-height: 1.55; color: ${PALETTE.text}; white-space: pre-wrap; overflow-wrap: anywhere; }
.draft-reader__spin { animation: draft-reader-spin 1s linear infinite; }
@keyframes draft-reader-spin { to { transform: rotate(360deg) } }
@media (prefers-reduced-motion: reduce) { .draft-reader__spin { animation: none } }
`

/** A draft's state as a glyph: it waits, is armed to start, has gone, or was taken back. */
const STATE_GLYPH: Record<string, { icon: LucideIcon; color: string; words: string }> = {
  ready: { icon: AlarmClock, color: PALETTE.accent, words: "ready to start" },
  launching: { icon: LoaderCircle, color: PALETTE.textDim, words: "sent: its session is starting" },
  sent: { icon: CircleCheck, color: PALETTE.textDim, words: "sent" },
  // tide.draft.started: the session it names runs an agent (jgwill/Miadi#1080).
  started: { icon: CircleCheck, color: PALETTE.textDim, words: "sent: it became its session" },
  withdrawn: { icon: Ban, color: PALETTE.faint, words: "withdrawn by its author" },
  cleared: { icon: Ban, color: PALETTE.faint, words: "set down, not sent" },
  abandoned: { icon: Ban, color: PALETTE.faint, words: "set down, not sent" },
  expired: { icon: Ban, color: PALETTE.faint, words: "set down, not sent" },
}
const stateGlyph = (state: string) => STATE_GLYPH[state] ?? { icon: CircleDashed, color: PALETTE.faint, words: "being written" }

/** When a ready draft starts, in the reader's clock. */
function momentWords(draft: ReaderDraft): string | null {
  if (draft.state !== "ready") return null
  if (!draft.send_at) return draft.scheduler === "judged" ? "the factory chooses the moment" : null
  const at = new Date(draft.send_at)
  if (Number.isNaN(at.getTime())) return null
  const time = at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  return `starts at ${at.toDateString() === new Date().toDateString() ? time : `${at.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })} ${time}`}`
}

const REQUEST_GLYPH: Record<ReaderRequest["state"], { icon: LucideIcon; color: string }> = {
  asked: { icon: CircleDashed, color: PALETTE.faint },
  approved: { icon: CircleEllipsis, color: PALETTE.textDim },
  declined: { icon: CircleSlash, color: PALETTE.faint },
  answered: { icon: CircleCheck, color: PALETTE.textDim },
}

function requestWords(request: ReaderRequest): string {
  const ago = changedAgo(request.asked_at)
  if (request.state === "asked") return `You asked ${ago}. Your question waits on the author's side.`
  if (request.state === "approved") return `You asked ${ago}. Your question was taken. Its answer is not written yet.`
  if (request.state === "declined") return `You asked ${ago}. The author's side did not take this question.`
  return `You asked ${ago}. The answer, ${changedAgo(request.answered_at ?? null)}:`
}

export default function DraftReaderPage() {
  const params = useParams<{ id: string }>()
  const id = typeof params?.id === "string" ? params.id : ""
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [reading, setReading] = useState(false)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [views, setViews] = useState<ReadonlyMap<string, ReferenceView>>(() => new Map())
  const resolved = useRef(new Set<string>())

  const load = useCallback(async () => {
    if (!id) return
    setReading(true)
    try {
      const res = await fetch(`/api/tide/drafts/${encodeURIComponent(id)}/reader`, { cache: "no-store", credentials: "include" })
      const body = await res.json().catch(() => null)
      if (res.status === 401) setLoaded({ refused: "sign in" })
      else if (res.status === 404) setLoaded({ refused: "not shown" })
      else if (!res.ok || !body?.draft) setLoaded({ error: body?.error || body?.message || `the draft answered ${res.status}` })
      else setLoaded({ answer: body as Answer })
    } catch (err) {
      setLoaded({ error: err instanceof Error ? err.message : "the draft could not be read" })
    } finally {
      setReading(false)
    }
  }, [id])

  useEffect(() => {
    void load()
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load()
    }, 60_000)
    return () => clearInterval(timer)
  }, [load])

  const answer = loaded && "answer" in loaded ? loaded.answer : null
  const draft = answer?.draft ?? null
  const linked = useMemo(() => [...(draft?.labels.addresses ?? []), ...(draft?.labels.capabilities ?? [])], [draft])
  // Each address is asked once, as this reader; one that resolves to nothing stays a plain chip.
  useEffect(() => {
    const missing = linked.filter((a) => !resolved.current.has(referenceKey(a)))
    if (missing.length === 0) return
    for (const a of missing) resolved.current.add(referenceKey(a))
    const resolve = createRemoteResolver({ origin: window.location.origin })
    void Promise.all(missing.map(async (a) => [referenceKey(a), viewFromAnswer(a, await resolve(a))] as const)).then((pairs) => {
      setViews((prev) => {
        const next = new Map(prev)
        for (const [key, view] of pairs) if (view) next.set(key, view)
        return next
      })
    })
  }, [linked])

  async function ask() {
    setBusy(true)
    setProblem(null)
    try {
      const res = await fetch(`/api/tide/drafts/${encodeURIComponent(id)}/implication`, { method: "POST", credentials: "include" })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setProblem(body?.error || body?.message || `the question answered ${res.status}`)
        return
      }
      setAsking(false)
      await load()
    } catch (err) {
      setProblem(err instanceof Error ? err.message : "the question could not be sent")
    } finally {
      setBusy(false)
    }
  }

  const glyph = draft ? stateGlyph(draft.state) : null
  const Glyph = glyph?.icon
  const moment = draft ? momentWords(draft) : null
  const request = answer?.request ?? null
  const RequestGlyph = request ? REQUEST_GLYPH[request.state].icon : null
  const chips = draft ? linked.length + (draft.labels.packages?.length ?? 0) : 0
  // The answer was written about another version than the draft is at now.
  const stale = Boolean(draft?.preparing && request?.state === "answered" && typeof request.about_version === "number" && request.about_version !== draft.version)
  // What the question's row says, and what its accessible name starts with.
  const askWords = !request ? "Ask what this draft implies" : stale ? "Ask again, about the draft as it is now" : "Ask again"

  return (
    <main className="draft-reader">
      <style>{CSS}</style>
      <div className="draft-reader__column">
        <div className="draft-reader__head">
          <Eye {...ICON} color={PALETTE.faint} />
          <h1 className="draft-reader__title">{draft ? (draft.preparing ? "A session being prepared" : "A draft that was being prepared") : "A draft"}</h1>
          <button type="button" className="draft-reader__icon miadi-press" disabled={reading} onClick={() => void load()} aria-label="Read the draft again" title="Read it again">
            {reading ? <LoaderCircle {...ICON} className="draft-reader__spin" /> : <RotateCw {...ICON} />}
          </button>
        </div>

        {answer?.preview && (
          <div className="draft-reader__row miadi-row" role="note">
            <UserRound {...ICON} color={PALETTE.faint} />
            <span className="draft-reader__said">You are its author. This is the page a person you show this draft to reads.</span>
          </div>
        )}

        {loaded === null && (
          <div className="draft-reader__row miadi-row" role="status">
            <LoaderCircle {...ICON} className="draft-reader__spin" color={PALETTE.faint} />
            <span className="draft-reader__said">Reading the draft</span>
          </div>
        )}

        {loaded && "refused" in loaded && loaded.refused === "sign in" && (
          <Link className="draft-reader__row miadi-row miadi-press" href={signInHref(`/drafts/${id}`)} aria-label="Sign in to read this draft: you come back here">
            <LogIn {...ICON} color={PALETTE.faint} />
            <span className="draft-reader__gold">Sign in to read this draft</span>
            <span className="draft-reader__go-mark">
              <ArrowUpRight {...ICON} />
            </span>
          </Link>
        )}

        {loaded && "refused" in loaded && loaded.refused === "not shown" && (
          <div className="draft-reader__row miadi-row" role="status">
            <CircleSlash {...ICON} color={PALETTE.faint} />
            <span className="draft-reader__said">No draft with this link is shown to you.</span>
          </div>
        )}

        {loaded && "error" in loaded && (
          <div className="draft-reader__fact" data-warn="true" role="alert">
            <TriangleAlert {...ICON} />
            <span>{loaded.error}</span>
          </div>
        )}

        {draft && glyph && Glyph && (
          <section className="draft-reader__card" aria-label="The draft">
            <div className="draft-reader__label">The draft</div>
            <div className="draft-reader__row miadi-row" title={draft.target_session ?? undefined}>
              <Glyph {...ICON} color={glyph.color} className={draft.state === "launching" ? "draft-reader__spin" : undefined} />
              {draft.team && <span className="draft-reader__team">{draft.team}</span>}
              <span className="draft-reader__session">{draft.target_session ?? "a session not named yet"}</span>
            </div>
            <div className="draft-reader__facts miadi-facts">
              <span>{glyph.words}</span>
              {draft.preparing && <span>v{draft.version}</span>}
              {draft.started_at ? (
                <span>started {changedAgo(draft.started_at)}</span>
              ) : (
                changedAgo(draft.changed_at) && <span>changed {changedAgo(draft.changed_at)}</span>
              )}
              {moment && <span>{moment}</span>}
            </div>
          </section>
        )}

        {/* The session the draft became (tide.draft.started, jgwill/Miadi#1080). Its author opens
            it in the cockpit; a reader it is shown to reads its name. */}
        {draft?.started_session && (
          <section className="draft-reader__card" aria-label="The session it became">
            <div className="draft-reader__label">The session it became</div>
            {answer?.preview ? (
              <Link
                className="draft-reader__row miadi-row miadi-press"
                href={cockpitSessionHref(draft.started_session)}
                aria-label={`Open session ${draft.started_session} in the cockpit`}
                title={`Open ${draft.started_session} in the cockpit`}
              >
                <SquareTerminal {...ICON} color={PALETTE.faint} />
                <span className="draft-reader__session draft-reader__gold">{draft.started_session}</span>
                <span className="draft-reader__go-mark">
                  <ArrowUpRight {...ICON} />
                </span>
              </Link>
            ) : (
              <div className="draft-reader__row miadi-row" title={draft.started_session}>
                <SquareTerminal {...ICON} color={PALETTE.faint} />
                <span className="draft-reader__session">{draft.started_session}</span>
              </div>
            )}
          </section>
        )}

        {draft?.preparing && (
          <section className="draft-reader__card" aria-label="What it touches">
            <div className="draft-reader__label">What it touches</div>
            {chips === 0 ? (
              <div className="draft-reader__fact">
                <CircleDashed {...ICON} />
                <span>It names nothing you can open yet.</span>
              </div>
            ) : (
              <div className="draft-reader__chips" data-theme="dark">
                {linked.map((a) => {
                  const view = views.get(referenceKey(a))
                  return view ? (
                    <Reference key={a} view={view} LinkComponent={AppLink} />
                  ) : (
                    <span key={a} className="draft-reader__chip">{a}</span>
                  )
                })}
                {(draft.labels.packages ?? []).map((p) => (
                  <span key={p} className="draft-reader__chip">{p}</span>
                ))}
              </div>
            )}
            <div className="draft-reader__fact">
              <Lock {...ICON} />
              <span>Its words stay with its author. This page shows what the draft touches, and follows it as it changes.</span>
            </div>
          </section>
        )}

        {draft && !draft.preparing && (
          <div className="draft-reader__fact">
            {draft.started_session ? <CircleCheck {...ICON} /> : <Ban {...ICON} />}
            <span>{draft.started_session ? "It became its session, so what it touched is not shown here." : "It is no longer being prepared, so what it touched is not shown."}</span>
          </div>
        )}

        {draft && (draft.preparing || request) && (
          <section className="draft-reader__card" aria-label="What does it imply?">
            <div className="draft-reader__label">What does it imply?</div>

            {request && RequestGlyph && (
              <>
                <div className="draft-reader__fact" role="status">
                  <RequestGlyph {...ICON} color={REQUEST_GLYPH[request.state].color} />
                  <span>{requestWords(request)}</span>
                </div>
                {request.state === "answered" && request.wording && (
                  <>
                    <p className="draft-reader__wording">{request.wording}</p>
                    <div className="draft-reader__facts miadi-facts">
                      <span>wording about the draft, not its words</span>
                      {typeof request.about_version === "number" && <span>about v{request.about_version}</span>}
                    </div>
                    {stale && (
                      <div className="draft-reader__fact" role="status">
                        <RefreshCw {...ICON} />
                        <span>The draft changed since this answer: it is at v{draft.version} now.</span>
                      </div>
                    )}
                  </>
                )}
              </>
            )}

            {answer?.may_ask && (
              <div className="draft-reader__group" data-open={asking ? "true" : undefined}>
                <button
                  type="button"
                  className="draft-reader__row draft-reader__ask miadi-row miadi-press"
                  aria-expanded={asking}
                  aria-controls={asking ? "draft-reader-ask" : undefined}
                  aria-label={`${askWords}: ${asking ? "close without sending it" : "read what happens first"}`}
                  onClick={() => {
                    setAsking((v) => !v)
                    setProblem(null)
                  }}
                >
                  <MessageCircleQuestion {...ICON} color={PALETTE.accent} />
                  <span className="draft-reader__act">{askWords}</span>
                  <span className="draft-reader__go-mark">{asking ? <ChevronUp {...ICON} /> : <ChevronDown {...ICON} />}</span>
                </button>
                {asking && (
                  <div id="draft-reader-ask" className="draft-reader__plan">
                    <div className="draft-reader__fact">
                      <Send {...ICON} />
                      <span>Your question goes to the author&apos;s side as a record: your name, this draft and the time. You write nothing.</span>
                    </div>
                    <div className="draft-reader__fact">
                      <Gavel {...ICON} />
                      <span>It is decided there. A clear case is taken at once. Anything else waits for the author.</span>
                    </div>
                    <div className="draft-reader__fact">
                      <MessageSquareText {...ICON} />
                      <span>The answer is wording about the draft, written by an agent that reads it where it is. It appears on this page, once the author has it written.</span>
                    </div>
                    <div className="draft-reader__choices">
                      <button type="button" className="draft-reader__go miadi-press" disabled={busy} onClick={() => void ask()} aria-label="Ask what this draft implies">
                        {busy ? <LoaderCircle {...ICON} className="draft-reader__spin" /> : <Send {...ICON} />}
                        Ask
                      </button>
                      <button type="button" className="draft-reader__icon miadi-press" disabled={busy} onClick={() => setAsking(false)} aria-label="Close without asking" title="Close without asking">
                        <X {...ICON} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {problem && (
              <div className="draft-reader__fact" data-warn="true" role="alert">
                <TriangleAlert {...ICON} />
                <span>{problem}</span>
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  )
}
