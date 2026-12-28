"use client";

/**
 * The Miadi reviews held by the ceremony's episode, each with the talking
 * circle that discusses it, so a circle about one post or one review shows the
 * others it relates to. Reads the public episode reviews door
 * (`/api/chronicle/episodes/{ref}/reviews`). Ref: jgwill/Miadi#642, #682.
 */

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/community/client";

interface EpisodeReview {
  id: string;
  url: string;
  title?: string;
  version?: number;
  latest_version?: number;
  newer?: boolean;
  relation?: string;
  ceremony?: string;
  declared: "reviews" | "references";
}

export function EpisodeReviews({ episodePath, episodeNumber, ceremonyId }: { episodePath: string; episodeNumber?: number; ceremonyId: string }) {
  const [reviews, setReviews] = useState<EpisodeReview[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void api<{ reviews?: EpisodeReview[] }>(`/api/chronicle/episodes/${encodeURIComponent(episodePath)}/reviews`).then((r) => {
      if (!live) return;
      if (!r.ok) return setError(r.data.error ?? `HTTP ${r.status}`);
      setReviews((r.data.reviews ?? []).filter((x) => x.declared === "reviews"));
    });
    return () => { live = false; };
  }, [episodePath]);

  if (error || reviews === null || reviews.length === 0) return null;
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Reviews in episode {episodeNumber ?? episodePath}</CardTitle>
        <CardDescription>Each review has its own talking circle.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="space-y-3">
          {reviews.map((r) => (
            <li key={r.id} className="space-y-1" data-review-id={r.id}>
              <a href={r.url} target="_blank" rel="noreferrer" className="block text-sm font-medium leading-snug text-primary underline-offset-2 hover:underline [overflow-wrap:anywhere]">{r.title ?? r.id}</a>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                {r.relation && <span>{r.relation}</span>}
                {r.version !== undefined && <span>v{r.version}{r.newer && r.latest_version ? ` · v${r.latest_version} published` : ""}</span>}
                {r.ceremony === ceremonyId ? (
                  <span>this circle</span>
                ) : r.ceremony ? (
                  <Link href={`/ceremony/${encodeURIComponent(r.ceremony)}`} className="underline">Its talking circle</Link>
                ) : (
                  <span>no talking circle yet</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
