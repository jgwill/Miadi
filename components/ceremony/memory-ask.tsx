"use client";

/**
 * Talk with the wheel's memory from inside a ceremony. Every turn and diary
 * entry already reaches the memory through the chronicle wheel; here a person
 * asks it a question, reads the answer, and replies to it in a conversation the
 * wheel keeps (jgwill/medicine-wheel#174). A new conversation chooses how far it
 * reaches: this ceremony, its circle, what is held about its subject, or every
 * circle the reader sits in; its replies keep that reach. The holder may share a
 * conversation in this ceremony, so the people who read it read it too.
 * jgwill/Miadi#690
 *
 * The conversation is drawn by components/memory/memory-conversation.tsx, which
 * the home page and the Author's Desk share.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { BrainCircuit } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { MemoryConversationPanel } from "@/components/memory/memory-conversation";
import { ExpandToggle, useMemoryExpanded, useOverlayWhile } from "@/components/memory/expand-toggle";
import { cn } from "@/lib/utils";
import { api } from "@/lib/community/client";
import type { MemoryScope } from "@/components/memory/memory-answer";

export type { MemoryAnswer, MemoryScope, MemorySource } from "@/components/memory/memory-answer";

export interface MemoryAskProps {
  ceremonyId: string;
  /** Whether the ceremony is held in a circle; without one, "this circle" is not offered. */
  inCircle: boolean;
  /** What the ceremony is held about (a review, a PDE); with one, "everything held about it" is offered. */
  subject?: { id: string; name: string } | null;
  /** Whether the reader may ask the memory. Without it they read the conversations shared in this ceremony, when there are some. */
  canAsk?: boolean;
}

const REACH: { value: MemoryScope; label: string; hint: string }[] = [
  { value: "ceremony", label: "This ceremony", hint: "only what was said here" },
  { value: "circle", label: "This circle", hint: "every ceremony held in this circle" },
  { value: "subject", label: "About this subject", hint: "every ceremony you can open that was held about the same subject" },
  { value: "mine", label: "All my circles", hint: "every circle you sit in" },
];

export function MemoryAsk({ ceremonyId, inCircle, subject, canAsk = true }: MemoryAskProps) {
  const [scope, setScope] = useState<MemoryScope>("ceremony");
  const extra = useCallback(() => ({ scope }), [scope]);
  // Full screen, the card lays itself over the page; Escape or the toggle folds it back (jgwill/Miadi#1013).
  const [expanded, setExpanded] = useMemoryExpanded();
  const fold = useCallback(() => setExpanded(false), [setExpanded]);
  const frame = useRef<HTMLDivElement>(null);
  useOverlayWhile(expanded, fold, frame);
  const offered = REACH.filter((r) => r.value !== "subject" || subject);
  // A reader who may not ask sees the card only when a conversation is shared here.
  const [shared, setShared] = useState<number | null>(canAsk ? null : -1);
  useEffect(() => {
    if (canAsk) return;
    let live = true;
    void api<{ conversations: unknown[] }>(`/api/circles/memory/conversations?ceremony=${encodeURIComponent(ceremonyId)}`).then((r) => live && setShared(r.ok ? r.data.conversations.length : 0));
    return () => { live = false; };
  }, [canAsk, ceremonyId]);
  if (!canAsk && (shared === null || shared <= 0)) return null;

  return (
    <Card
      ref={frame}
      className={cn(expanded && "fixed inset-0 z-50 !m-0 overflow-y-auto rounded-none border-0")}
      {...(expanded ? { role: "dialog", "aria-modal": true, "aria-label": "The circle's memory, full screen" } : {})}
    >
      <CardHeader className={cn(expanded && "mx-auto w-full max-w-6xl")}>
        <CardTitle className="flex items-center gap-2">
          <BrainCircuit className="size-5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
          <span className="min-w-0 flex-1">Talk with the circle&apos;s memory</span>
          <ExpandToggle expanded={expanded} onToggle={setExpanded} className="-my-2 -mr-2" />
        </CardTitle>
        <CardDescription>{canAsk ? <>Every turn and diary entry reaches the wheel&apos;s memory. Ask it, then reply to its answer; your conversations stay here.</> : <>Conversations with the wheel&apos;s memory that were shared in this ceremony.</>}</CardDescription>
      </CardHeader>
      <CardContent className={cn(expanded && "mx-auto w-full max-w-6xl")}>
        <MemoryConversationPanel
          ask={`/api/ceremony/${encodeURIComponent(ceremonyId)}/memory`}
          listQuery={`?ceremony=${encodeURIComponent(ceremonyId)}`}
          extra={extra}
          here={ceremonyId}
          shareIn={{ id: ceremonyId, title: "this ceremony" }}
          canStart={canAsk}
          placeholder="What is still unresolved? What did each of us commit to?"
          starter={
            <fieldset className="space-y-2">
              <legend className="mb-1.5 text-xs font-medium text-muted-foreground">A new conversation reaches</legend>
              <RadioGroup value={scope} onValueChange={(v) => setScope(v as MemoryScope)} className="grid gap-1.5 sm:grid-cols-2" aria-label="How far a new conversation reaches">
                {offered.map((r) => {
                  const disabled = r.value === "circle" && !inCircle;
                  const label = r.value === "subject" && subject ? `About ${subject.name}` : r.label;
                  return (
                    <div key={r.value} className={`flex min-h-[34px] items-start gap-2 py-1 ${r.value === "subject" ? "sm:col-span-2" : ""}`}>
                      <RadioGroupItem id={`reach-${r.value}`} value={r.value} disabled={disabled} className="mt-0.5" />
                      <Label htmlFor={`reach-${r.value}`} className={`min-w-0 leading-snug ${disabled ? "text-muted-foreground" : ""}`}>
                        <span className="block">{label}</span>
                        <span className="block text-xs font-normal text-muted-foreground">{disabled ? "this ceremony is held in no circle" : r.hint}</span>
                      </Label>
                    </div>
                  );
                })}
              </RadioGroup>
            </fieldset>
          }
        />
      </CardContent>
    </Card>
  );
}
