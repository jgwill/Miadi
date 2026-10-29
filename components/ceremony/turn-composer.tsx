"use client";

/**
 * Speak a turn in a ceremony: `POST /api/ceremony/<id>/turns`. Shared by the
 * ceremony room and the home page wall, so a turn is spoken the same way
 * wherever the talking piece is picked up. The token's person is the speaker.
 *
 * Uncontrolled by default. The room passes `value` and `onValueChange` because
 * "Ask for a revision" pre-fills the box. Record puts what was said after
 * what is in the box, to read and correct before Speak (jgwill/Miadi#884).
 */

import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/community/client";
import { appendSaid, RecordButton } from "@/components/voice/voice";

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
}

export function TurnComposer({ ceremonyId, onSpoken, value, onValueChange, id = "said", label = "Your turn", hint, rows = 3, autoFocus, onCancel, className = "space-y-2" }: TurnComposerProps) {
  const [own, setOwn] = useState("");
  const said = value ?? own;
  const setSaid = onValueChange ?? setOwn;
  const [busy, setBusy] = useState(false);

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
      <Textarea id={id} required rows={rows} autoFocus={autoFocus} value={said} onChange={(e) => setSaid(e.target.value)} placeholder="Speak. The talking piece is yours." />
      <div className="flex flex-wrap items-center gap-2">
        {hint && <p className="mr-auto text-xs text-muted-foreground">{hint}</p>}
        <RecordButton onText={(t) => setSaid(appendSaid(said, t.text))} disabled={busy} />
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>}
        <Button type="submit" disabled={busy}>{busy ? "Speaking…" : "Speak"}</Button>
      </div>
    </form>
  );
}
