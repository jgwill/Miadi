"use client";

/**
 * Write a diary entry in a ceremony: `POST /api/ceremony/<id>/diary`, one voice
 * in one phase. Shared by the ceremony room and the home page wall.
 */

import { NotebookPen } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AddPiece } from "@/components/pieces/add-piece";
import { api } from "@/lib/community/client";
import { addPieceAddress } from "@/lib/piece-address";

export const DIARY_PHASES: [string, string][] = [["miigwechiwendam", "Miigwechiwendam · sacred space"], ["nindokendaan", "Nindokendaan · gathering"], ["ningwaab", "Ningwaab · integration"], ["nindoodam", "Nindoodam · creative expression"], ["migwech", "Migwech · closing"]];
export const DIARY_ENTRY_TYPES = ["intention", "observation", "hypothesis", "data", "synthesis", "action", "reflection", "learning"];

export interface DiaryComposerProps {
  ceremonyId: string;
  /** Called after the entry is stored. */
  onWritten?: () => void | Promise<void>;
  /** Prefix for the field ids, when two composers can be on one page. */
  idPrefix?: string;
}

export function DiaryComposer({ ceremonyId, onWritten, idPrefix = "entry" }: DiaryComposerProps) {
  const [entry, setEntry] = useState({ phase: "nindokendaan", entryType: "reflection", content: "" });
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);

  async function write(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api(`/api/ceremony/${encodeURIComponent(ceremonyId)}/diary`, { method: "POST", json: entry });
    setBusy(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not write");
    setEntry({ ...entry, content: "" });
    await onWritten?.();
  }

  return (
    <form onSubmit={write} className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <div className="space-y-1.5"><Label htmlFor={`${idPrefix}-phase`}>Phase</Label>
          <Select value={entry.phase} onValueChange={(v) => setEntry({ ...entry, phase: v })}><SelectTrigger id={`${idPrefix}-phase`} className="w-64 max-w-full"><SelectValue /></SelectTrigger><SelectContent>{DIARY_PHASES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select>
        </div>
        <div className="space-y-1.5"><Label htmlFor={`${idPrefix}-type`}>Kind</Label>
          <Select value={entry.entryType} onValueChange={(v) => setEntry({ ...entry, entryType: v })}><SelectTrigger id={`${idPrefix}-type`} className="w-40"><SelectValue /></SelectTrigger><SelectContent>{DIARY_ENTRY_TYPES.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select>
        </div>
      </div>
      <div className="space-y-1.5"><Label htmlFor={`${idPrefix}-content`}>Entry</Label><Textarea ref={box} id={`${idPrefix}-content`} required rows={3} value={entry.content} onChange={(e) => setEntry({ ...entry, content: e.target.value })} placeholder="In your own voice." /></div>
      <div className="flex flex-wrap items-center gap-2">
        <AddPiece onPick={(address) => { setEntry({ ...entry, content: addPieceAddress(entry.content, address) }); box.current?.focus(); }} disabled={busy} />
        <Button type="submit" variant="secondary" disabled={busy}><NotebookPen aria-hidden className="mr-1.5 h-4 w-4" />{busy ? "Writing…" : "Write"}</Button>
      </div>
    </form>
  );
}
