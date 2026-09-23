"use client";

/**
 * One circle as a card: its name (a door to its page), its intention, how many
 * sit in it, its direction, the episode it was opened for, and whether the
 * reader belongs. Shared by the circles page and any list of circles.
 */

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DirectionMark, EpisodeChip, StatePill } from "@/components/ceremony/ceremony-parts";
import { episodeNumber } from "@/lib/ceremony-view";
import type { Circle } from "@/lib/community/client";

export interface CircleCardProps {
  circle: Pick<Circle, "id" | "name" | "intention" | "direction" | "capacity" | "episode_path" | "active"> & {
    members?: number;
    member?: boolean;
  };
  /** The title of the episode it was opened for, when known. */
  episodeTitle?: string;
}

export function CircleCard({ circle: c, episodeTitle }: CircleCardProps) {
  const ep = episodeNumber(c.episode_path);
  const episodeLabel = [ep ? `Episode ${ep}` : c.episode_path, episodeTitle].filter(Boolean).join(" · ");
  return (
    <Card className={`h-full ${c.active === false ? "opacity-70" : ""}`}>
      <CardHeader>
        <CardTitle className="text-base flex items-start justify-between gap-2">
          <Link href={`/circles/${encodeURIComponent(c.id)}`} className="underline-offset-4 hover:underline">⭕ {c.name}</Link>
          <span className="flex shrink-0 gap-1">
            {c.member && <StatePill tone="live">you belong</StatePill>}
            {c.active === false && <StatePill>inactive</StatePill>}
          </span>
        </CardTitle>
        {c.intention && <CardDescription className="line-clamp-3">{c.intention}</CardDescription>}
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        {c.members !== undefined && (
          <span>👥 {c.members} member{c.members === 1 ? "" : "s"}{c.capacity ? ` of ${c.capacity}` : ""}</span>
        )}
        {c.direction && <DirectionMark direction={c.direction} />}
        {c.episode_path && <EpisodeChip episodePath={c.episode_path} label={episodeLabel} />}
      </CardContent>
    </Card>
  );
}
