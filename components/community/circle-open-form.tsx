"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { api } from "@/lib/community/client"

export interface CircleOpenFormProps {
  /** Open the circle for this episode: it carries `episode_path` and the episode names it among its circles. */
  episodePath?: string
  /** How the episode reads, e.g. "Episode 303 · State diagrams…". */
  episodeLabel?: string
  idPrefix?: string
  onOpened: (circleId: string) => void
}

/**
 * Open a circle: the opener becomes its facilitator. One form for `/circles`
 * and `/circles/new`. jgwill/medicine-wheel#141, jgwill/Miadi#647.
 */
export function CircleOpenForm({ episodePath, episodeLabel, idPrefix = "circle", onOpened }: CircleOpenFormProps) {
  const [form, setForm] = useState({ name: "", intention: "", direction: "none", capacity: "" })
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const json: Record<string, unknown> = { name: form.name, intention: form.intention }
    if (form.direction !== "none") json.direction = form.direction
    if (form.capacity) json.capacity = Number(form.capacity)
    if (episodePath) json.episode_path = episodePath
    const r = await api<{ circle: { id: string } }>("/api/circles", { method: "POST", json })
    setBusy(false)
    if (!r.ok) return toast.error(r.data.error ?? "Could not open the circle")
    toast.success("Circle opened")
    setForm({ name: "", intention: "", direction: "none", capacity: "" })
    onOpened(r.data.circle.id)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {episodePath && (
        <p className="text-sm text-muted-foreground">
          Opened for <span className="font-medium text-foreground">{episodeLabel ?? episodePath}</span>
        </p>
      )}
      <div className="space-y-1.5"><Label htmlFor={`${idPrefix}-name`}>Name</Label><Input id={`${idPrefix}-name`} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
      <div className="space-y-1.5"><Label htmlFor={`${idPrefix}-intention`}>Intention</Label><Textarea id={`${idPrefix}-intention`} required rows={2} value={form.intention} onChange={(e) => setForm({ ...form, intention: e.target.value })} placeholder="What this circle holds" /></div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-direction`}>Direction</Label>
          <Select value={form.direction} onValueChange={(v) => setForm({ ...form, direction: v })}>
            <SelectTrigger id={`${idPrefix}-direction`} className="w-40"><SelectValue placeholder="Direction" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No direction</SelectItem>
              <SelectItem value="east">East</SelectItem><SelectItem value="south">South</SelectItem><SelectItem value="west">West</SelectItem><SelectItem value="north">North</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5"><Label htmlFor={`${idPrefix}-capacity`}>Capacity (optional)</Label><Input id={`${idPrefix}-capacity`} type="number" min={1} className="w-36" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
        <Button type="submit" disabled={busy}>{busy ? "Opening…" : "Open the circle"}</Button>
      </div>
    </form>
  )
}
