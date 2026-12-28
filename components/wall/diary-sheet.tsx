"use client";

/**
 * A ceremony's diary in a side sheet over the wall: every entry, newest first,
 * and the composer when the reader may write. Reads `GET /api/ceremony/<id>`.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { DiaryComposer } from "@/components/ceremony/diary-composer";
import { WhenLabel } from "@/components/ceremony/ceremony-parts";
import { TurnText } from "@/components/ceremony/turn-text";
import { NamedPieces } from "@/components/pieces/named-pieces";
import { api } from "@/lib/community/client";
import { displayTitle } from "@/lib/wall";
import { phaseLabel } from "./activity-item";

type Entry = { id: string; participant: string; phase: string; entryType: string; content: string; media?: { address: string; title?: string }[]; timestamp: string; metadata?: { participant_name?: string } };
interface DiaryView {
  diary: Entry[];
  names: Record<string, string>;
  circle: { name: string } | null;
  can: { diary: boolean };
}

export function DiarySheet({ ceremonyId, title, open, onOpenChange, onChanged }: { ceremonyId: string | null; title?: string; open: boolean; onOpenChange: (open: boolean) => void; onChanged?: () => void }) {
  const [view, setView] = useState<DiaryView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!ceremonyId) return;
    const r = await api<DiaryView>(`/api/ceremony/${encodeURIComponent(ceremonyId)}`);
    if (!r.ok) return setError(r.data.error ?? `HTTP ${r.status}`);
    setError(null);
    setView(r.data);
  }, [ceremonyId]);

  useEffect(() => {
    setView(null);
    if (open) void load();
  }, [open, load]);

  const entries = [...(view?.diary ?? [])].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetDescription>Diary{view?.circle ? ` · ${view.circle.name}` : ""}</SheetDescription>
          <SheetTitle className="text-left">{title ? displayTitle(title) : "Diary"}</SheetTitle>
          <p className="text-sm text-muted-foreground">Each entry is one voice, in one phase.</p>
        </SheetHeader>
        <div className="mt-4 space-y-4">
          {error && <p className="text-sm text-destructive">{error}</p>}
          {!view && !error && <div className="space-y-2"><Skeleton className="h-24 w-full" /><Skeleton className="h-16 w-full" /></div>}
          {view?.can.diary && ceremonyId && (
            <div className="rounded-md border bg-muted/30 p-3">
              <DiaryComposer ceremonyId={ceremonyId} idPrefix="wall-entry" onWritten={async () => { await load(); onChanged?.(); }} />
            </div>
          )}
          {view && entries.length === 0 && <p className="text-sm text-muted-foreground">The diary is empty.</p>}
          <ol className="space-y-3">
            {entries.map((d) => (
              <li key={d.id} className="rounded-md border p-3 text-sm">
                <p className="mb-1 text-xs text-muted-foreground">{d.metadata?.participant_name ?? view?.names[d.participant] ?? d.participant} · {d.entryType} · {phaseLabel(d.phase)} · <WhenLabel iso={d.timestamp} /></p>
                <p className="whitespace-pre-wrap leading-relaxed"><TurnText text={d.content} /></p>
                <NamedPieces text={d.content} media={d.media} />
              </li>
            ))}
          </ol>
          {ceremonyId && <Link href={`/ceremony/${encodeURIComponent(ceremonyId)}`} className="text-sm underline">Open the ceremony</Link>}
        </div>
      </SheetContent>
    </Sheet>
  );
}
