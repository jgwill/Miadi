"use client"

// What a reviewer needs to check what a model said about a video: the video itself in the page, played from any
// segment's time; the transcript, stored by pasting it; and, on each item, a way to mark it verified and say against
// what. Iggy's walk of 2026-11-20 found the page named these acts and offered none (findings 13, 15). Every act shows
// what it will do before it runs. The door: POST /api/screenwalks/registrations/<id>. jgwill/Miadi#1016.
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { Check, CirclePause, ClipboardCheck, Copy, FileText, LoaderCircle, MonitorPlay, NotebookPen, SpellCheck, TriangleAlert, X } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { useChronicleWords } from "./landing"

const ICON = { flex: "0 0 auto" } as const
const SOUTH_INK = "var(--mw-south-ink, #ff7b72)"
const SEEK_EVENT = "screenwalk-seek"

const field = {
  backgroundColor: "transparent",
  border: `1px solid ${PALETTE.muted2}`,
  borderRadius: 8,
  boxSizing: "border-box" as const,
  color: PALETTE.text,
  fontSize: 14,
  fontWeight: 400,
  padding: "8px 10px",
  width: "100%",
}
const button = (filled: boolean) => ({
  alignItems: "center",
  ...(filled ? { background: PALETTE.accent } : {}),
  border: `1px solid ${filled ? PALETTE.accent : PALETTE.border}`,
  borderRadius: 8,
  color: filled ? "#151515" : PALETTE.text,
  cursor: "pointer",
  display: "inline-flex",
  fontSize: 14,
  fontWeight: filled ? 650 : 500,
  gap: 6,
  minHeight: 40,
  outlineColor: PALETTE.accent,
  padding: "6px 12px",
})
const LABEL = { color: PALETTE.faint, display: "grid", fontSize: 12, fontWeight: 700, gap: 4, letterSpacing: "0.04em", textTransform: "uppercase" as const }
const UNFOLD = { border: `1px solid ${PALETTE.accent}`, borderRadius: 10, display: "grid", gap: 10, marginTop: 8, padding: "10px 12px" } as const

function Warning({ children }: { children: ReactNode }) {
  return (
    <p role="alert" style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
      <TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: SOUTH_INK, marginTop: 1 }} />
      <span>{children}</span>
    </p>
  )
}

