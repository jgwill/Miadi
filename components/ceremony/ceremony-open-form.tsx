"use client"

import { Play } from "lucide-react";
import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { api } from "@/lib/community/client"

const FREESTANDING = "__freestanding__"

export interface CeremonyOpenFormProps {
  /** Circles where the reader may hold a ceremony. Ignored when `circleId` is given. */
  hosts?: { id: string; name: string; opened_for?: boolean; seated?: boolean }[]
  /** Hold it in this circle, with no choice offered (the circle's own page). */
  circleId?: string
  /** Circle selected first when `hosts` offers a choice. */
  defaultCircleId?: string
  /** The reader may hold a ceremony outside any circle (`POST /api/ceremony/list` admits their writes). */
  freestanding?: boolean
  /** The episode the ceremony is bound to. */
  episodePath?: string
  /** Show the episode as fixed instead of an editable field (opened from the episode itself). */
  episodeLocked?: boolean
  /** How the fixed episode reads, e.g. "Episode 303 · State diagrams…". */
  episodeLabel?: string
  /** The node the ceremony is held about (a review, a PDE), shown and sent as `subject_id`. */
  subject?: { id: string; name?: string } | null
  idPrefix?: string
  onOpened: (ceremonyId: string) => void
}

/**
 * Open a ceremony: a talking circle by default, held in a circle (its members
 * become the participants) or, for a writer, outside any circle; bound to an
 * episode or left free. One form for the circle page and `/ceremony/new`.
 * jgwill/medicine-wheel#141, jgwill/Miadi#647.
 */
export function CeremonyOpenForm({ hosts = [], circleId, defaultCircleId, freestanding = false, episodePath = "", episodeLocked = false, episodeLabel, subject = null, idPrefix = "co", onOpened }: CeremonyOpenFormProps) {
  // Chosen first: the circle named by the caller, else one opened for the episode or one the reader sits in,
  // else "no circle" for a writer. Never an arbitrary circle an admin merely may enter.
  const firstChoice =
    (defaultCircleId && hosts.some((h) => h.id === defaultCircleId) ? defaultCircleId : undefined) ??
    hosts.find((h) => h.opened_for || h.seated)?.id ??
    (freestanding ? FREESTANDING : hosts[0]?.id ?? "")
  const [form, setForm] = useState({ intention: "", direction: "east", type: "talking_circle", episode_path: episodePath, circle: firstChoice })
  const [busy, setBusy] = useState(false)
  const where = circleId ?? form.circle
  const choose = !circleId && (hosts.length + (freestanding ? 1 : 0)) > 1

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!where) return toast.error("Choose where the ceremony is held")
    setBusy(true)
    const episode = form.episode_path.trim()
    const r =
      where === FREESTANDING
        ? await api<{ created: { id: string } }>("/api/ceremony/list", {
            method: "POST",
            json: { type: form.type, direction: form.direction, intentions: [form.intention.trim()], ...(episode ? { episode_path: episode } : {}) },
          })
        : await api<{ ceremony: { id: string } }>(`/api/circles/${encodeURIComponent(where)}/ceremonies`, {
            method: "POST",
            json: { intention: form.intention, direction: form.direction, type: form.type, ...(episode ? { episode_path: episode } : {}), ...(subject ? { subject_id: subject.id } : {}) },
          })
    setBusy(false)
    if (!r.ok) return toast.error(r.data.error ?? "Could not open the ceremony")
    const data = r.data as { created?: { id: string }; ceremony?: { id: string } }
    const id = data.ceremony?.id ?? data.created?.id
    if (!id) return toast.error("The wheel returned no ceremony")
    toast.success("The ceremony is open")
    onOpened(id)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {episodeLocked && episodePath && (
        <p className="text-sm text-muted-foreground">
          Bound to <span className="font-medium text-foreground">{episodeLabel ?? episodePath}</span>
        </p>
      )}
      {subject && (
        <p className="text-sm text-muted-foreground">
          About <span className="font-mono text-xs">{subject.name ?? subject.id}</span>. Asking the memory about it will reach this ceremony too.
        </p>
      )}
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-intention`}>Intention</Label>
        <Textarea id={`${idPrefix}-intention`} required rows={2} value={form.intention} onChange={(e) => setForm({ ...form, intention: e.target.value })} placeholder="What this ceremony holds" />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        {choose && (
          <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}-circle`}>Held in</Label>
            <Select value={form.circle} onValueChange={(v) => setForm({ ...form, circle: v })}>
              <SelectTrigger id={`${idPrefix}-circle`} className="w-56"><SelectValue placeholder="Choose a circle" /></SelectTrigger>
              <SelectContent>
                {hosts.map((h) => <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>)}
                {freestanding && <SelectItem value={FREESTANDING}>No circle: held by you</SelectItem>}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-type`}>Kind</Label>
          <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
            <SelectTrigger id={`${idPrefix}-type`} className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="talking_circle">Talking circle</SelectItem>
              <SelectItem value="opening">Opening</SelectItem>
              <SelectItem value="smudging">Smudging</SelectItem>
              <SelectItem value="spirit_feeding">Spirit feeding</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-direction`}>Direction</Label>
          <Select value={form.direction} onValueChange={(v) => setForm({ ...form, direction: v })}>
            <SelectTrigger id={`${idPrefix}-direction`} className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="east">East</SelectItem>
              <SelectItem value="south">South</SelectItem>
              <SelectItem value="west">West</SelectItem>
              <SelectItem value="north">North</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {!episodeLocked && (
          <div className="min-w-[16rem] flex-1 space-y-1.5">
            <Label htmlFor={`${idPrefix}-episode`}>Episode directory (optional)</Label>
            <Input id={`${idPrefix}-episode`} value={form.episode_path} onChange={(e) => setForm({ ...form, episode_path: e.target.value })} placeholder="2026-09-17-episode-349-…" className="font-mono text-xs" />
          </div>
        )}
        <Button type="submit" disabled={busy || !where}><Play aria-hidden className="mr-1.5 h-4 w-4" />{busy ? "Opening…" : "Open"}</Button>
      </div>
      {!circleId && where && where !== FREESTANDING && !choose && (
        <p className="text-xs text-muted-foreground">Held in {hosts.find((h) => h.id === where)?.name ?? where}. Its members are the participants.</p>
      )}
      {where === FREESTANDING && !choose && <p className="text-xs text-muted-foreground">Held by you, outside any circle.</p>}
    </form>
  )
}
