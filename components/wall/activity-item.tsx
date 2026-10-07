"use client";

/**
 * One moment on the wall: a turn, a diary entry, a ceremony opened or closed,
 * always shown with the circle and ceremony it belongs to. A turn opens its
 * ceremony in place to answer it; a diary entry opens the diary beside the
 * wall. Phase 2 adds an `exploration` kind here (a production context
 * exploration fed by its own circle).
 */

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TurnCard } from "@/components/ceremony/turn-card";
import { CircleChip, DirectionMark, EpisodeChip, WhenLabel } from "@/components/ceremony/ceremony-parts";
import { ceremonyTypeLabel } from "@/lib/ceremony-view";
import { api } from "@/lib/community/client";
import { CeremonyThread } from "./ceremony-thread";
import type { WallCeremony, WallFeedItem } from "./types";

function Where({ ceremony }: { ceremony: WallCeremony | undefined }) {
  if (!ceremony) return null;
  const episodeLabel = ceremony.episode_path ? [ceremony.episode_number !== undefined ? `Episode ${ceremony.episode_number}` : ceremony.episode_path, ceremony.episode_title].filter(Boolean).join(" · ") : null;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
      {ceremony.circle_id && <CircleChip circleId={ceremony.circle_id} name={ceremony.circle_name} episodePath={ceremony.episode_path} />}
      <Link href={`/ceremony/${encodeURIComponent(ceremony.id)}`} className="min-w-0 max-w-full truncate hover:underline" title={ceremony.title}>
        {ceremony.title}
      </Link>
      {episodeLabel && ceremony.episode_path && <EpisodeChip episodePath={ceremony.episode_path} label={episodeLabel} />}
    </div>
  );
}

export function ActivityItem({ item, ceremony, meId, onChanged, onOpenDiary }: {
  item: WallFeedItem;
  ceremony: WallCeremony | undefined;
  meId: string;
  onChanged: () => void;
  onOpenDiary: (ceremonyId: string) => void;
}) {
  const [replying, setReplying] = useState(false);
  const roomHref = `/ceremony/${encodeURIComponent(item.ceremony_id)}`;

  if (item.kind === "opened" || item.kind === "closed") {
    return (
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          {ceremony && <DirectionMark direction={ceremony.direction} dotOnly />}
          <div className="min-w-0 flex-1 text-sm">
            <p>
              {item.kind === "opened" ? (
                <>{ceremony ? ceremonyTypeLabel(ceremony.type) : "A ceremony"} opened{ceremony ? ` in the ${ceremony.direction}` : ""}{ceremony?.circle_name ? <>, in <strong>{ceremony.circle_name}</strong></> : null}</>
              ) : (
                <>Closed{ceremony?.circle_name ? <> in <strong>{ceremony.circle_name}</strong></> : null}</>
              )}
              {": "}
              <span className="text-muted-foreground">{ceremony?.title ?? "a ceremony"}</span>
            </p>
            {item.kind === "closed" && item.learnings.length > 0 && (
              <ul className="mt-2 list-disc space-y-0.5 pl-5 text-muted-foreground">{item.learnings.map((l, i) => <li key={i}>{l}</li>)}</ul>
            )}
          </div>
          <span className="text-xs text-muted-foreground"><WhenLabel iso={item.at} /></span>
          <Button asChild size="sm" variant="outline"><Link href={roomHref}>{item.kind === "opened" && !ceremony?.closed ? "Enter" : "Open"}</Link></Button>
        </CardContent>
      </Card>
    );
  }

  if (item.kind === "diary") {
    const e = item.entry;
    return (
      <Card>
        <CardContent className="space-y-2 p-4">
          <Where ceremony={ceremony} />
          <p className="text-sm">
            <strong>{e.participant_name}</strong>{" "}
            <span className="text-muted-foreground">wrote in the diary · {e.entryType} · {e.phase} · <WhenLabel iso={e.timestamp} /></span>
          </p>
          <p className="line-clamp-6 whitespace-pre-wrap text-sm leading-relaxed">{e.content}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => onOpenDiary(item.ceremony_id)}>{ceremony?.can.diary ? "Read and write the diary" : "Read the diary"}</Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const t = item.turn;
  const mayWitness = !!ceremony?.can.witness && t.speaker !== meId && !(t.witnesses ?? []).includes(meId);
  async function witness() {
    const r = await api(`/api/ceremony/${encodeURIComponent(item.ceremony_id)}/turns/${encodeURIComponent(t.id)}/witness`, { method: "POST", json: {} });
    if (!r.ok) return toast.error(r.data.error ?? "Could not witness");
    toast.success("Witnessed");
    onChanged();
  }
  return (
    <div className="space-y-2 rounded-xl border bg-card p-3 text-card-foreground shadow-sm">
      <div className="px-1"><Where ceremony={ceremony} /></div>
      <TurnCard turn={t} onWitness={mayWitness && !replying ? witness : undefined} />
      {replying ? (
        <div className="px-1"><CeremonyThread ceremonyId={item.ceremony_id} onChanged={onChanged} onClose={() => setReplying(false)} /></div>
      ) : (
        <div className="flex flex-wrap justify-end gap-2 px-1">
          {ceremony?.can.speak && <Button size="sm" variant="outline" onClick={() => setReplying(true)}>Reply in the circle</Button>}
          <Button asChild size="sm" variant="ghost"><Link href={roomHref}>Open the ceremony</Link></Button>
        </div>
      )}
    </div>
  );
}
