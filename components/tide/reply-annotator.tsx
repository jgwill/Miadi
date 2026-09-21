"use client"

import { useState, useCallback, useEffect, useRef } from "react"
import { useAutoGrow } from "./use-autogrow"

/**
 * Annotate the agent's last reply from the cockpit — the web client of the
 * plannotator review loop that `tan <pane>` runs in a terminal.
 *
 * Fetch reads the reply from the agent's TRANSCRIPT (not the screen: a Claude
 * TUI draws on the alternate screen, so scrollback holds one screenful). Marks
 * go into plannotator's own store, keyed by the vessel document, so the same
 * document opened in the terminal TUI shows them. Deliver pastes the numbered
 * review at the agent's prompt; Enter stays with the human unless the toggle
 * says otherwise — the same default as the script.
 *
 * tmux only: the review script has no herdr leg.
 */

interface Block {
  index: number
  kind: string
  row: number
  text: string
}

interface Fetched {
  target: string
  vessel: string
  doc: string
  text: string
  blocks: Block[]
  log: string[]
}

interface Exported {
  doc: string
  review: string
  count: number
  /** mark only: how many records received the author (1 on the normal path) */
  stamped?: number
}

/** Who the marks are by — required by the mark route unless the request carries a tailnet identity. */
interface Author {
  id: string
  name: string
}

const AUTHOR_KEY = "tide.annotate.author"

function loadAuthor(): Author {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(AUTHOR_KEY) : null
    if (raw) {
      const a = JSON.parse(raw) as Partial<Author>
      if (typeof a.id === "string" && typeof a.name === "string") return { id: a.id, name: a.name }
    }
  } catch {
    // storage blocked or unreadable — start empty
  }
  return { id: "", name: "" }
}

function saveAuthor(a: Author) {
  try {
    window.localStorage.setItem(AUTHOR_KEY, JSON.stringify(a))
  } catch {
    // per-viewer convenience only
  }
}

interface Delivered {
  delivered: boolean
  submitted: boolean
  count: number
  held: string | null
  redeliver: string
  log: string[]
}

type Kind = "comment" | "looks_good" | "delete"

const CSS = `
.tide-ann__blocks { display: flex; flex-direction: column; gap: 6px; max-height: 46vh; overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
.tide-ann__block { text-align: left; width: 100%; box-sizing: border-box; background: #0e0e0e; border: 1px solid #2a2a2a; border-radius: 8px; padding: 8px 10px; cursor: pointer; color: #d0d0d0; font-family: monospace; }
.tide-ann__block:hover { border-color: #404040; }
.tide-ann__block.is-selected { border-color: #d4a843; background: #161308; }
.tide-ann__block pre { margin: 0; font-size: 11px; line-height: 1.5; white-space: pre-wrap; word-break: break-word; max-height: 140px; overflow-y: auto; }
.tide-ann__kind { font-size: 9px; letter-spacing: .08em; text-transform: uppercase; color: #555; margin-bottom: 4px; display: flex; gap: 8px; align-items: center; }
.tide-ann__note { width: 100%; box-sizing: border-box; background: #0e0e0e; border: 1px solid #333; border-radius: 8px; color: #f0f0f0; font-family: monospace; font-size: 12px; padding: 8px 10px; resize: vertical; outline: none; }
.tide-ann__review { margin: 0; font-size: 10px; line-height: 1.5; color: #d0d0d0; white-space: pre-wrap; word-break: break-word; max-height: 220px; overflow-y: auto; }
.tide-ann__btn { display: inline-flex; align-items: center; justify-content: center; border-radius: 6px; padding: 6px 12px; cursor: pointer; font-family: monospace; font-size: 11px; border: 1px solid #404040; background: none; color: #959595; }
.tide-ann__btn:disabled { cursor: default; opacity: .55; }
.tide-ann__btn--primary { background: #d4a843; border-color: #d4a843; color: #1c1c1c; font-weight: 700; }
/* Twice the width it had: the one button pressed on every mark, by thumb. */
.tide-ann__btn--mark { min-width: 104px; }
.tide-ann__fresh { margin-bottom: 8px; padding: 8px 10px; border: 1px solid #4a9e5c80; background: #4a9e5c14; color: #9fd8ad; border-radius: 6px; font-size: 11px; }
.tide-ann__err { padding: 8px 10px; background: #2a1a1a; border: 1px solid #5a1a1a; border-radius: 6px; font-size: 11px; color: #ef4444; }
@media (max-width: 760px) {
  .tide-ann__btn { min-height: 44px; }
  .tide-ann__note { font-size: 16px !important; }
}
`

