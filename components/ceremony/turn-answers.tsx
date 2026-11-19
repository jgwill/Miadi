"use client";

/**
 * Under one turn: how the people seated in the circle answer it. One tap gives
 * a thumb (it makes sense, it does not) or one of four relational reactions,
 * one per direction of the wheel (`REACTIONS`, lib/turn-response.ts). The note
 * box opens behind its own icon for a judgment with words or a reply that
 * judges nothing. `POST /api/ceremony/<id>/turns/<turnId>/respond`.
 *
 * Made for circles where agents speak, such as Ava and Mia's dialogue about a
 * session (Episode 553): a person reinforces a turn that is right and corrects
 * one that is not, so the next dialogue starts from what the people said.
 * When a person answers a turn more than once, the latest answer counts.
 * Who gave a reaction is shown by name, never as a count: every circle holds
 * `hide_engagement_metrics` (jgwill/Miadi#1061).
 */

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { HandHeart, LoaderCircle, MessageSquareReply, Send, Sprout, Sunrise, Sunset, ThumbsDown, ThumbsUp, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/community/client";
import { REACTIONS, STANCE_LABEL, type AnswerKind, type ReactionKey, type Stance } from "@/lib/turn-response";
import { WhenLabel } from "./ceremony-parts";
import styles from "./turn-answers.module.css";

export interface TurnAnswer {
  id: string;
  stance: AnswerKind;
  note?: string;
  speaker?: string;
  speaker_name?: string;
  timestamp: string;
}

/** Who holds one reaction on the turn now, as GET /api/ceremony/<id> folds it. */
export interface TurnReactionHeld {
  reaction: ReactionKey;
  people: { id: string; name: string }[];
}

export interface TurnAnswersProps {
  ceremonyId: string;
  turnId: string;
  answers: TurnAnswer[];
  reactions?: TurnReactionHeld[];
  /** The reader's person id, to show what they already gave. */
  meId?: string;
  /** Given when the reader may answer this turn now. */
  canAnswer: boolean;
  onAnswered?: () => void | Promise<void>;
}

/** The icon of each reaction: the direction's own moment of the day and of life. */
export const REACTION_ICON: Record<ReactionKey, LucideIcon> = {
  light: Sunrise,
  growth: Sprout,
  reflection: Sunset,
  gratitude: HandHeart,
};

const ICON = { flex: "0 0 auto" } as const;
const dirVars = (direction: string) =>
  ({ "--dir": `var(--mw-${direction})`, "--dir-ink": `var(--mw-${direction}-ink)`, "--dir-tint": `var(--mw-${direction}-tint)` }) as CSSProperties;
const BUTTON = "miadi-press inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-md border border-transparent disabled:opacity-60";
const personHref = (id: string) => `/people/${encodeURIComponent(id)}`;

/** The four signs beside their names, for the `?` of the turns: on a phone no `title` shows. */
export function ReactionLegend() {
  return (
    <span className="grid gap-1 sm:grid-cols-2">
      <span className="flex items-center gap-1.5"><ThumbsUp aria-hidden size={15} strokeWidth={1.9} style={ICON} /><ThumbsDown aria-hidden size={15} strokeWidth={1.9} style={ICON} />makes sense, or does not</span>
      {REACTIONS.map((r) => {
        const Glyph = REACTION_ICON[r.key];
        return (
          <span key={r.key} className={`flex items-center gap-1.5 ${styles.reaction}`} style={dirVars(r.direction)}>
            <Glyph aria-hidden size={15} strokeWidth={1.9} style={ICON} />
            <span className="text-muted-foreground">{r.label} <span className="text-xs">({r.direction})</span></span>
          </span>
        );
      })}
    </span>
  );
}

function Names({ people }: { people: { id: string; name: string }[] }) {
  return (
    <>
      {people.map((p, i) => (
        <span key={p.id}>
          {i > 0 && ", "}
          <Link href={personHref(p.id)} className="underline underline-offset-4">{p.name}</Link>
        </span>
      ))}
    </>
  );
}

export function TurnAnswers({ ceremonyId, turnId, answers, reactions = [], meId, canAnswer, onAnswered }: TurnAnswersProps) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const boxId = `answer-${turnId}`;
  const mine = meId ? [...answers].reverse().find((a) => a.speaker === meId && a.stance !== "reply")?.stance : undefined;
  const holds = (key: ReactionKey) => !!meId && reactions.some((r) => r.reaction === key && r.people.some((p) => p.id === meId));

  async function send(body: Record<string, unknown>, what: string, done: string) {
    setBusy(what);
    try {
      const r = await api(`/api/ceremony/${encodeURIComponent(ceremonyId)}/turns/${encodeURIComponent(turnId)}/respond`, { method: "POST", json: body });
      if (!r.ok) return void toast.error(r.data.error ?? "Could not answer");
      toast.success(done);
      await onAnswered?.();
      return true;
    } catch {
      toast.error("Could not reach Miadi");
    } finally {
      setBusy(null);
    }
  }

  async function answer(stance: AnswerKind) {
    if (await send({ stance, note }, stance, STANCE_LABEL[stance])) {
      setNote("");
      setOpen(false);
    }
  }

  const thumb = (stance: Stance, Glyph: LucideIcon) => {
    const pressed = mine === stance;
    const label = pressed ? `${STANCE_LABEL[stance]}: your answer` : STANCE_LABEL[stance];
    return (
      <button
        type="button"
        className={`${BUTTON} ${styles.thumb} text-muted-foreground`}
        aria-pressed={pressed}
        aria-label={label}
        title={label}
        disabled={busy !== null}
        // Your latest judgment counts; pressing it again says nothing new, so it writes nothing.
        onClick={() => { if (!pressed) void send({ stance }, stance, STANCE_LABEL[stance]); }}
      >
        {busy === stance ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} className="animate-spin" style={ICON} /> : <Glyph aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
      </button>
    );
  };

  const given = REACTIONS.map((r) => ({ ...r, held: reactions.find((x) => x.reaction === r.key)?.people ?? [] })).filter((r) => r.held.length > 0);
  if (answers.length === 0 && given.length === 0 && !canAnswer) return null;
  return (
    <div className="space-y-2 text-sm">
      {canAnswer && (
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Answer this turn">
          {thumb("makes-sense", ThumbsUp)}
          {thumb("does-not-make-sense", ThumbsDown)}
          <span aria-hidden className="mx-1 h-5 w-px bg-border" />
          {REACTIONS.map((r) => {
            const Glyph = REACTION_ICON[r.key];
            const on = holds(r.key);
            const label = on ? `${r.label}: given, press to take it back` : `${r.label} (${r.direction}, ${r.teaching.toLowerCase()})`;
            return (
              <button
                key={r.key}
                type="button"
                className={`${BUTTON} ${styles.reaction}`}
                style={dirVars(r.direction)}
                aria-pressed={on}
                aria-label={label}
                title={label}
                disabled={busy !== null}
                onClick={() => void send({ reaction: r.key, on: !on }, r.key, on ? `${r.label}: taken back` : r.label)}
              >
                {busy === r.key ? <LoaderCircle aria-hidden size={16} strokeWidth={1.9} className="animate-spin" style={ICON} /> : <Glyph aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
              </button>
            );
          })}
          <span aria-hidden className="mx-1 h-5 w-px bg-border" />
          <button
            type="button"
            className={`${BUTTON} text-muted-foreground`}
            aria-expanded={open}
            aria-controls={boxId}
            aria-label={open ? "Close the note" : "Answer with a note or a reply"}
            title={open ? "Close the note" : "Answer with a note or a reply"}
            onClick={() => setOpen((v) => !v)}
          >
            <MessageSquareReply aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          </button>
        </div>
      )}
      {given.length > 0 && (
        <ul className="space-y-0.5 text-xs text-muted-foreground" aria-label="Reactions to this turn">
          {given.map((r) => {
            const Glyph = REACTION_ICON[r.key];
            return (
              <li key={r.key} className={`flex items-start gap-1.5 ${styles.reaction}`} style={dirVars(r.direction)}>
                <Glyph aria-hidden size={14} strokeWidth={1.9} className="mt-px" style={ICON} />
                <span className="text-muted-foreground">{r.label}: <span className="text-foreground"><Names people={r.held} /></span></span>
              </li>
            );
          })}
        </ul>
      )}
      {answers.length > 0 && (
        <ul className="space-y-1" aria-label="Answers to this turn">
          {answers.map((a) => (
            <li key={a.id} className={`flex items-start gap-1.5 ${a.stance === "does-not-make-sense" ? "text-destructive" : "text-muted-foreground"}`}>
              {a.stance === "makes-sense" ? <ThumbsUp aria-hidden size={14} strokeWidth={1.9} className="mt-0.5" style={ICON} /> : a.stance === "does-not-make-sense" ? <ThumbsDown aria-hidden size={14} strokeWidth={1.9} className="mt-0.5" style={ICON} /> : <MessageSquareReply aria-hidden size={14} strokeWidth={1.9} className="mt-0.5" style={ICON} />}
              <span>
                <span className="font-medium">{a.speaker ? <Link href={personHref(a.speaker)} className="underline underline-offset-4">{a.speaker_name ?? "Someone"}</Link> : (a.speaker_name ?? "Someone")}</span>
                {a.stance === "reply" ? ": " : `: ${STANCE_LABEL[a.stance].toLowerCase()}`}
                {a.note && <>{a.stance === "reply" ? "" : ". "}<span className="whitespace-pre-wrap text-foreground">{a.note}</span></>}
                {" · "}<WhenLabel iso={a.timestamp} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {canAnswer && open && (
        <div id={boxId} className="space-y-2 rounded-md border p-3">
          <Label htmlFor={`${boxId}-note`}>Your note (needed for a reply)</Label>
          <Textarea id={`${boxId}-note`} rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What is right, what is wrong, or what you want to say. On a phone, the keyboard's microphone dictates." />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={busy !== null} onClick={() => answer("makes-sense")}><ThumbsUp aria-hidden className="mr-1.5 h-4 w-4" />{STANCE_LABEL["makes-sense"]}</Button>
            <Button type="button" size="sm" variant="destructive" disabled={busy !== null} onClick={() => answer("does-not-make-sense")}><ThumbsDown aria-hidden className="mr-1.5 h-4 w-4" />{STANCE_LABEL["does-not-make-sense"]}</Button>
            <Button type="button" size="sm" variant="secondary" disabled={busy !== null || !note.trim()} onClick={() => answer("reply")}><Send aria-hidden className="mr-1.5 h-4 w-4" />{STANCE_LABEL.reply}</Button>
            <Button type="button" size="sm" variant="outline" disabled={busy !== null} onClick={() => setOpen(false)} aria-label="Close the note"><X aria-hidden className="h-4 w-4" /></Button>
          </div>
        </div>
      )}
    </div>
  );
}
