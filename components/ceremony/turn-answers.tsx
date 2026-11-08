"use client";

/**
 * Under one turn: the answers people gave it (it makes sense, or it does not,
 * with a note, or a reply that judges nothing), and the form to give one. The
 * voices that spoke the turn reply here too. `POST
 * /api/ceremony/<id>/turns/<turnId>/respond` (lib/turn-response.ts).
 *
 * Made for circles where agents speak, such as Ava and Mia's dialogue about a
 * session (Episode 553): a person reinforces a turn that is right and corrects
 * one that is not, so the next dialogue starts from what the people said.
 * When a person answers a turn more than once, the latest answer counts.
 * On a phone, the keyboard's microphone dictates the note.
 */

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/community/client";
import { STANCE_LABEL, type AnswerKind } from "@/lib/turn-response";
import { WhenLabel } from "./ceremony-parts";

export interface TurnAnswer {
  id: string;
  stance: AnswerKind;
  note?: string;
  speaker_name?: string;
  timestamp: string;
}

export interface TurnAnswersProps {
  ceremonyId: string;
  turnId: string;
  answers: TurnAnswer[];
  /** Given when the reader may answer this turn now. */
  canAnswer: boolean;
  onAnswered?: () => void | Promise<void>;
}

export function TurnAnswers({ ceremonyId, turnId, answers, canAnswer, onAnswered }: TurnAnswersProps) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<AnswerKind | null>(null);
  const boxId = `answer-${turnId}`;

  async function answer(stance: AnswerKind) {
    setBusy(stance);
    try {
      const r = await api(`/api/ceremony/${encodeURIComponent(ceremonyId)}/turns/${encodeURIComponent(turnId)}/respond`, { method: "POST", json: { stance, note } });
      if (!r.ok) return toast.error(r.data.error ?? "Could not answer");
      toast.success(STANCE_LABEL[stance]);
      setNote("");
      setOpen(false);
      await onAnswered?.();
    } catch {
      toast.error("Could not reach Miadi");
    } finally {
      setBusy(null);
    }
  }

  if (answers.length === 0 && !canAnswer) return null;
  return (
    <div className="space-y-2 text-sm">
      {answers.length > 0 && (
        <ul className="space-y-1" aria-label="Answers to this turn">
          {answers.map((a) => (
            <li key={a.id} className={a.stance === "does-not-make-sense" ? "text-destructive" : "text-muted-foreground"}>
              <span className="font-medium">{a.speaker_name ?? "Someone"}</span>
              {a.stance === "reply" ? ": " : `: ${STANCE_LABEL[a.stance].toLowerCase()}`}
              {a.note && <>{a.stance === "reply" ? "" : ". "}<span className="whitespace-pre-wrap text-foreground">{a.note}</span></>}
              {" · "}<WhenLabel iso={a.timestamp} />
            </li>
          ))}
        </ul>
      )}
      {canAnswer && !open && (
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>Answer this turn</Button>
      )}
      {canAnswer && open && (
        <div className="space-y-2 rounded-md border p-3">
          <Label htmlFor={boxId}>Your note (needed for a reply)</Label>
          <Textarea id={boxId} rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What is right, what is wrong, or what you want to say. On a phone, the keyboard's microphone dictates." />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={busy !== null} onClick={() => answer("makes-sense")}>{busy === "makes-sense" ? "Sending…" : STANCE_LABEL["makes-sense"]}</Button>
            <Button type="button" size="sm" variant="destructive" disabled={busy !== null} onClick={() => answer("does-not-make-sense")}>{busy === "does-not-make-sense" ? "Sending…" : STANCE_LABEL["does-not-make-sense"]}</Button>
            <Button type="button" size="sm" variant="secondary" disabled={busy !== null || !note.trim()} onClick={() => answer("reply")}>{busy === "reply" ? "Sending…" : STANCE_LABEL.reply}</Button>
            <Button type="button" size="sm" variant="outline" disabled={busy !== null} onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  );
}
