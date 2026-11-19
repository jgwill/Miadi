"use client";

/**
 * How a part of a circle or ceremony is used, kept behind a `?` beside its
 * title (jgwill/Miadi#1061). The page shows why the room exists. How it works
 * unfolds here in at most three lines, and the teaching goes further:
 * the glossary's term pages (`/teachings/terms/<slug>`, written from Miette's
 * teachings) and the request box at `/teachings`, pre-filled with the question.
 *
 * Props only, no fetch and no router, so it can move to
 * `@medicine-wheel/episode-ui` as it is.
 */

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { BookText, CircleHelp, MessageCircleQuestion } from "lucide-react";

export interface HelpTipProps {
  /** The title the `?` sits beside. */
  children: ReactNode;
  /** What the part is, said in the button's label: "Members", "Turns". */
  topic: string;
  /** At most three lines. */
  lines: readonly ReactNode[];
  /** Glossary terms, as the teachings name them: "talking circle", "turn". */
  terms?: readonly string[];
  /** The question the request box opens with, for a teaching Miette has not written yet. */
  ask?: string;
  /** What the question is about, as the request box takes it: `miadi-chronicle://257`. */
  about?: string;
  className?: string;
}

/** The glossary's slug for a term, the rule of `termSlug` in packages/teachings. */
export const termHref = (term: string) =>
  `/teachings/terms/${term.trim().toLowerCase().replace(/^(a|an|the)\s+/, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")}`;

export const askHref = (question: string, about?: string) => `/teachings?ask=${encodeURIComponent(question)}${about ? `&about=${encodeURIComponent(about)}` : ""}#teaching-request`;

const ICON = { flex: "0 0 auto" } as const;

export function HelpTip({ children, topic, lines, terms = [], ask, about, className }: HelpTipProps) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <div className={className}>
      <div className="flex items-center gap-1.5">
        {children}
        <button
          type="button"
          className={`miadi-press inline-flex h-[34px] w-[34px] items-center justify-center rounded-md border ${open ? "border-border bg-muted text-foreground" : "border-transparent text-muted-foreground"}`}
          aria-expanded={open}
          aria-controls={panel}
          aria-label={open ? `Close how ${topic} works` : `How ${topic} works`}
          title={open ? `Close how ${topic} works` : `How ${topic} works`}
          onClick={() => setOpen((v) => !v)}
        >
          <CircleHelp aria-hidden size={17} strokeWidth={1.9} style={ICON} />
        </button>
      </div>
      {open && (
        <div id={panel} role="note" className="mt-2 space-y-1.5 rounded-md border px-3 py-2.5 text-sm font-normal text-muted-foreground">
          {lines.slice(0, 3).map((line, i) => (
            <p key={i} className="leading-snug">{line}</p>
          ))}
          {(terms.length > 0 || ask) && (
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
              {terms.map((term) => (
                <Link key={term} href={termHref(term)} className="miadi-press inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-1 text-foreground underline underline-offset-4">
                  <BookText aria-hidden size={15} strokeWidth={1.9} style={ICON} />
                  {term}
                </Link>
              ))}
              {ask && (
                <Link href={askHref(ask, about)} className="miadi-press inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-1 text-foreground underline underline-offset-4">
                  <MessageCircleQuestion aria-hidden size={15} strokeWidth={1.9} style={ICON} />
                  Ask Miette for a teaching
                </Link>
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
