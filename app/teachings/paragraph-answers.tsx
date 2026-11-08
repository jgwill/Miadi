"use client"

// Under one paragraph of a teaching: answer it "makes sense" or "does not make sense", with a note, the practice
// the first teaching teaches. Your latest answer counts. The answer is kept beside the teaching and said in the
// teachings' circle, so the teacher can revise the paragraph. Episode 573, rispecs/teachings/teachings.rispec.md.
import { useRouter } from "next/navigation"
import { useState } from "react"
import { CircleCheck, CircleHelp, LoaderCircle, MessageCircle, Send, TriangleAlert, X } from "lucide-react"
import { PALETTE } from "@/app/chronicle/lib/theme"
import { appendSaid, RecordButton } from "@/components/voice/voice"
import type { AnswerStance, ParagraphTally } from "@/packages/teachings/src/index"

const ICON = { flex: "0 0 auto" } as const
const RECORD_CLASS =
  "miadi-press inline-flex min-h-9 items-center gap-2 rounded-lg border border-[#404040] bg-transparent px-3 text-sm text-[#f9f9f9] " +
  "before:size-2 before:rounded-full before:bg-current before:content-[''] " +
  "data-[dictation-state=recording]:border-[#ff7b72] data-[dictation-state=recording]:text-[#ff7b72] motion-safe:data-[dictation-state=recording]:before:animate-pulse disabled:opacity-60"

const pill = (chosen: boolean, warm = false) => ({
  alignItems: "center",
  background: chosen ? (warm ? "rgba(255,123,114,0.14)" : "rgba(126,231,135,0.12)") : "transparent",
  border: `1px solid ${chosen ? (warm ? "var(--mw-south-ink, #ff7b72)" : PALETTE.accent) : PALETTE.border}`,
  borderRadius: 999,
  color: PALETTE.textDim,
  cursor: "pointer",
  display: "inline-flex",
  fontSize: 13,
  gap: 5,
  minHeight: 32,
  padding: "3px 10px",
})

