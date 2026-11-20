"use client"

// What a reviewer needs to check what a model said about a video: the video itself in the page, played from any
// segment's time; the transcript, stored by pasting it; and, on each item, a way to mark it verified and say against
// what. Iggy's walk of 2026-11-20 found the page named these acts and offered none (findings 13, 15). Every act shows
// what it will do before it runs. The door: POST /api/screenwalks/registrations/<id>. jgwill/Miadi#1016.
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { Check, Copy, FileText, LoaderCircle, MonitorPlay, ShieldCheck, TriangleAlert, X } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"

const ICON = { flex: "0 0 auto" } as const
const SOUTH_INK = "var(--mw-south-ink, #ff7b72)"
const SEEK_EVENT = "screenwalk-seek"

const field = {
  background: "transparent",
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
    <div style={{ aspectRatio: "16 / 9", background: "#000", borderRadius: 10, overflow: "hidden", width: "100%" }}>
      <iframe
        ref={frame}
        key={src}
        src={src}
        title={`The video ${title}, played in this page`}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
        style={{ border: 0, height: "100%", width: "100%" }}
      />
    </div>
  )
}

/** A time that plays the video in the page from there. */
export function SeekButton({ at, end }: { at: string; end?: string }) {
  return (
    <button
      type="button"
      className="miadi-press"
      aria-label={`Play the video from ${at}`}
      title={`Play the video in this page from ${at}`}
      onClick={() => window.dispatchEvent(new CustomEvent(SEEK_EVENT, { detail: seconds(at) }))}
      style={{ alignItems: "center", background: "transparent", border: 0, borderRadius: 6, color: PALETTE.accent, cursor: "pointer", display: "inline-flex", flex: "0 0 auto", fontFamily: FONT_MONO, fontSize: 12, gap: 4, minHeight: 34, minWidth: 96, padding: "0 4px", outlineColor: PALETTE.accent }}
    >
      <MonitorPlay aria-hidden size={14} strokeWidth={1.9} style={ICON} />
      {at}
      {end ? `–${end}` : ""}
    </button>
  )
}

/** Mark one item verified, saying against what. Shown on an item nobody has checked yet. */
export function VerifyItem({ id, revision, part, index, what, transcriptStored }: { id: string; revision: number; part: "segments" | "aspects" | "sources" | "questions"; index: number; what: string; transcriptStored: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [against, setAgainst] = useState(transcriptStored ? "the stored transcript" : "the video, watched in this page")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function verify() {
    setBusy(true)
    setError(null)
    const refused = await act(id, { action: "verify", expected_revision: revision, part, index, against: against.trim() })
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
        <ShieldCheck aria-hidden size={15} strokeWidth={1.9} style={ICON} />
      </button>
      {open && (
        <span style={{ ...UNFOLD, flexBasis: "100%", gridColumn: "1 / -1" }}>
          <span style={{ color: PALETTE.text, fontSize: 14 }}>
            You checked “{what}” and it holds. It is marked verified under your name, with what you checked it against, and the change is committed to the chronicle.
          </span>
          <label style={LABEL}>
            Checked against
            <input value={against} onChange={(e) => setAgainst(e.target.value)} style={{ ...field, letterSpacing: "normal", textTransform: "none" }} />
          </label>
          {error && <Warning>{error}</Warning>}
          <span style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" disabled={busy || !against.trim()} onClick={verify} className="miadi-press" style={busy || !against.trim() ? { ...button(false), borderColor: PALETTE.muted2, color: PALETTE.faint } : button(true)}>
              {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <ShieldCheck aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
              Mark verified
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

/** Store the video's transcript by pasting it, saying where it comes from. */
export function TranscriptForm({ id, revision }: { id: string; revision: number }) {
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
            Paste the video&apos;s transcript: its YouTube captions, a model&apos;s transcription, or what you typed. It is kept in the episode beside this registration, under your name, and committed to the chronicle. Each item below can then be checked against it.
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
