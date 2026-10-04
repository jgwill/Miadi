"use client";

/**
 * One turn spoken in a ceremony: its place in the order, who spoke, what was
 * said, and who witnessed it, with the "I witness this" action when the
 * reader may give it. Shared by the ceremony room and any list of turns.
 *
 * A turn that proposes a Page post (`lib/page-post.ts`) is shown as the post
 * will look, and the facilitator's witness on it reads as approval of that
 * exact version (jgwill/Miadi#642).
 */

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { parsePagePost } from "@/lib/page-post";
import { WhenLabel } from "./ceremony-parts";
import { PagePostPreview, type PagePostStatus } from "./page-post-preview";
import { TurnText } from "./turn-text";

export interface TurnRecord {
  id: string;
  title: string;
  prose?: string;
  description: string;
  timestamp: string;
  speaker?: string;
  speaker_name?: string;
  witnesses?: string[];
  witness_names: string[];
}

export interface TurnCardProps {
  turn: TurnRecord;
  /** Its place in the circle, from 1. */
  index?: number;
  /** Given when the reader may witness this turn now; the card shows the button. */
  onWitness?: () => void;
  /** Where a Page post turn stands; given by the room, which sees every turn. */
  pagePost?: PagePostStatus;
  /** True when the reader holds a facilitator seat: their witness on a Page post is its approval. */
  approves?: boolean;
  /** Given when the reader may answer a Page post with a revision turn. */
  onRevise?: () => void;
}

export function TurnCard({ turn: t, index, onWitness, pagePost, approves, onRevise }: TurnCardProps) {
  const said = t.prose ?? t.description;
  const post = parsePagePost(said);
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-base">
            {index !== undefined && `${index}. `}🪶 {t.speaker_name ?? t.title}
          </CardTitle>
          <span className="text-xs text-muted-foreground"><WhenLabel iso={t.timestamp} /></span>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {post?.kind === "proposal" ? (
          <PagePostPreview post={post} status={pagePost ?? { approvedBy: [] }} />
        ) : post?.kind === "published" ? (
          <p className="text-sm">
            📣 Published{post.version ? ` ${post.version}` : ""}: <a href={post.permalink} target="_blank" rel="noreferrer" className="break-all text-primary underline">{post.permalink}</a>
          </p>
        ) : (
          <p className="whitespace-pre-wrap text-sm leading-relaxed"><TurnText text={said} /></p>
        )}
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>{t.witness_names.length === 0 ? "no witness yet" : `👁 witnessed by ${t.witness_names.join(", ")}`}</span>
          {onWitness && (
            <Button size="sm" variant={post?.kind === "proposal" && approves ? "default" : "outline"} onClick={onWitness}>
              {post?.kind === "proposal" && approves ? "Approve this version" : "I witness this"}
            </Button>
          )}
          {post?.kind === "proposal" && onRevise && <Button size="sm" variant="outline" onClick={onRevise}>Ask for a revision</Button>}
        </div>
      </CardContent>
    </Card>
  );
}