async function get<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: "no-store" })
  const data = await r.json()
  if (data.error) throw new Error(data.message ? `${data.error}: ${data.message}` : data.error)
  return data as T
}

/** One mark as the store holds it (/api/tide/annotate/marks), with whose it is. */
interface Mark {
  id: string
  author: string | null
  author_name: string | null
  text: string
  quote: string
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
  const data = await r.json()
  if (data.error) throw new Error(data.message ? `${data.error}: ${data.message}` : data.error)
  return data as T
}

export function ReplyAnnotator({
  paneId, accent, onDelivered, replyEpoch = 0, following = false,
}: {
  paneId: string
  accent: string
  /** Called after marks were pasted AND submitted, so the inspector can follow the turn. */
  onDelivered?: () => void
  /** Ticks when the inspector has watched the agent answer. */
  replyEpoch?: number
  /** True while the inspector is following a turn. */
  following?: boolean
}) {
  const [fetched, setFetched] = useState<Fetched | null>(null)
  const [fetching, setFetching] = useState(false)
  const [fetchError, setFetchError] = useState<string | null>(null)

  const [author, setAuthorState] = useState<Author>(loadAuthor)
  const setAuthor = (a: Author) => { setAuthorState(a); saveAuthor(a) }
  const authorReady = author.id.trim().length > 0 && author.name.trim().length > 0
  // Signed in at /me: the mark route takes the author from that token, so the
  // typed fields are neither shown nor sent (a different typed author is refused).
  const [signedAs, setSignedAs] = useState<string | null>(null)
  useEffect(() => {
    get<{ person: { name: string }; system?: string }>("/api/identity/me")
      .then(me => setSignedAs(me.system ? null : me.person.name))
      .catch(() => setSignedAs(null))
  }, [])

  // Every mark on the fetched reply with whose it is, including marks another
  // person made with their own token (Episode 339: William sees Mia's).
  const [marks, setMarks] = useState<Mark[]>([])
  const loadMarks = useCallback(async (doc: string) => {
    try {
      setMarks((await get<{ marks: Mark[] }>(`/api/tide/annotate/marks?doc=${encodeURIComponent(doc)}`)).marks)
    } catch {
      // the review below still stands; the list is a reading aid
    }
  }, [])

  const [selected, setSelected] = useState<number | null>(null)
  const [note, setNote] = useState("")
  const noteRef = useRef<HTMLTextAreaElement>(null)
  useAutoGrow(noteRef, note)
  const [kind, setKind] = useState<Kind>("comment")
  const [quote, setQuote] = useState<string | null>(null)
  const [marking, setMarking] = useState(false)
  const [markError, setMarkError] = useState<string | null>(null)

  const [review, setReview] = useState<Exported | null>(null)
  // ON by default (William, 2026-09-13): delivering the marks from the phone
  // means steering the agent with them. Pasting and leaving Enter to a person
  // holding a web page, not a terminal, stranded the review in the composer.
  // Untick to paste only.
  const [pressEnter, setPressEnter] = useState(true)
  const [delivering, setDelivering] = useState(false)
  const [delivered, setDelivered] = useState<Delivered | null>(null)
  const [deliverError, setDeliverError] = useState<string | null>(null)
  const [freshReply, setFreshReply] = useState<string | null>(null)

  const reset = () => {
    setSelected(null); setNote(""); setKind("comment"); setQuote(null)
    setReview(null); setDelivered(null); setMarkError(null); setDeliverError(null); setFreshReply(null); setMarks([])
  }

  const fetchReply = useCallback(async () => {
    setFetching(true); setFetchError(null); reset()
    try {
      const got = await post<Fetched>("/api/tide/annotate/resolve", { pane: paneId })
      setFetched(got)
      // A reply already marked (by anyone) is reopened with its marks; show whose they are.
      void loadMarks(got.doc)
    } catch (e) {
      setFetched(null)
      setFetchError(e instanceof Error ? e.message : "fetch failed")
    } finally {
      setFetching(false)
    }
  }, [paneId, loadMarks])

  // The browser's selection is the quote — the same gesture as `v` in the TUI.
  //
  // It cannot be read at tap time on a phone: iOS clears a selection as soon as
  // anything outside it is touched, so getSelection() was already empty when
  // the button's onClick ran, and "use selected words" did nothing. The
  // selection is captured while it is made (selectionchange), only when it lies
  // inside the reply blocks, and kept for 1.5s after it collapses so the tap
  // that collapsed it can still use it.
  const blocksRef = useRef<HTMLDivElement>(null)
  const lastSelection = useRef<{ text: string; clearedAt: number | null }>({ text: "", clearedAt: null })
  useEffect(() => {
    const onSelectionChange = () => {
      const sel = window.getSelection()
      const text = sel?.toString().trim() ?? ""
      const inside = Boolean(sel?.anchorNode && blocksRef.current?.contains(sel.anchorNode))
      if (text && inside) {
        lastSelection.current = { text, clearedAt: null }
      } else if (lastSelection.current.text && lastSelection.current.clearedAt === null) {
        lastSelection.current = { ...lastSelection.current, clearedAt: Date.now() }
      }
    }
    document.addEventListener("selectionchange", onSelectionChange)
    return () => document.removeEventListener("selectionchange", onSelectionChange)
  }, [])
  const useSelection = () => {
    const { text, clearedAt } = lastSelection.current
    lastSelection.current = { text: "", clearedAt: null }
    if (text && (clearedAt === null || Date.now() - clearedAt < 1500)) {
      setQuote(text)
      setMarkError(null)
    } else {
      setMarkError("select words inside the reply above first, then tap “use selected words”")
    }
  }

  // The agent answered what was sent to it (the inspector watched the turn end).
  // Load its new reply so the next marks are on what it just said, and put that
  // reply in view. The transcript can trail the screen by a moment, so an
  // unchanged reply is asked for again, 3 times 3s apart, before it is shown.
  // Marks that were never delivered are not wiped: they get a notice instead.
  const loadNewReply = useCallback(async (previousText: string) => {
    for (let attempt = 0; attempt < 4; attempt++) {
      if (attempt > 0) await new Promise(resolve => setTimeout(resolve, 3000))
      setFetching(true)
      try {
        const next = await post<Fetched>("/api/tide/annotate/resolve", { pane: paneId })
        if (next.text !== previousText || attempt === 3) {
          reset()
          setFetched(next)
          void loadMarks(next.doc)
          setFetchError(null)
          if (next.text !== previousText) setFreshReply("new reply from the agent — mark it below")
          requestAnimationFrame(() => blocksRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }))
          return
        }
      } catch (e) {
        if (attempt === 3) setFetchError(e instanceof Error ? e.message : "fetch failed")
      } finally {
        setFetching(false)
      }
    }
  }, [paneId, loadMarks])

  const seenEpoch = useRef(replyEpoch)
  useEffect(() => {
    if (replyEpoch === seenEpoch.current) return
    seenEpoch.current = replyEpoch
    if (!fetched) return
    if (review && review.count > 0 && !delivered?.delivered) {
      setFreshReply("the agent answered — deliver your marks, or fetch again for its new reply")
      return
    }
    void loadNewReply(fetched.text)
  }, [replyEpoch, fetched, review, delivered, loadNewReply])

  const markIt = useCallback(async () => {
    if (!fetched || !note.trim()) return
    if (selected === null && !quote) return
    setMarking(true); setMarkError(null); setDelivered(null)
    try {
      const who = !signedAs && authorReady ? { author: { id: author.id.trim(), name: author.name.trim() } } : {}
      const body = quote
        ? { doc: fetched.doc, quote, text: note, kind, ...who }
        : { doc: fetched.doc, block: selected, text: note, ...who }
      setReview(await post<Exported>("/api/tide/annotate/mark", body))
      setNote(""); setQuote(null); setKind("comment")
      void loadMarks(fetched.doc)
    } catch (e) {
      setMarkError(e instanceof Error ? e.message : "mark failed")
    } finally {
      setMarking(false)
    }
  }, [fetched, note, selected, quote, kind, author, authorReady, signedAs, loadMarks])

  // Marks made here set `review`; marks another person made on this reply show in `marks`.
  const markCount = Math.max(review?.count ?? 0, marks.length)

  const deliverIt = useCallback(async () => {
    if (!fetched || markCount === 0) return
    setDelivering(true); setDeliverError(null); setDelivered(null)
    try {
      const d = await post<Delivered>("/api/tide/annotate/deliver", { pane: paneId, doc: fetched.doc, submit: pressEnter })
      setDelivered(d)
      if (d.delivered && d.submitted) onDelivered?.()
    } catch (e) {
      setDeliverError(e instanceof Error ? e.message : "deliver failed")
    } finally {
      setDelivering(false)
    }
  }, [fetched, markCount, paneId, pressEnter, onDelivered])

  const canMark = Boolean(fetched) && note.trim().length > 0 && (selected !== null || Boolean(quote)) && !marking
  const kindNeedsQuote = kind !== "comment" && !quote

  return (
    <div style={{ marginTop: 22, borderTop: "1px solid #1f1f1f", paddingTop: 14 }}>
      <style>{CSS}</style>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, flexWrap: "wrap" }}>
        <span style={{ fontSize: 11, letterSpacing: ".1em", textTransform: "uppercase", color: "#555" }}>Annotate last reply</span>
        <button onClick={fetchReply} disabled={fetching} className="tide-ann__btn" style={{ color: accent }}>
          {fetching ? "reading transcript…" : fetched ? "↺ fetch again" : "fetch reply"}
        </button>
        {fetched && (
          <span style={{ fontSize: 10, color: "#555" }}>{fetched.blocks.length} blocks · {fetched.log.find(l => l.includes("transcript host")) ?? ""}</span>
        )}
      </div>

      {fetchError && <div className="tide-ann__err" style={{ marginBottom: 8 }}>{fetchError}</div>}
      {freshReply && <div className="tide-ann__fresh" role="status">{freshReply}</div>}

      {fetched && (
        <>
          <div ref={blocksRef} className="tide-ann__blocks">
            {fetched.blocks.map(b => (
              <div
                key={b.index}
                role="button"
                tabIndex={0}
                className={`tide-ann__block${selected === b.index ? " is-selected" : ""}`}
                onClick={() => { setSelected(b.index); setMarkError(null) }}
                onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(b.index) } }}
              >
                <div className="tide-ann__kind">
                  <span>#{b.index}</span><span>{b.kind}</span><span>line {b.row + 1}</span>
                </div>
                <pre>{b.text}</pre>
              </div>
            ))}
          </div>

          {/* Mark form — one note on the selected block, or on selected words */}
          <div style={{ marginTop: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6, flexWrap: "wrap" }}>
              <span style={{ fontSize: 10, color: "#959595" }}>
                {quote ? "quote:" : selected !== null ? `block #${selected}` : "select a block, or select words then"}
              </span>
              {quote && (
                <span style={{ fontSize: 10, color: accent, maxWidth: "60%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={quote}>
                  “{quote}”
                </span>
              )}
              <button onPointerDown={e => e.preventDefault()} onClick={useSelection} className="tide-ann__btn" style={{ padding: "2px 8px", fontSize: 10 }}>use selected words</button>
              {quote && <button onClick={() => setQuote(null)} className="tide-ann__btn" style={{ padding: "2px 8px", fontSize: 10 }}>clear quote</button>}
            </div>
            {/* Who the mark is by. Signed in, the route takes it from that
                token. Otherwise it derives it from a tailnet identity when
                there is one; over any other path these two fields are it.
                Remembered per browser, never sent anywhere but the mark. */}
            {signedAs ? (
              <div style={{ fontSize: 10, color: "#959595", marginBottom: 6 }}>marks are signed as <span style={{ color: "#d0d0d0" }}>{signedAs}</span></div>
            ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6, flexWrap: "wrap" }}>
              <span style={{ fontSize: 10, color: "#959595" }}>by</span>
              <input
                value={author.id}
                onChange={e => setAuthor({ ...author, id: e.target.value })}
                placeholder="id (william@gaia)"
                className="tide-ann__note"
                style={{ width: 160, padding: "4px 8px", fontSize: 11, resize: "none" }}
                spellCheck={false}
              />
              <input
                value={author.name}
                onChange={e => setAuthor({ ...author, name: e.target.value })}
                placeholder="name"
                className="tide-ann__note"
                style={{ width: 120, padding: "4px 8px", fontSize: 11, resize: "none" }}
              />
              {!authorReady && <span style={{ fontSize: 10, color: accent }}>needed unless you arrive by tailnet</span>}
            </div>
            )}
            <textarea
              ref={noteRef}
              value={note}
              onChange={e => setNote(e.target.value)}
              onKeyDown={e => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") { e.preventDefault(); markIt() } }}
              placeholder="Your note on this block…  (⌘/Ctrl + Enter to mark)"
              rows={2}
              className="tide-ann__note"
            />
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 6, flexWrap: "wrap" }}>
              <select
                value={kind}
                onChange={e => setKind(e.target.value as Kind)}
                className="tide-ann__btn"
                style={{ background: "#0e0e0e", color: "#d0d0d0" }}
                title="looks_good and delete anchor on a quote; a block mark is always a comment"
              >
                <option value="comment">comment</option>
                <option value="looks_good">looks good</option>
                <option value="delete">delete</option>
              </select>
              <button onClick={markIt} disabled={!canMark || kindNeedsQuote} className="tide-ann__btn tide-ann__btn--primary tide-ann__btn--mark">
                {marking ? "marking…" : "mark"}
              </button>
              {kindNeedsQuote && <span style={{ fontSize: 10, color: accent }}>that kind needs selected words</span>}
            </div>
            {markError && <div className="tide-ann__err" style={{ marginTop: 8 }}>{markError}</div>}
          </div>

          {/* Whose marks these are — including marks another person made with their own token */}
          <div style={{ marginTop: 12, background: "#0a0a0a", border: "1px solid #2a2a2a", borderRadius: 8, padding: "8px 12px" }} data-tide-marks>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <span style={{ fontSize: 9, letterSpacing: ".08em", color: "#555" }}>MARKS · {marks.length}</span>
              <button onClick={() => fetched && void loadMarks(fetched.doc)} className="tide-ann__btn" style={{ padding: "2px 8px", fontSize: 10 }}>refresh marks</button>
            </div>
            {marks.map(m => (
              <div key={m.id} style={{ fontSize: 11, lineHeight: 1.5, color: "#d0d0d0" }}>
                <span style={{ color: m.author_name ? accent : "#777" }}>{m.author_name ?? "unsigned"}</span>
                {" · "}{m.text}
                {m.quote && <span style={{ color: "#777" }}> — “{m.quote.length > 80 ? `${m.quote.slice(0, 80)}…` : m.quote}”</span>}
              </div>
            ))}
          </div>

          {/* The review as it stands — what the agent will receive */}
          {review && review.count > 0 && (
            <div style={{ marginTop: 12, background: "#0a0a0a", border: "1px solid #2a2a2a", borderRadius: 8, padding: "8px 12px" }}>
              <div style={{ fontSize: 9, letterSpacing: ".08em", color: "#555", marginBottom: 4 }}>REVIEW · {review.count} mark{review.count === 1 ? "" : "s"}</div>
              <pre className="tide-ann__review">{review.review}</pre>
            </div>
          )}

          {/* Deliver */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 10, flexWrap: "wrap" }}>
            <button onClick={deliverIt} disabled={markCount === 0 || delivering} className="tide-ann__btn tide-ann__btn--primary">
              {delivering ? "delivering…" : `deliver ${markCount} → ${paneId}`}
            </button>
            <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer", fontSize: 11, color: "#d0d0d0" }}>
              <input type="checkbox" checked={pressEnter} onChange={e => setPressEnter(e.target.checked)} style={{ accentColor: "#d4a843", width: 16, height: 16 }} />
              ⏎ press Enter after paste
            </label>
          </div>
          {deliverError && <div className="tide-ann__err" style={{ marginTop: 8 }}>{deliverError}</div>}
          {delivered && (
            <div style={{ marginTop: 8, background: "#0e0e0e", border: "1px solid #2a2a2a", borderRadius: 8, padding: "8px 12px", fontSize: 11 }}>
              {delivered.delivered ? (
                <div style={{ color: "#4a9e5c" }}>
                  ✓ {delivered.count} mark{delivered.count === 1 ? "" : "s"} pasted into {paneId}{delivered.submitted ? (following ? " and submitted — the agent is working; its reply loads here when it is done" : " and submitted") : " — Enter is yours"}
                </div>
              ) : delivered.held ? (
                <div style={{ color: accent }}>
                  held: pane is {delivered.held}. Nothing written; the marks are safe. Re-deliver later:
                  <pre style={{ margin: "6px 0 0", fontSize: 10, color: "#9fc6a8", whiteSpace: "pre-wrap", wordBreak: "break-all" }}>{delivered.redeliver}</pre>
                </div>
              ) : (
                <div style={{ color: "#959595" }}>nothing to deliver</div>
              )}
            </div>
          )}

          <div style={{ marginTop: 10, fontSize: 10, color: "#555", wordBreak: "break-all" }}>
            vessel {fetched.doc} · finish in a terminal: <code>{`11-plannotator-tmux-review.sh ${paneId} --from-file ${fetched.doc}`}</code>
          </div>
        </>
      )}
    </div>
  )
}