async function act(id: string, body: Record<string, unknown>): Promise<string | null> {
  const res = await fetch(`/api/screenwalks/registrations/${encodeURIComponent(id)}`, {
    method: "POST",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null)
  if (!res) return "The registry did not answer. Try again."
  const answer = (await res.json().catch(() => ({}))) as { message?: string; landing?: { state: string; observed?: string } }
  if (!res.ok) return answer.message ?? `Refused (HTTP ${res.status}).`
  return answer.landing?.state === "owed" ? `Kept, but not yet landed in the chronicle: ${answer.landing.observed ?? "see the server log"}.` : null
}

/** `m:ss` or `h:mm:ss` as seconds. */
const seconds = (clock: string) => clock.split(":").map(Number).reduce((a, n) => a * 60 + n, 0)

/** The YouTube video id in a watch, short or embed URL, or null. */
export function youtubeId(url: string): string | null {
  try {
    const u = new URL(url)
    if (u.hostname === "youtu.be") return u.pathname.slice(1).split("/")[0] || null
    if (u.hostname.endsWith("youtube.com")) return u.searchParams.get("v") ?? (u.pathname.match(/\/(?:embed|shorts|live)\/([^/?]+)/)?.[1] ?? null)
  } catch {}
  return null
}

/** The video in the page. A seek button anywhere on the page plays it from its time. */
export function VideoPlayer({ url, title }: { url: string; title: string }) {
  const id = youtubeId(url)
  const [start, setStart] = useState<number | null>(null)
  const frame = useRef<HTMLIFrameElement | null>(null)
  useEffect(() => {
    const onSeek = (e: Event) => {
      setStart((e as CustomEvent<number>).detail)
      frame.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" })
    }
    window.addEventListener(SEEK_EVENT, onSeek)
    return () => window.removeEventListener(SEEK_EVENT, onSeek)
  }, [])
  if (!id) return <p style={{ color: PALETTE.faint, fontSize: 13, margin: 0 }}>This video cannot be played in the page; open it on YouTube.</p>
  const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0${start !== null ? `&start=${start}&autoplay=1` : ""}`
  return (
    <figure style={{ display: "grid", gap: 6, margin: 0 }}>
    <div style={{ aspectRatio: "16 / 9", background: "#000", borderRadius: 10, overflow: "hidden", width: "100%" }}>
      <iframe
        ref={frame}
        key={src}
        src={src}
        title={`The video ${title}, played in this page`}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        style={{ border: 0, height: "100%", width: "100%" }}
      />
    </div>
      <figcaption style={{ color: PALETTE.faint, fontSize: 12 }}>
        The video, played here from YouTube{start !== null ? `, from ${Math.floor(start / 60)}:${String(start % 60).padStart(2, "0")}` : ""}. A time below plays it from there; if it stays black, open it on YouTube with the link above.
      </figcaption>
    </figure>
  )
}

/** A time that plays the video in the page from there; the row last played says so, so the reviewer finds it again. */
export function SeekButton({ at, end }: { at: string; end?: string }) {
  const own = seconds(at)
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    const onSeek = (e: Event) => setPlaying((e as CustomEvent<number>).detail === own)
    window.addEventListener(SEEK_EVENT, onSeek)
    return () => window.removeEventListener(SEEK_EVENT, onSeek)
  }, [own])
  return (
    <button
      type="button"
      className="miadi-press"
      aria-label={`Play the video from ${at}${playing ? " (playing from here)" : ""}`}
      aria-pressed={playing}
      title={playing ? `Playing from ${at}` : `Play the video in this page from ${at}`}
      onClick={() => window.dispatchEvent(new CustomEvent(SEEK_EVENT, { detail: own }))}
      style={{ alignItems: "center", background: "transparent", border: `1px solid ${playing ? PALETTE.accent : "transparent"}`, borderRadius: 6, color: PALETTE.accent, cursor: "pointer", display: "inline-flex", flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12, gap: 4, minHeight: 34, minWidth: 96, padding: "0 4px", outlineColor: PALETTE.accent }}
    >
      <MonitorPlay aria-hidden size={14} strokeWidth={1.9} style={ICON} />
      {at}
      {end ? `–${end}` : ""}
    </button>
  )
}

/** Mark one item verified, saying against what. Shown on an item nobody has checked yet. */
export type VerifyTarget = { part: "segments" | "aspects" | "sources" | "questions"; index: number } | { part: "purpose"; list: string; segment: string }

export function VerifyItem({ id, revision, target, what, transcriptStored }: { id: string; revision: number; target: VerifyTarget; what: string; transcriptStored: boolean }) {
  const chronicle = useChronicleWords()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  // Empty until the person says what they checked: a default would record a check nobody made (critic U3).
  const [against, setAgainst] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function verify() {
    setBusy(true)
    setError(null)
    const refused = await act(id, { action: "verify", expected_revision: revision, ...target, against: against.trim() })
    setBusy(false)
    if (refused && !refused.startsWith("Kept")) return setError(refused)
    setOpen(false)
    router.refresh()
  }
  return (
    <span style={{ display: "contents" }}>
      <button
        type="button"
        className="miadi-press"
        aria-expanded={open}
        aria-label={open ? `Mark verified: close, for ${what}` : `Mark verified: ${what}`}
        title="Mark verified"
        onClick={() => setOpen(!open)}
        style={{ alignItems: "center", background: "transparent", border: `1px solid ${open ? PALETTE.accent : "transparent"}`, borderRadius: 8, color: PALETTE.textDim, cursor: "pointer", display: "inline-flex", flex: "0 0 auto", height: 34, justifyContent: "center", outlineColor: PALETTE.accent, width: 34 }}
      >
        <ClipboardCheck aria-hidden size={15} strokeWidth={1.9} style={ICON} />
      </button>
      {open && (
        <span style={{ ...UNFOLD, flexBasis: "100%", gridColumn: "1 / -1" }}>
          <span style={{ color: PALETTE.text, fontSize: 14 }}>
            You checked “{what}” and it holds. It is marked verified under your name, with what you checked it against, and the change is {chronicle.committed}.
          </span>
          <label style={LABEL}>
            Checked against
            <input value={against} placeholder={transcriptStored ? "the stored transcript, from 8:02 to 10:02" : "the video, watched in this page from 8:02"} onChange={(e) => setAgainst(e.target.value)} style={{ ...field, letterSpacing: "normal", textTransform: "none" }} />
          </label>
          {error && <Warning>{error}</Warning>}
          <span style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" disabled={busy || !against.trim()} onClick={verify} className="miadi-press" style={busy || !against.trim() ? { ...button(false), borderColor: PALETTE.muted2, color: PALETTE.faint } : button(true)}>
              {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <ClipboardCheck aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
              Mark verified
            </button>
            {!against.trim() && <span style={{ color: PALETTE.faint, fontSize: 13 }}>Say what you checked it against.</span>}
            <button type="button" onClick={() => setOpen(false)} className="miadi-press" style={button(false)}>
              <X aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              Close
            </button>
          </span>
        </span>
      )}
    </span>
  )
}

/** Store the video's transcript by pasting it, saying where it comes from. */
export function TranscriptForm({ id, revision }: { id: string; revision: number }) {
  const chronicle = useChronicleWords()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const [source, setSource] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ready = text.trim() !== "" && source.trim() !== ""
  async function store() {
    setBusy(true)
    setError(null)
    const refused = await act(id, { action: "transcript", expected_revision: revision, text, source: source.trim() })
    setBusy(false)
    if (refused && !refused.startsWith("Kept")) return setError(refused)
    setOpen(false)
    router.refresh()
  }
  return (
    <div style={{ marginTop: 8 }}>
      <button type="button" className="miadi-press" aria-expanded={open} aria-label={open ? "Store a transcript: close" : "Store a transcript: see what it does first"} onClick={() => setOpen(!open)} style={{ ...button(false), borderColor: open ? PALETTE.accent : PALETTE.border }}>
        <FileText aria-hidden size={16} strokeWidth={1.9} style={ICON} />
        Store a transcript
      </button>
      {open && (
        <div style={UNFOLD}>
          <p style={{ color: PALETTE.text, fontSize: 14, lineHeight: 1.5, margin: 0 }}>
            Paste the video&apos;s transcript: its YouTube captions, a model&apos;s transcription, or what you typed. It is kept in the episode beside this registration, under your name, and {chronicle.committed}. Each item below can then be checked against it.
          </p>
          <label style={LABEL}>
            Transcript
            <textarea value={text} rows={8} onChange={(e) => setText(e.target.value)} style={{ ...field, fontFamily: "inherit", letterSpacing: "normal", resize: "vertical", textTransform: "none" }} />
          </label>
          <label style={LABEL}>
            Where it comes from
            <input value={source} placeholder="YouTube captions, downloaded 2026-11-20" onChange={(e) => setSource(e.target.value)} style={{ ...field, letterSpacing: "normal", textTransform: "none" }} />
          </label>
          {error && <Warning>{error}</Warning>}
          <div style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" disabled={busy || !ready} onClick={store} className="miadi-press" style={busy || !ready ? { ...button(false), borderColor: PALETTE.muted2, color: PALETTE.faint } : button(true)}>
              {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <FileText aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
              Store transcript
            </button>
            <button type="button" onClick={() => setOpen(false)} className="miadi-press" style={button(false)}>
              <X aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              Close
            </button>
            {!ready && <span style={{ color: PALETTE.faint, fontSize: 13 }}>Paste the text and say where it comes from.</span>}
          </div>
        </div>
      )}
    </div>
  )
}

/** Copy a text: the brief, an address. */
export function CopyText({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      className="miadi-press"
      aria-label={copied ? "Copied" : label}
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        })
      }}
      style={button(false)}
    >
      {copied ? <Check aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <Copy aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
      {copied ? "Copied" : label}
    </button>
  )
}

const ROUTES: { kind: string; label: string; hint: string }[] = [
  { kind: "delegated", label: "Delegated to an agent", hint: "the run request, mission or session that took it" },
  { kind: "circle", label: "Opened in a talking circle", hint: "miadi-ceremony://… or miadi-circle://…" },
  { kind: "follow-up", label: "Set as a follow-up", hint: "owner/repo#n, or the follow-up's address" },
  { kind: "review", label: "Cited by a review", hint: "miadi-review://…" },
  { kind: "work", label: "Taken up by other work", hint: "an episode, an issue, a document" },
  { kind: "hold", label: "Held: not routed now, on purpose", hint: "" },
]

/** Record where one segment was sent: delegated, opened in a circle, set as a follow-up, cited by a review or other work. */
export function RouteSegment({ id, revision, list, segment, what, moment }: { id: string; revision: number; list: string; segment: string; what: string; moment: string }) {
  const chronicle = useChronicleWords()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState("delegated")
  const [ref, setRef] = useState("")
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const chosen = ROUTES.find((r) => r.kind === kind)!
  async function route() {
    setBusy(true)
    setError(null)
    const refused = await act(id, kind === "hold" ? { action: "hold", expected_revision: revision, list, segment, note: note.trim() } : { action: "route", expected_revision: revision, list, segment, kind, ref: ref.trim(), note: note.trim() })
    setBusy(false)
    if (refused && !refused.startsWith("Kept")) return setError(refused)
    setOpen(false)
    setRef("")
    setNote("")
    router.refresh()
  }
  return (
    <span style={{ display: "contents" }}>
      <button
        type="button"
        className="miadi-press"
        aria-expanded={open}
        aria-label={open ? `Record where it went: close, for ${what}` : `Record where it went: ${what}`}
        title="Record where this segment went"
        onClick={() => setOpen(!open)}
        style={{ alignItems: "center", background: "transparent", border: `1px solid ${open ? PALETTE.accent : "transparent"}`, borderRadius: 8, color: PALETTE.textDim, cursor: "pointer", display: "inline-flex", flex: "0 0 auto", height: 34, justifyContent: "center", outlineColor: PALETTE.accent, width: 34 }}
      >
        <NotebookPen aria-hidden size={15} strokeWidth={1.9} style={ICON} />
      </button>
      {open && (
        <span style={{ ...UNFOLD, flexBasis: "100%" }}>
          {kind === "hold" ? (
            <span style={{ color: PALETTE.text, fontSize: 14 }}>
              “{what}” is held: it is not routed now, on purpose, and stops waiting for a routing decision. This is recorded under your name and {chronicle.committed}. Routing it later replaces the hold.
            </span>
          ) : (
            <span style={{ color: PALETTE.text, fontSize: 14 }}>
              “{what}” is sent on its own, as the moment <span style={{ fontFamily: FONT_MONO, fontSize: 13 }}>{moment}</span>. This records where it went, under your name, and {chronicle.commits}. It does not start anything: delegate, open the circle or file the follow-up first, then record it here.
            </span>
          )}
          <label style={LABEL}>
            Where it went
            <select value={kind} onChange={(e) => setKind(e.target.value)} style={{ ...field, letterSpacing: "normal", textTransform: "none" }}>
              {ROUTES.map((r) => (
                <option key={r.kind} value={r.kind} style={{ background: PALETTE.panel }}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          {kind === "hold" ? null : (
            <label style={LABEL}>
              Its address
              <input value={ref} placeholder={chosen.hint} onChange={(e) => setRef(e.target.value)} style={{ ...field, fontFamily: FONT_MONO, letterSpacing: "normal", textTransform: "none" }} />
            </label>
          )}
          <label style={LABEL}>
            {kind === "hold" ? "Why it is held, if you want to say" : "A note, if you want one"}
            <input value={note} onChange={(e) => setNote(e.target.value)} style={{ ...field, letterSpacing: "normal", textTransform: "none" }} />
          </label>
          {error && <Warning>{error}</Warning>}
          <span style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" disabled={busy || (kind !== "hold" && !ref.trim())} onClick={route} className="miadi-press" style={busy || (kind !== "hold" && !ref.trim()) ? { ...button(false), borderColor: PALETTE.muted2, color: PALETTE.faint } : button(true)}>
              {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : kind === "hold" ? <CirclePause aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <NotebookPen aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
              {kind === "hold" ? "Hold it" : "Record it"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="miadi-press" style={button(false)}>
              <X aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              Close
            </button>
            {kind !== "hold" && !ref.trim() && <span style={{ color: PALETTE.faint, fontSize: 13 }}>Give the address of what took it.</span>}
          </span>
        </span>
      )}
    </span>
  )
}

/**
 * Settle a name as heard: the likely name is right, another name is, or the name as heard is. A person's act; it is
 * recorded under their name with the name settled (version 2, names as heard).
 */
export function SettleName({ id, revision, name, heard, likely }: { id: string; revision: number; name: string; heard: string; likely?: string }) {
  const chronicle = useChronicleWords()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<"confirmed" | "corrected" | "as-heard">(likely ? "confirmed" : "corrected")
  const [right, setRight] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const settled = state === "confirmed" ? likely ?? "" : state === "as-heard" ? heard : right.trim()
  async function settle() {
    setBusy(true)
    setError(null)
    const refused = await act(id, { action: "settle_name", expected_revision: revision, id: name, state, ...(state === "corrected" ? { name: right.trim() } : {}) })
    setBusy(false)
    if (refused && !refused.startsWith("Kept")) return setError(refused)
    setOpen(false)
    router.refresh()
  }
  const choice = (value: typeof state, words: string, disabled = false) => (
    <label style={{ alignItems: "center", color: disabled ? PALETTE.faint : PALETTE.text, cursor: disabled ? "default" : "pointer", display: "flex", fontSize: 14, gap: 8, minHeight: 34 }}>
      <input type="radio" name={`settle-${name}`} checked={state === value} disabled={disabled} onChange={() => setState(value)} style={{ accentColor: PALETTE.accent, height: 18, width: 18 }} />
      {words}
    </label>
  )
  return (
    <span style={{ display: "contents" }}>
      <button
        type="button"
        className="miadi-press"
        aria-expanded={open}
        aria-label={open ? `Settle “${heard}”: close` : `Settle the name “${heard}”`}
        title="Settle this name"
        onClick={() => setOpen(!open)}
        style={{ alignItems: "center", background: "transparent", border: `1px solid ${open ? PALETTE.accent : PALETTE.border}`, borderRadius: 8, color: PALETTE.text, cursor: "pointer", display: "inline-flex", flex: "0 0 auto", fontSize: 13, gap: 6, height: 34, outlineColor: PALETTE.accent, padding: "0 10px" }}
      >
        <SpellCheck aria-hidden size={15} strokeWidth={1.9} style={ICON} />
        Settle
      </button>
      {open && (
        <span style={{ ...UNFOLD, flexBasis: "100%", gridColumn: "1 / -1" }}>
          <span style={{ color: PALETTE.text, fontSize: 14 }}>Which name is right where the questioning heard “{heard}”? It is recorded under your name and {chronicle.committed}.</span>
          {choice("confirmed", likely ? `The likely name, ${likely}` : "No likely name was read", !likely)}
          {choice("as-heard", `The name as heard, ${heard}`)}
          {choice("corrected", "Another name")}
          {state === "corrected" && (
            <label style={LABEL}>
              The right name
              <input value={right} onChange={(e) => setRight(e.target.value)} style={{ ...field, letterSpacing: "normal", textTransform: "none" }} />
            </label>
          )}
          {error && <Warning>{error}</Warning>}
          <span style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" disabled={busy || !settled} onClick={settle} className="miadi-press" style={busy || !settled ? { ...button(false), borderColor: PALETTE.muted2, color: PALETTE.faint } : button(true)}>
              {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <Check aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
              Settle as {settled || "…"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="miadi-press" style={button(false)}>
              <X aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              Close
            </button>
          </span>
        </span>
      )}
    </span>
  )
}
