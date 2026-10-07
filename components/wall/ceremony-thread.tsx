"use client";

/**
 * A ceremony opened in place on the wall: its last turns and the talking
 * piece, without leaving the page. Reads `GET /api/ceremony/<id>`, the same
 * answer the ceremony room reads, so it offers exactly what the room offers.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TurnCard, type TurnRecord } from "@/components/ceremony/turn-card";
import { TurnComposer } from "@/components/ceremony/turn-composer";
import { api } from "@/lib/community/client";

interface ThreadView {
  turns: TurnRecord[];
  circle: { id: string; name: string } | null;
  closed: boolean;
  me: { id: string } | null;
  can: { speak: boolean; witness: boolean };
}

const SHOWN = 3;

/**
 * `excludeId`: the turn the thread opens under. Only the turns spoken after it
 * are shown, so nothing on the wall appears twice.
 */
export function CeremonyThread({ ceremonyId, excludeId, onChanged, onClose }: { ceremonyId: string; excludeId?: string; onChanged?: () => void; onClose?: () => void }) {
  const [view, setView] = useState<ThreadView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await api<ThreadView>(`/api/ceremony/${encodeURIComponent(ceremonyId)}`);
    if (!r.ok) return setError(r.data.error ?? `HTTP ${r.status}`);
    setView(r.data);
  }, [ceremonyId]);

  useEffect(() => { void load(); }, [load]);

  async function witness(beatId: string) {
    const r = await api(`/api/ceremony/${encodeURIComponent(ceremonyId)}/turns/${encodeURIComponent(beatId)}/witness`, { method: "POST", json: {} });
    if (!r.ok) return toast.error(r.data.error ?? "Could not witness");
    toast.success("Witnessed");
    await load();
    onChanged?.();
  }

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!view) return <div className="space-y-2"><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></div>;

  const { me, can, closed, circle } = view;
  const from = excludeId ? view.turns.findIndex((t) => t.id === excludeId) : -1;
  const turns = from >= 0 ? view.turns.slice(from + 1) : view.turns;
  const earlier = Math.max(0, turns.length - SHOWN);
  const roomHref = `/ceremony/${encodeURIComponent(ceremonyId)}`;
  return (
    <div className="space-y-3 border-t pt-3">
      {earlier > 0 && (
        <Link href={roomHref} className="block text-center text-sm text-muted-foreground hover:underline">
          {earlier} more turn{earlier === 1 ? "" : "s"} since: open the ceremony
        </Link>
      )}
      <ol className="space-y-2">
        {turns.slice(-SHOWN).map((t) => (
          <li key={t.id}>
            <TurnCard
              turn={t}
              witnessLine="when-witnessed"
              onWitness={can.witness && !closed && me && t.speaker !== me.id && !(t.witnesses ?? []).includes(me.id) ? () => witness(t.id) : undefined}
            />
          </li>
        ))}
      </ol>
      {can.speak && !closed ? (
        <TurnComposer
          ceremonyId={ceremonyId}
          id={`said-${ceremonyId}`}
          label="Your turn in this circle"
          hint={circle ? `Read by the people seated in ${circle.name}, and by Miadi\u2019s admins.` : "Read by the people in this ceremony, and by Miadi\u2019s admins."}
          autoFocus
          onCancel={onClose}
          onSpoken={async () => {
            toast.success(circle ? `Spoken in ${circle.name}` : "Spoken");
            await load();
            onChanged?.();
          }}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>{closed ? "This ceremony is closed." : "You cannot speak in this ceremony."}</span>
          {onClose && <Button size="sm" variant="outline" onClick={onClose}>Close</Button>}
        </div>
      )}
    </div>
  );
}
