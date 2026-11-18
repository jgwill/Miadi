"use client"

// One writing step's prompt: read it, and when the person stewards teachings, revise it. Saving makes a new version
// in the Ceremonial tracing project, labelled production, which the step reads the next time it runs. The plan opens
// before the save, as the signature asks of a consequential act. Door: POST /api/teachings/prompts.
import { useRouter } from "next/navigation"
import { useState } from "react"
import { CircleCheck, Eye, FilePen, Flag, LoaderCircle, Save, ShieldAlert, X } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { button, field, ICON, Warning } from "./request-box"

export function PromptEditor({
  step,
  name,
  text,
  version,
  canEdit,
  variables,
}: {
  step: string
  name: string
  text: string
  version: number | null
  canEdit: boolean
  variables: Record<string, string>
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(text)
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)
  const [saved, setSaved] = useState<number | null>(null)
  const changed = draft !== text

  async function save() {
    setBusy(true)
    setRefused(null)
    try {
      const response = await fetch("/api/teachings/prompts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ step, text: draft, note }) })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        setRefused(body.message ?? body.error ?? `Refused (${response.status}).`)
        return
      }
      setSaved(body.version)
      setOpen(false)
      setNote("")
      router.refresh()
    } catch {
      setRefused("This device could not reach the factory, so nothing was saved. Your text is still here.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      {saved !== null && (
        <p role="status" style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
          <CircleCheck aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 1 }} />
          <span>Saved as version {saved}. The next run of this step reads it.</span>
        </p>
      )}
      <div>
        <button type="button" aria-expanded={open} className="miadi-press" style={{ ...button(false), ...(open ? { border: `1px solid ${PALETTE.accent}` } : {}) }} onClick={() => setOpen((v) => !v)}>
          {open ? <X aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : canEdit ? <FilePen aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <Eye aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
          {open ? "Close the prompt" : canEdit ? "Edit the prompt" : "Read the prompt"}
        </button>
      </div>
      {open && (
        <section aria-label={`Prompt of the step ${step}`} style={{ background: PALETTE.panel, border: `1px solid ${PALETTE.accent}`, borderRadius: 10, display: "grid", gap: 10, padding: 12 }}>
          <textarea
            aria-label={`Text of ${name}`}
            value={draft}
            readOnly={!canEdit}
            onChange={(e) => setDraft(e.target.value)}
            rows={16}
            style={{ ...field, fontFamily: FONT_MONO, fontSize: 13, lineHeight: 1.55, resize: "vertical" }}
          />
          <ul aria-label="Variables this step fills" style={{ display: "grid", gap: 2, listStyle: "none", margin: 0, padding: 0 }}>
            {Object.entries(variables).map(([v, what]) => (
              <li key={v} style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 0, lineHeight: 1.5, marginBottom: 4 }}>
                <code style={{ color: PALETTE.text, fontFamily: FONT_MONO }}>{`{{${v}}}`}</code>
                <span>{what}</span>
              </li>
            ))}
          </ul>
          {canEdit && (
            <>
              <label style={{ color: PALETTE.textDim, display: "grid", fontSize: 13, gap: 6 }}>
                What changed and why, optional
                <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} style={field} />
              </label>
              <ul aria-label="What will happen" style={{ display: "grid", gap: 6, listStyle: "none", margin: 0, padding: 0 }}>
                <li style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 8, lineHeight: 1.5 }}>
                  <Save aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
                  <span>
                    Saves {version === null ? "version 1" : `version ${version + 1}`} of <code style={{ fontFamily: FONT_MONO, fontSize: 13 }}>{name}</code> in the Ceremonial tracing project.
                  </span>
                </li>
                <li style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 8, lineHeight: 1.5 }}>
                  <Flag aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
                  <span>
                    <strong>Labels it production</strong>: the next run of this step, for every request, reads it.
                  </span>
                </li>
                <li style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 14, gap: 8, lineHeight: 1.5 }}>
                  <ShieldAlert aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: "var(--mw-south-ink, #ff7b72)", marginTop: 2 }} />
                  <span>A name the step does not fill is refused. The earlier version stays in the provider.</span>
                </li>
              </ul>
              {refused && <Warning>{refused}</Warning>}
              <div>
                {!changed && <p style={{ color: PALETTE.textDim, fontSize: 13, lineHeight: 1.5, margin: "0 0 8px" }}>Change the text to save it.</p>}
                <button type="button" disabled={busy || !changed} onClick={save} className="miadi-press" style={{ ...button(changed && !busy), opacity: busy || !changed ? 0.6 : 1 }}>
                  {busy ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:animate-spin" /> : <Save aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
                  {version === null ? "Save the first version" : "Save a new version"}
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  )
}
