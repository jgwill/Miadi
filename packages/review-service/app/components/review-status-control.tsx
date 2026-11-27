"use client"
import { useState, type FormEvent } from "react"
import type { saveReviewStatusSelection } from "@/lib/workflow"

const presets = ["To study", "In progress", "Done"]
const control = "min-h-11 w-full rounded-md border border-border bg-background px-2 text-base"
const choiceFor = (value: string) => !value || presets.includes(value) ? value : "custom"

export function ReviewStatusControl({ id, saved, action }: { id: string; saved: string; action: (form: FormData) => ReturnType<typeof saveReviewStatusSelection> }) {
  const [choice, setChoice] = useState<string | null>(null)
  const [custom, setCustom] = useState("")
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")
  const selection = choice ?? choiceFor(saved)
  const text = choice === null ? saved : custom
  const value = selection === "custom" ? text.trim() : selection
  const changed = value !== saved && (selection !== "custom" || !!value)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!changed || saving) return
    setSaving(true)
    const form = new FormData()
    form.set("id", id)
    form.set("status", value)
    try {
      const result = await action(form)
      if (result.ok) { setChoice(null); setMessage(result.status ? `Status saved: ${result.status}.` : "Status cleared.") }
      else setMessage(result.message)
    } catch { setMessage("Could not confirm the save. Try again.") }
    finally { setSaving(false) }
  }
  return <form onSubmit={submit} className="flex min-w-0 flex-col gap-2 rounded-lg border border-border p-3">
    <label htmlFor={`status-${id}`} className="text-sm font-medium">Status</label>
    <p className="text-sm text-muted-foreground">Track what you want to do next. This does not start a workflow.</p>
    <select id={`status-${id}`} className={control} disabled={saving} value={selection} onChange={e => { setChoice(e.target.value); if (choice === null) setCustom(choiceFor(saved) === "custom" ? saved : ""); setMessage("") }}>
      <option value="">No status</option>{presets.map(item => <option key={item}>{item}</option>)}<option value="custom">Custom status…</option>
    </select>
    {selection === "custom" && <label className="flex flex-col gap-1 text-sm">Custom status<input className={control} value={text} maxLength={80} required disabled={saving} placeholder="e.g. Awaiting episode notes" onChange={e => { setChoice("custom"); setCustom(e.target.value); setMessage("") }} /></label>}
    <button type="submit" disabled={!changed || saving} className="min-h-11 self-start rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">{saving ? "Saving…" : "Save status"}</button>
    <p role="status" className="break-words text-sm text-muted-foreground">{message || (changed ? "Unsaved status." : saved ? `Saved status: ${saved}.` : "No status saved.")}</p>
  </form>
}