export function ParagraphAnswers({ episode, slug, tally, signedIn = true }: { episode: string; slug: string; tally: ParagraphTally; signedIn?: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [showNotes, setShowNotes] = useState(false)
  const [note, setNote] = useState("")
  const [spoken, setSpoken] = useState(false)
  const [busy, setBusy] = useState<AnswerStance | null>(null)
  const [said, setSaid] = useState<string | null>(null)
  const [refused, setRefused] = useState<string | null>(null)
  const n = tally.paragraph + 1

  async function answer(stance: AnswerStance) {
    setBusy(stance)
    setRefused(null)
    setSaid(null)
    try {
      const response = await fetch("/api/teachings/answers", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ episode, slug, paragraph: tally.paragraph, stance, note: stance === "does-not-make-sense" ? note : "", how: spoken ? "dictated" : "typed" }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setRefused(body.message ?? `Refused (${response.status}).`)
        return
      }
      setSaid(body.answer?.circle?.state === "spoken" ? "Kept, and Miette's circle heard it." : "Kept. The circle has not heard it yet, and your answer stays with the teaching.")
      setNote("")
      setSpoken(false)
      setOpen(false)
      router.refresh()
    } catch {
      setRefused("This device could not reach the factory. Your words are still in the box.")
    } finally {
      setBusy(null)
    }
  }

  return (
    <div style={{ display: "grid", gap: 6, margin: "-6px 0 16px" }}>
      <div role="group" aria-label={`Answer paragraph ${n}`} style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 6 }}>
        <button type="button" disabled={!signedIn || busy !== null} onClick={() => answer("makes-sense")} className="miadi-press" style={pill(tally.mine === "makes-sense")} aria-pressed={tally.mine === "makes-sense"}>
          {busy === "makes-sense" ? <LoaderCircle aria-hidden size={14} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <CircleCheck aria-hidden size={14} strokeWidth={1.9} style={ICON} />}
          Makes sense{tally.makesSense > 0 ? ` · ${tally.makesSense}` : ""}
        </button>
        <button type="button" disabled={!signedIn || busy !== null} onClick={() => setOpen((o) => !o)} className="miadi-press" style={pill(tally.mine === "does-not-make-sense", true)} aria-expanded={open} aria-pressed={tally.mine === "does-not-make-sense"}>
          <CircleHelp aria-hidden size={14} strokeWidth={1.9} style={ICON} />
          Does not make sense{tally.doesNotMakeSense > 0 ? ` · ${tally.doesNotMakeSense}` : ""}
        </button>
        {tally.notes.length > 0 && (
          <button type="button" onClick={() => setShowNotes((s) => !s)} className="miadi-press" style={pill(false)} aria-expanded={showNotes}>
            <MessageCircle aria-hidden size={14} strokeWidth={1.9} style={ICON} />
            {tally.notes.length === 1 ? "1 note" : `${tally.notes.length} notes`}
          </button>
        )}
        {tally.earlier > 0 && <span style={{ color: PALETTE.faint, fontSize: 12 }}>{tally.earlier === 1 ? "1 answer to an earlier wording" : `${tally.earlier} answers to an earlier wording`}</span>}
      </div>

      {showNotes && (
        <ul style={{ display: "grid", gap: 4, listStyle: "none", margin: 0, padding: 0 }}>
          {tally.notes.map((x) => (
            <li key={`${x.person}-${x.at}`} style={{ color: PALETTE.textDim, fontSize: 14, lineHeight: 1.5 }}>
              <span style={{ color: PALETTE.text, fontWeight: 600 }}>{x.person}</span>
              {x.stance === "does-not-make-sense" ? ", does not make sense: " : ", makes sense: "}
              <span style={{ whiteSpace: "pre-wrap" }}>{x.note}</span>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <section aria-label={`What is not clear in paragraph ${n}`} style={{ border: `1px solid ${PALETTE.border}`, borderRadius: 10, display: "grid", gap: 8, padding: 10 }}>
          <label style={{ color: PALETTE.text, display: "grid", fontSize: 14, gap: 6 }}>
            What is not clear here? Miette will read it.
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              style={{ background: "transparent", border: `1px solid ${PALETTE.border}`, borderRadius: 8, boxSizing: "border-box", color: PALETTE.text, fontSize: 15, padding: "8px 10px", resize: "vertical", width: "100%" }}
            />
          </label>
          <div style={{ alignItems: "center", display: "flex", flexWrap: "wrap", gap: 8 }}>
            <RecordButton
              className={RECORD_CLASS}
              labels={{ record: "Record my note" }}
              disabled={busy !== null}
              onText={(t) => {
                setNote((prior) => appendSaid(prior, t.text))
                setSpoken(true)
              }}
            />
            <button type="button" disabled={busy !== null} onClick={() => answer("does-not-make-sense")} className="miadi-press" style={{ ...pill(true, true), minHeight: 36 }}>
              {busy === "does-not-make-sense" ? <LoaderCircle aria-hidden size={14} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <Send aria-hidden size={14} strokeWidth={1.9} style={ICON} />}
              Send: does not make sense
            </button>
            <button type="button" disabled={busy !== null} onClick={() => setOpen(false)} className="miadi-press" style={{ ...pill(false), minHeight: 36 }}>
              <X aria-hidden size={14} strokeWidth={1.9} style={ICON} />
              Close
            </button>
          </div>
        </section>
      )}

      {said && <p role="status" style={{ color: PALETTE.textDim, fontSize: 13, margin: 0 }}>{said}</p>}
      {refused && (
        <p role="alert" style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 13, gap: 6, margin: 0 }}>
          <TriangleAlert aria-hidden size={14} strokeWidth={1.9} style={{ ...ICON, color: "var(--mw-south-ink, #ff7b72)", marginTop: 1 }} />
          <span>{refused}</span>
        </p>
      )}
    </div>
  )
}
