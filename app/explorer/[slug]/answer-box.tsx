"use client"

// Answering one part, by typing or by voice. The words are sent exact, and until they are sent
// they stay in this browser, as they do at the Author's Desk (lib/desk-draft.mjs). Ref: jgwill/Miadi#966.
import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"
import { CircleDashed, LoaderCircle, MessageCircle, MessageSquarePlus, Send, TriangleAlert, X } from "lucide-react"
import { PALETTE } from "@/app/chronicle/lib/theme"
import { DeskRecord } from "@/app/ncp/desk/[episode]/desk-voice"
import { useKeptDraft } from "@/app/ncp/desk/[episode]/kept-draft"
import { appendSaid } from "@/components/voice/voice"
import { useListenHold } from "./listen"

const ICON = { flex: "0 0 auto" as const }
const WARNING = { ...ICON, color: "var(--mw-south-ink, #ff7b72)", marginTop: 1 }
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
  padding: "6px 12px",
})

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
      <TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={WARNING} />
      <span>{children}</span>
    </p>
  )
}

/** An answer the circle did not hear: the same words, said again on the person's press. */
export function SayInTheCircle({ slug, at }: { slug: string; at: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)
  async function say() {
    setBusy(true)
    setRefused(null)
    try {
      const response = await fetch(`/api/chronicle/staging/${encodeURIComponent(slug)}/answers`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ say: at }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) setRefused(body.message ?? `Refused (${response.status}).`)
      else if (body.circle?.state !== "spoken") setRefused("The circle still has not heard it. Your words stay here, and you can try again.")
      router.refresh()
    } catch {
      setRefused("This device could not reach the factory. Your words stay here, and you can try again.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      {refused && <Warning>{refused}</Warning>}
      <div>
        <button type="button" className="miadi-press" style={button(false)} disabled={busy} onClick={say}>
          {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <MessageCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
          Say it in the circle
        </button>
      </div>
    </>
  )
}

export function AnswerBox({ slug, file, part, partTitle, person }: { slug: string; file: string; part: string; partTitle: string | null; person: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const [spoken, setSpoken] = useState(false)
  const [recording, setRecording] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<string | null>(null)
  const [refused, setRefused] = useState<string | null>(null)
  const kept = useKeptDraft({
    episode: `staging/${slug}`,
    author: person,
    slot: `answer:${file}#${part}`,
    enabled: true,
    draft: text.trim() ? { text } : null,
    onRestore: (draft) => {
      setText(draft.text)
      setOpen(true)
    },
  })
  const label = partTitle ? `Answer “${partTitle}”` : "Answer this part"
  // A take pauses the page's reading voice, so the voice is not recorded into the answer.
  const hold = useListenHold(`${file}#${part}`)
  const onBusy = useCallback((busy: boolean) => {
    setRecording(busy)
    hold(busy)
  }, [hold])

  async function send() {
    setBusy(true)
    setResult(null)
    setRefused(null)
    try {
      const response = await fetch(`/api/chronicle/staging/${encodeURIComponent(slug)}/answers`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ file, part, text, how: spoken ? "dictated" : "typed" }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setRefused(`${body.message ?? `Refused (${response.status}).`} Your words are still here.`)
        return
      }
      // The answer shows under its part, with whether the circle heard it. Only a landing owed needs its own line.
      setResult(body.landing?.state === "landed" ? null : "Your words are kept on this host, and they reach the chronicle with the next answer.")
      setText("")
      setSpoken(false)
      setOpen(false)
      router.refresh()
    } catch {
      setRefused("This device could not reach the factory, so nothing was sent. Your words are still here, and you can try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      {!open && (
        <button
          type="button"
          aria-expanded={false}
          className="miadi-press"
          style={button(false)}
          onClick={() => {
            setOpen(true)
            requestAnimationFrame(() => document.getElementById(`answer-${part}`)?.focus())
          }}
        >
          {text.trim() ? <CircleDashed aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <MessageSquarePlus aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
          <span style={{ overflowWrap: "anywhere", textAlign: "left" }}>{text.trim() ? "Continue your answer, not sent yet" : label}</span>
        </button>
      )}
      {result && (
        <div style={{ marginTop: 8 }}>
          <Warning>{result}</Warning>
        </div>
      )}
      {open && (
        <div style={{ background: PALETTE.panel, border: `1px solid ${PALETTE.accent}`, borderRadius: 10, display: "grid", gap: 8, padding: 10 }}>
          <label htmlFor={`answer-${part}`} style={{ color: PALETTE.textDim, fontSize: 13 }}>
            {label}
          </label>
          <textarea
            id={`answer-${part}`}
            rows={5}
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={busy}
            placeholder="Your words, exact. Type them or record them."
            style={{ background: PALETTE.bg, border: `1px solid ${PALETTE.border}`, borderRadius: 8, color: PALETTE.text, fontSize: 16, lineHeight: 1.5, padding: 10, width: "100%" }}
          />
          {kept.restored && text.trim() && (
            <p role="status" style={{ alignItems: "flex-start", color: PALETTE.textDim, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
              <CircleDashed aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              <span>These words are not sent yet. This device kept them, and nothing has left it.</span>
            </p>
          )}
          {kept.failed && <Warning>This browser cannot keep unsent words, so send them before you leave.</Warning>}
          {refused && <Warning>{refused}</Warning>}
          <p style={{ alignItems: "flex-start", color: PALETTE.textDim, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
            <MessageCircle aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 1 }} />
            <span>Sending keeps your exact words with your name and the time, and says them as your turn in the staging circle.</span>
          </p>
          <div style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8 }}>
            <DeskRecord
              endpoint="/api/chronicle/staging/transcribe"
              onBusy={onBusy}
              disabled={busy}
              labels={{ record: "Record my answer" }}
              onText={(t) => {
                setText((prior) => appendSaid(prior, t.text))
                setSpoken(true)
              }}
            />
            <button type="button" className="miadi-press" style={button(!!text.trim() && !busy && !recording)} disabled={busy || recording || !text.trim()} onClick={send}>
              {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <Send aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
              Send my answer
            </button>
            <button type="button" className="miadi-press" style={button(false)} disabled={busy || recording} onClick={() => setOpen(false)}>
              <X aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              {text.trim() ? "Close, keep the words" : "Close"}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
