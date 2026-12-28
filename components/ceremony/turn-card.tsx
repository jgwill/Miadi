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

import type { ReactNode } from "react";
import type { MentionPerson } from "@/lib/mentions";
import Link from "next/link";
import { CircleCheck, CircleDashed, Eye, PenLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NamedPieces } from "@/components/pieces/named-pieces";
import { parsePagePost } from "@/lib/page-post";
import { WhenLabel } from "./ceremony-parts";
import { PagePostPreview, type PagePostStatus } from "./page-post-preview";
import { TurnText } from "./turn-text";

export interface TurnRecord {
  id: string;
  title: string;
  prose?: string;
  description: string;
  /** The finished pieces the turn speaks about, kept beside its words. */
  media?: { address: string; title?: string }[];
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
  /** Shown above the speaker, inside the card: the wall names the circle and ceremony here. */
  header?: ReactNode;
  /** Wraps what was said, e.g. the wall folds long turns. */
  frame?: (said: ReactNode) => ReactNode;
  /** Shown under the witness line, inside the card: the wall's reply actions. */
  footer?: ReactNode;
  /** "when-witnessed" drops the "no witness yet" line, for lists where it would repeat on every turn. */
  witnessLine?: "always" | "when-witnessed";
  /** The people of the circle: an `@Name` one of them carries opens their page. */
  people?: readonly MentionPerson[];
}

export function TurnCard({ turn: t, index, onWitness, pagePost, approves, onRevise, header, frame, footer, witnessLine = "always", people }: TurnCardProps) {
  const said = t.prose ?? t.description;
  const post = parsePagePost(said);
  return (
    <Card>
      <CardHeader className="pb-2">
        {header}
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-base">
            {index !== undefined && `${index}. `}🪶 {t.speaker ? <Link href={`/people/${encodeURIComponent(t.speaker)}`} className="underline underline-offset-4" title={`${t.speaker_name ?? t.title}: their page`}>{t.speaker_name ?? t.title}</Link> : (t.speaker_name ?? t.title)}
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
          <>
            {(frame ?? ((x: ReactNode) => x))(<p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]"><TurnText text={said} people={people} /></p>)}
            <NamedPieces text={said} media={t.media} />
          </>
        )}
        {(witnessLine === "always" || t.witness_names.length > 0 || onWitness || (post?.kind === "proposal" && onRevise)) && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {t.witness_names.length === 0 ? (witnessLine === "always" && <span className="inline-flex items-center gap-1"><CircleDashed aria-hidden size={14} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />no witness yet</span>) : <span className="inline-flex items-center gap-1"><Eye aria-hidden size={14} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />witnessed by {t.witness_names.join(", ")}</span>}
          {onWitness && (
            <Button size="sm" variant={post?.kind === "proposal" && approves ? "default" : "outline"} onClick={onWitness}>
              {post?.kind === "proposal" && approves ? <><CircleCheck aria-hidden className="mr-1.5 h-4 w-4" />Approve this version</> : <><Eye aria-hidden className="mr-1.5 h-4 w-4" />I witness this</>}
            </Button>
          )}
          {post?.kind === "proposal" && onRevise && <Button size="sm" variant="outline" onClick={onRevise}><PenLine aria-hidden className="mr-1.5 h-4 w-4" />Ask for a revision</Button>}
        </div>
        )}
        {footer}
      </CardContent>
    </Card>
  );
}
