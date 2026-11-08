"use client";

/**
 * One moment on the wall: a turn, a diary entry, a ceremony opened or closed,
 * shown with the circle and ceremony it belongs to (unless the item above was
 * in the same ceremony). A turn opens its ceremony in place to speak or
 * witness; a diary entry opens the diary beside the wall. Phase 2 adds an
 * `exploration` kind here (a production context exploration fed by its own
 * circle); an unknown kind renders nothing rather than breaking the wall.
 */

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowUpRight, BookOpen, Eye, MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TurnCard } from "@/components/ceremony/turn-card";
import { CircleChip, DirectionMark, WhenLabel } from "@/components/ceremony/ceremony-parts";
import { DIARY_PHASES } from "@/components/ceremony/diary-composer";
import { ceremonyTypeLabel } from "@/lib/ceremony-view";
import { displayTitle } from "@/lib/wall";
import { api } from "@/lib/community/client";
import { CeremonyThread } from "./ceremony-thread";
import { Clamp } from "./clamp";
import type { WallCeremony, WallFeedItem } from "./types";

const PHASE_LABEL = new Map(DIARY_PHASES);
export const phaseLabel = (phase: string) => PHASE_LABEL.get(phase) ?? phase;

const roomHref = (id: string) => `/ceremony/${encodeURIComponent(id)}`;
const action = "max-sm:h-11";

/** The circle and the ceremony, on one line. */
function Where({ ceremony }: { ceremony: WallCeremony | undefined }) {
  if (!ceremony) return null;
  const title = displayTitle(ceremony.title);
  return (
    <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
      {ceremony.circle_id && <span className="shrink-0"><CircleChip circleId={ceremony.circle_id} name={ceremony.circle_name} episodePath={ceremony.episode_path} /></span>}
      <Link href={roomHref(ceremony.id)} className="min-w-0 truncate hover:underline" title={title}>{title}</Link>
    </div>
  );
}

export function ActivityItem({ item, ceremony, meId, showWhere = true, onChanged, onOpenDiary }: {
  item: WallFeedItem;
  ceremony: WallCeremony | undefined;
  meId: string;
  /** False when the item above belongs to the same ceremony. */
  showWhere?: boolean;
  onChanged: () => void;
  onOpenDiary: (ceremonyId: string) => void;
}) {
  const [speaking, setSpeaking] = useState(false);

  if (item.kind === "opened" || item.kind === "closed") {
    const title = ceremony ? displayTitle(ceremony.title) : "a ceremony";
    // A closing given no learnings stores "Closing of <id>" (close/route.ts); that is not a learning.
    const learnings = item.kind === "closed" ? item.learnings.filter((l) => !/^Closing of /.test(l)) : [];
    return (
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          {ceremony && <DirectionMark direction={ceremony.direction} dotOnly />}
          <div className="min-w-0 flex-[1_1_16rem] text-sm [overflow-wrap:anywhere]">
            <p>
              {item.kind === "opened" ? (
                <>{ceremony && ceremony.type !== "opening" ? ceremonyTypeLabel(ceremony.type) : "A ceremony"} opened{ceremony ? ` in the ${ceremony.direction}` : ""}{ceremony?.circle_name ? <>, in <strong>{ceremony.circle_name}</strong></> : null}</>
              ) : (
                <>Closed{ceremony?.circle_name ? <> in <strong>{ceremony.circle_name}</strong></> : null}</>
              )}
              {": "}
              <span className="text-muted-foreground">{title}</span>
            </p>
            {item.kind === "closed" && learnings.length > 0 && (
              <ul className="mt-2 list-disc space-y-0.5 pl-5 text-muted-foreground">{learnings.map((l, i) => <li key={i}>{l}</li>)}</ul>
            )}
          </div>
          <span className="text-xs text-muted-foreground"><WhenLabel iso={item.at} /></span>
          <Button asChild size="sm" variant="outline" className={action}><Link href={roomHref(item.ceremony_id)}>Open the ceremony<ArrowUpRight aria-hidden="true" /></Link></Button>
        </CardContent>
      </Card>
    );
  }

  if (item.kind === "diary") {
    const e = item.entry;
    return (
      <Card>
        <CardContent className="space-y-2 p-4">
          {showWhere && <Where ceremony={ceremony} />}
          <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <BookOpen className="size-4 self-center text-muted-foreground" aria-hidden="true" />
            <strong>{e.participant_name}</strong>
            <span className="text-muted-foreground">wrote a {e.entryType} in the diary · {phaseLabel(e.phase)}</span>
            <span className="ml-auto text-xs text-muted-foreground"><WhenLabel iso={e.timestamp} /></span>
          </p>
          <Clamp maxRem={10}><p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{e.content}</p></Clamp>
          <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
            <Button size="sm" variant="ghost" className={action} onClick={() => onOpenDiary(item.ceremony_id)}>
              <BookOpen aria-hidden="true" />{ceremony?.can.diary ? "Read and write the diary" : "Read the diary"}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (item.kind !== "turn") return null;

  const t = item.turn;
  const witnessed = (t.witnesses ?? []).includes(meId);
  const mayWitness = !!ceremony?.can.witness && t.speaker !== meId && !witnessed;
  async function witness() {
    const r = await api(`/api/ceremony/${encodeURIComponent(item.ceremony_id)}/turns/${encodeURIComponent(t.id)}/witness`, { method: "POST", json: {} });
    if (!r.ok) return toast.error(r.data.error ?? "Could not witness");
    toast.success("Witnessed");
    onChanged();
  }
  return (
    <TurnCard
      turn={t}
      witnessLine="when-witnessed"
      header={showWhere ? <div className="mb-3"><Where ceremony={ceremony} /></div> : undefined}
      frame={(said) => <Clamp>{said}</Clamp>}
      footer={
        <>
          <div className="flex flex-wrap items-center justify-end gap-1 border-t pt-2">
            {mayWitness && <Button size="sm" variant="ghost" className={action} onClick={witness}><Eye aria-hidden="true" />I witness this</Button>}
            {ceremony?.can.speak && !speaking && <Button size="sm" variant="ghost" className={action} onClick={() => setSpeaking(true)}><MessageCircle aria-hidden="true" />Speak in this circle</Button>}
            <Button asChild size="sm" variant="ghost" className={action}><Link href={roomHref(item.ceremony_id)}>Open the ceremony<ArrowUpRight aria-hidden="true" /></Link></Button>
          </div>
          {speaking && <CeremonyThread ceremonyId={item.ceremony_id} excludeId={t.id} onChanged={onChanged} onClose={() => setSpeaking(false)} />}
        </>
      }
    />
  );
}
