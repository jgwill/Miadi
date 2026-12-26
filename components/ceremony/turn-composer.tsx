"use client";

/**
 * Speak a turn in a ceremony: `POST /api/ceremony/<id>/turns`. Shared by the
 * ceremony room and the home page wall, so a turn is spoken the same way
 * wherever the talking piece is picked up. The token's person is the speaker.
 *
 * Uncontrolled by default. The room passes `value` and `onValueChange` because
 * "Ask for a revision" pre-fills the box. Record puts what was said after
 * what is in the box, to read and correct before Speak (jgwill/Miadi#884).
 *
 * Given the circle's people, `@` offers them as the draft composer does, and
 * the turn links each `@Name` to that person's page (jgwill/Miadi#1061).
 *
 * "Add a piece" puts a finished film or piece of music in what is said, by its
 * address, and the turn plays it (jgwill/Miadi#1430).
 */

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Bot, Feather, LoaderCircle, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/community/client";
import { AddPiece } from "@/components/pieces/add-piece";
import { appendSaid, RecordButton } from "@/components/voice/voice";
import { addPieceAddress } from "@/lib/piece-address";
import { insertMention, mentionAt, mentionCandidates, mentionOf, type MentionPerson } from "@/lib/mentions";

export interface TurnComposerProps {
  ceremonyId: string;
  /** Called after the turn is stored, before the box is cleared. */
  onSpoken?: () => void | Promise<void>;
  value?: string;
  onValueChange?: (value: string) => void;
  /** The textarea's id; the room's "Ask for a revision" focuses `said`. */
  id?: string;
  label?: ReactNode;
  /** One line under the box, e.g. who reads the turn. */
  hint?: ReactNode;
  rows?: number;
  autoFocus?: boolean;
  /** Shows a Cancel button beside Speak. */
  onCancel?: () => void;
  className?: string;
  /** The people `@` offers: the circle's members and who is present, with `being` as the directory says it. */
  people?: readonly (MentionPerson & { being?: "human" | "agent" })[];
}

export function TurnComposer({ ceremonyId, onSpoken, value, onValueChange, id = "said", label = "Your turn", hint, rows = 3, autoFocus, onCancel, className = "space-y-2", people = [] }: TurnComposerProps) {
  const [own, setOwn] = useState("");
  const said = value ?? own;
  const setSaid = onValueChange ?? setOwn;
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const listId = useId();
  const [caret, setCaret] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState<number | null>(null);
  const at = caret === null || people.length === 0 ? null : mentionAt(said, caret);
  const offered = at && dismissed !== at.start ? mentionCandidates(at.query, people).slice(0, 6) : [];
  const shown = offered.length > 0;

  function choose(person: MentionPerson) {
    if (!at) return;
    const next = insertMention(said, at, person);
    setSaid(next.value);
    setCaret(next.caret);
    setActive(0);
    requestAnimationFrame(() => {
      box.current?.focus();
      box.current?.setSelectionRange(next.caret, next.caret);
    });
  }
  function keys(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (!shown) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i + (e.key === "ArrowDown" ? 1 : offered.length - 1)) % offered.length);
    } else if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      choose(offered[Math.min(active, offered.length - 1)]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setDismissed(at!.start);
    }
  }

  async function speak(e: React.FormEvent) {
    e.preventDefault();
    if (!said.trim()) return;
    setBusy(true);
    const r = await api(`/api/ceremony/${encodeURIComponent(ceremonyId)}/turns`, { method: "POST", json: { said } });
    setBusy(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not speak");
    setSaid("");
    await onSpoken?.();
  }

  return (
    <form onSubmit={speak} className={className}>
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        ref={box}
        id={id}
        required
        rows={rows}
        autoFocus={autoFocus}
        value={said}
        onChange={(e) => { setSaid(e.target.value); setCaret(e.target.selectionStart); setActive(0); }}
        onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
        onKeyDown={keys}
        onBlur={() => setTimeout(() => setCaret(null), 150)}
        placeholder={people.length > 0 ? "Speak. The talking piece is yours. @ names someone of the circle." : "Speak. The talking piece is yours."}
        aria-autocomplete={people.length > 0 ? "list" : undefined}
        aria-controls={shown ? listId : undefined}
        aria-activedescendant={shown ? `${listId}-${Math.min(active, offered.length - 1)}` : undefined}
      />
      {shown && (
        <ul id={listId} role="listbox" aria-label="People of the circle" className="max-w-sm overflow-hidden rounded-md border bg-popover text-sm shadow-sm">
          {offered.map((p, i) => {
            const Glyph = p.being === "agent" ? Bot : UserRound;
            return (
              <li key={p.id} id={`${listId}-${i}`} role="option" aria-selected={i === Math.min(active, offered.length - 1)}>
                <button
                  type="button"
                  className={`miadi-press flex min-h-[34px] w-full items-center gap-2 px-2.5 text-left ${i === Math.min(active, offered.length - 1) ? "bg-muted" : ""}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(p)}
                  aria-label={`Name ${p.name}`}
                >
                  <Glyph aria-hidden size={15} strokeWidth={1.9} className="text-muted-foreground" style={{ flex: "0 0 auto" }} />
                  <span className="font-mono text-xs">{mentionOf(p.name)}</span>
                  <span className="min-w-0 truncate text-muted-foreground">{p.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {hint && <p className="mr-auto text-xs text-muted-foreground">{hint}</p>}
        <RecordButton onText={(t) => setSaid(appendSaid(said, t.text))} disabled={busy} />
        <AddPiece onPick={(address) => { setSaid(addPieceAddress(said, address)); box.current?.focus(); }} disabled={busy} />
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}><X aria-hidden className="mr-1.5 h-4 w-4" />Cancel</Button>}
        <Button type="submit" disabled={busy}>{busy ? <LoaderCircle aria-hidden className="mr-1.5 h-4 w-4 animate-spin" /> : <Feather aria-hidden className="mr-1.5 h-4 w-4" />}{busy ? "Speaking…" : "Speak"}</Button>
      </div>
    </form>
  );
}
