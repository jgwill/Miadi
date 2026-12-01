"use client"

// Asking for a teaching: what you would like explained, typed or spoken, kept on this device until it is
// sent, then sent exact under your own sign-in, kept in the teachings' episode and said in its circle so the
// agents hear it. Episode 573, teachings.rispec.md, S2; REVIEW-261107.md E2, E3.
import { useRouter } from "next/navigation"
import { useState } from "react"
import { CircleCheck, CircleDashed, LoaderCircle, MessageCircle, MessageSquarePlus, Send, TriangleAlert, X } from "lucide-react"
import { PALETTE } from "@/app/chronicle/lib/theme"
import { useKeptDraft } from "@/app/ncp/desk/[episode]/kept-draft"
import { appendSaid, RecordButton } from "@/components/voice/voice"

export const ICON = { flex: "0 0 auto" } as const
const WARNING = { ...ICON, color: "var(--mw-south-ink, #ff7b72)", marginTop: 1 }

export const field = {
  background: "transparent",
  border: `1px solid ${PALETTE.border}`,
  borderRadius: 8,
  boxSizing: "border-box" as const,
  color: PALETTE.text,
  fontSize: 15,
  padding: "8px 10px",
  width: "100%",
}

export const button = (filled: boolean) => ({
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

// The Record control in the section's own look: the dot before the words is its icon, red while it records.
const RECORD_CLASS =
  "miadi-press inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#404040] bg-transparent px-3 text-sm text-[#f9f9f9] " +
  "before:size-2 before:rounded-full before:bg-current before:content-[''] " +
  "data-[dictation-state=recording]:border-[#ff7b72] data-[dictation-state=recording]:text-[#ff7b72] motion-safe:data-[dictation-state=recording]:before:animate-pulse disabled:opacity-60"

export function Warning({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
      <TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={WARNING} />
      <span>{children}</span>
    </p>
  )
}

/** A request the circle did not hear: the same words, said again on the person's press. */
export function SayInTheCircle({ at }: { at: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)
  async function say() {
    setBusy(true)
    setRefused(null)
    try {
      const response = await fetch("/api/teachings/requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ say: at }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) setRefused(body.message ?? `Refused (${response.status}).`)
      else if (body.circle?.state !== "spoken") setRefused(`The circle still has not heard it: ${body.circle?.reason ?? "the wheel gave no reason"} Your words stay here, and you can try again.`)
      router.refresh()
    } catch {
      setRefused("This device could not reach the factory. Your words stay here, and you can try again.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {refused && <Warning>{refused}</Warning>}
      <div>
        <p style={{ color: PALETTE.textDim, fontSize: 13, lineHeight: 1.5, margin: "0 0 8px" }}>Saying it takes you a seat in the circle that hears requests for teachings, if you do not sit there yet.</p>
        <button type="button" className="miadi-press" style={button(false)} disabled={busy} onClick={say}>
          {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <MessageCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
          Say it in the circle
        </button>
      </div>
    </div>
  )
}

type Sent = { heard: boolean; landed: boolean; reason?: string }

/**
 * The box a person asks for a teaching from. `about` is pre-filled on a teaching's page with its episode;
 * `person` keys the unsent words on this device so another person on the same browser does not meet them.
 * `ask` opens the box with a question already written, for the person to read, change and send.
 * `teachings` are the teachings that exist: choosing one makes the request about revising it (jgwill/Miadi#1152).
 */
export function RequestBox({ about: aboutDefault, person, ask, teachings = [] }: { about?: string; person: string; ask?: string; teachings?: { ref: string; title: string }[] }) {
  const router = useRouter()
  // `?ask=` on /teachings arrives from a `?` in a circle: the box opens with that question (jgwill/Miadi#1061).
  const [open, setOpen] = useState(!!ask)
  const [question, setQuestion] = useState(ask ?? "")
  const [about, setAbout] = useState(aboutDefault ?? "")
  const [revises, setRevises] = useState("")
  const [spoken, setSpoken] = useState(false)
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)
  const [sent, setSent] = useState<Sent | null>(null)
  const kept = useKeptDraft({
    episode: "teachings",
    author: person,
    slot: aboutDefault ? `request:${aboutDefault}` : "request",
    enabled: true,
    draft: question.trim() ? { text: question } : null,
    onRestore: (draft) => {
      setQuestion(draft.text)
      setOpen(true)
    },
  })

  async function send() {
    setBusy(true)
    setRefused(null)
    try {
      const response = await fetch("/api/teachings/requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question, about, how: spoken ? "dictated" : "typed", ...(revises ? { revises } : {}) }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setRefused(`${body.message ?? `Refused (${response.status}).`} Your words are still here.`)
        return
      }
      setSent({ heard: body.request?.circle?.state === "spoken", landed: body.landing?.state === "landed", ...(body.request?.circle?.state === "owed" ? { reason: String(body.request.circle.reason) } : {}) })
      setQuestion("")
      setRevises("")
      setSpoken(false)
      router.refresh()
    } catch {
      setRefused("This device could not reach the factory, so nothing was sent. Your words are still here, and you can try again.")
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <div style={{ display: "grid", gap: 8, marginTop: 22 }}>
        {sent && (
          <p role="status" style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
            <CircleCheck aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 1 }} />
            <span>
              Your request is kept and listed under Asked for.
              {sent.heard ? " The agents heard it in the circle." : ` The circle has not heard it yet${sent.reason ? `: ${sent.reason}` : ""} You can say it again from there.`}
              {sent.landed ? "" : " It is not committed yet."}
            </span>
          </p>
        )}
        <div>
          <button
            type="button"
            aria-expanded={false}
            className="miadi-press"
            style={button(false)}
            onClick={() => {
              setOpen(true)
              setSent(null)
              requestAnimationFrame(() => document.getElementById("teaching-request")?.focus())
            }}
          >
            {question.trim() ? <CircleDashed aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <MessageSquarePlus aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
            {question.trim() ? "Continue your request, not sent yet" : "Ask for a teaching"}
          </button>
        </div>
      </div>
    )
  }

  return (
    <section aria-label="Ask for a teaching" style={{ background: PALETTE.panel, border: `1px solid ${PALETTE.accent}`, borderRadius: 10, display: "grid", gap: 10, marginTop: 22, padding: 12 }}>
      <label htmlFor="teaching-request" style={{ color: PALETTE.text, display: "grid", fontSize: 14, gap: 6 }}>
        What would you like explained?
        <textarea
          id="teaching-request"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          rows={4}
          disabled={busy}
          placeholder="Your words, exact. Type them or record them."
          style={{ ...field, fontSize: 16, lineHeight: 1.5, resize: "vertical" }}
        />
      </label>
      <label style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 6 }}>
        What it is about, if you know: an episode, an inquiry or a review address (optional)
        <input value={about} onChange={(e) => setAbout(e.target.value)} disabled={busy} placeholder="miadi-chronicle://572" style={field} />
      </label>
      {teachings.length > 0 && (
        <label style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 6 }}>
          Is it about a teaching that exists? Choose it to ask that it be revised (optional)
          <select value={revises} onChange={(e) => setRevises(e.target.value)} disabled={busy} style={{ ...field, minHeight: 40 }}>
            <option value="">No, a new teaching</option>
            {teachings.map((t) => (
              <option key={t.ref} value={t.ref}>
                {t.title}
              </option>
            ))}
          </select>
        </label>
      )}
      {kept.restored && question.trim() && (
        <p role="status" style={{ alignItems: "flex-start", color: PALETTE.textDim, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
          <CircleDashed aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          <span>These words are not sent yet. This device kept them, and nothing has left it.</span>
        </p>
      )}
      {kept.failed && <Warning>This browser cannot keep unsent words, so send them before you leave.</Warning>}
      {refused && <Warning>{refused}</Warning>}
      <p style={{ alignItems: "flex-start", color: PALETTE.textDim, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
        <MessageCircle aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 1 }} />
        <span>Sending keeps your exact words with your name and the time in the teachings&apos; episode, and says them in its circle so the agents hear them. If you do not sit in that circle yet, sending takes you a seat there. You will see where your request stands under Asked for.</span>
      </p>
      <div style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8 }}>
        <RecordButton
          className={RECORD_CLASS}
          labels={{ record: "Record my question" }}
          disabled={busy}
          onText={(t) => {
            setQuestion((prior) => appendSaid(prior, t.text))
            setSpoken(true)
          }}
        />
        <button type="button" disabled={busy || !question.trim()} onClick={send} className="miadi-press" style={{ ...button(!!question.trim() && !busy), opacity: busy || !question.trim() ? 0.6 : 1 }}>
          {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <Send aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
          Send my request
        </button>
        <button type="button" disabled={busy} onClick={() => setOpen(false)} className="miadi-press" style={button(false)}>
          <X aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          {question.trim() ? "Close, keep the words" : "Close"}
        </button>
      </div>
    </section>
  )
}
