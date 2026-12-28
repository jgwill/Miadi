"use client";

/**
 * Why a circle or a ceremony exists, at its top (jgwill/Miadi#1061): the
 * episode it serves, drawn by `EpisodeMasthead` from `@medicine-wheel/episode-ui`
 * and linked to the episode, then the intention it was opened with, what it is
 * about and who is present, each person linked to their page.
 *
 * Props only. The masthead takes its colours as CSS values, so it reads in the
 * page's own theme here and in the chronicle's dark one elsewhere.
 */

import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, UserRound, Bot } from "lucide-react";
import { EpisodeMasthead, type EpisodeUITheme } from "@miadi/episode-ui";
import { DIRECTIONS, type ChronicleDirectionKey } from "@miadi/episode-ui/chronicle-theme";
import "@miadi/episode-ui/styles.css";
import { Card, CardContent } from "@/components/ui/card";
import styles from "./room-context.module.css";

export interface RoomEpisode {
  href: string;
  /** `575`, shown as `E575`. */
  numberLabel: string;
  title: string;
  goal?: string;
  status?: string;
  date?: string;
}

export interface RoomPerson {
  id: string;
  name: string;
  being?: "human" | "agent";
}

export interface RoomContextProps {
  episode?: RoomEpisode | null;
  direction?: string;
  /** "Why this ceremony", "Why this circle". */
  whyLabel: string;
  why: ReactNode;
  subject?: { name: string; href?: string } | null;
  present?: readonly RoomPerson[];
  presentLabel?: string;
  /** Under the people: a line the page adds, such as how to enter. */
  children?: ReactNode;
}

/** The page's own tokens, so the masthead follows the light and the dark theme. */
const PAGE_THEME: EpisodeUITheme = {
  background: "hsl(var(--background))",
  card: "hsl(var(--card))",
  text: "hsl(var(--foreground))",
  textDim: "hsl(var(--muted-foreground))",
  muted: "hsl(var(--muted-foreground))",
  accent: "hsl(var(--muted-foreground))",
  border: "hsl(var(--border))",
  success: "#6cc28a",
  warning: "#d4a843",
  mono: "ui-monospace, SFMono-Regular, Menlo, monospace",
};

const ICON = { flex: "0 0 auto" } as const;

const isDirection = (d: string | undefined): d is ChronicleDirectionKey => d === "east" || d === "south" || d === "west" || d === "north";

export const personHref = (id: string) => `/people/${encodeURIComponent(id)}`;

/** A goal written in quotes in `episode.yaml` reads without them. */
const unquote = (s: string) => s.trim().replace(/\\"/g, '"').replace(/^["“']([\s\S]*)["”']$/, "$1").trim();
const same = (a: string, b: string) => unquote(a).replace(/\s+/g, " ").toLowerCase() === unquote(b).replace(/\s+/g, " ").toLowerCase();

export function RoomContext({ episode, direction, whyLabel, why, subject, present = [], presentLabel = "Present", children }: RoomContextProps) {
  const dir = isDirection(direction) ? DIRECTIONS[direction] : null;
  // When the room was opened with the episode's goal as its intention, the goal is said once, under "why".
  const goal = episode?.goal && !(typeof why === "string" && same(episode.goal, why)) ? unquote(episode.goal) : undefined;
  const vars = { "--room-dir": dir ? `var(--mw-${dir.key})` : "hsl(var(--border))" } as CSSProperties;
  return (
    <Card className={styles.context} style={vars}>
      <CardContent className="space-y-3 pt-5 [overflow-wrap:anywhere]">
        {episode && (
          <Link href={episode.href} className={`${styles.episodeLink} miadi-press`} aria-label={`Open episode ${episode.numberLabel}: ${episode.title}`}>
            <div className="flex items-start gap-2">
              <EpisodeMasthead
                className="min-w-0 flex-1"
                numberLabel={episode.numberLabel}
                title={episode.title}
                goal={goal}
                date={episode.date}
                status={episode.status}
                direction={dir ? { label: dir.label, oj: dir.oj, glyph: dir.glyph, color: "var(--room-dir-shown)" } : undefined}
                headingLevel={2}
                theme={PAGE_THEME}
              />
              <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} className="mt-1 text-muted-foreground" style={ICON} />
            </div>
          </Link>
        )}
        <div className="space-y-1 text-sm">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{whyLabel}</p>
          <p className="leading-relaxed">{why}</p>
        </div>
        {subject && (
          <p className="text-sm text-muted-foreground">
            About{" "}
            {subject.href ? (
              <a href={subject.href} target="_blank" rel="noreferrer" className="text-foreground underline underline-offset-4">{subject.name}</a>
            ) : (
              <span className="text-foreground">{subject.name}</span>
            )}
          </p>
        )}
        {present.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{presentLabel}</p>
            <ul className="flex flex-wrap gap-1.5" aria-label={presentLabel}>
              {present.map((p) => {
                const Glyph = p.being === "agent" ? Bot : UserRound;
                return (
                  <li key={p.id}>
                    <Link href={personHref(p.id)} className="miadi-press inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-2.5 text-sm" title={`${p.name}: their page`}>
                      <Glyph aria-hidden size={15} strokeWidth={1.9} className="text-muted-foreground" style={ICON} />
                      {p.name}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {children}
      </CardContent>
    </Card>
  );
}
