"use client";

/**
 * Ask the wheel's memory from inside a ceremony. Every turn and diary entry
 * already reaches Honcho through the chronicle wheel; this asks it a question
 * and lets the reader choose how far the answer may reach: this ceremony, its
 * circle, or every circle they sit in. The route decides which ceremonies that
 * is and Honcho reads nothing else. jgwill/Miadi#690
 *
 * The answer is drawn by components/memory/memory-answer.tsx, which the home
 * page's circles memory shares; Record turns what is said into the question
 * (jgwill/Miadi#884).
 */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/community/client";
import { MemoryAnswerView, type MemoryAnswer, type MemoryScope } from "@/components/memory/memory-answer";
import { appendSaid, RecordButton } from "@/components/voice/voice";

export type { MemoryAnswer, MemoryScope, MemorySource } from "@/components/memory/memory-answer";

export interface MemoryAskProps {
  ceremonyId: string;
  /** Whether the ceremony is held in a circle; without one, "this circle" is not offered. */
  inCircle: boolean;
  /** What the ceremony is held about (a review, a PDE); with one, "everything held about it" is offered. */
  subject?: { id: string; name: string } | null;
}

const REACH: { value: MemoryScope; label: string; hint: string }[] = [
  { value: "ceremony", label: "This ceremony", hint: "only what was said here" },
  { value: "circle", label: "This circle", hint: "every ceremony held in this circle" },
  { value: "subject", label: "About this subject", hint: "every ceremony you can open that was held about the same subject" },
  { value: "mine", label: "All my circles", hint: "every circle you sit in" },
];

export function MemoryAsk({ ceremonyId, inCircle, subject }: MemoryAskProps) {
  const [question, setQuestion] = useState("");
  const [scope, setScope] = useState<MemoryScope>("ceremony");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MemoryAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await api<MemoryAnswer>(`/api/ceremony/${encodeURIComponent(ceremonyId)}/memory`, { method: "POST", json: { question, scope } });
    setBusy(false);
    if (!r.ok) return setError(r.data.error ?? `HTTP ${r.status}`);
    setResult(r.data);
  }

  const reachLabel = result?.scope === "subject" && subject ? `everything held about ${subject.name}` : REACH.find((r) => r.value === result?.scope)?.label.toLowerCase();
  const offered = REACH.filter((r) => r.value !== "subject" || subject);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ask the circle&apos;s memory</CardTitle>
        <CardDescription>Every turn and diary entry reaches the wheel&apos;s memory. Choose how far the answer may reach.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={ask} className="space-y-3">
          <RadioGroup value={scope} onValueChange={(v) => setScope(v as MemoryScope)} className="flex flex-wrap gap-x-5 gap-y-2" aria-label="How far the answer may reach">
            {offered.map((r) => {
              const disabled = r.value === "circle" && !inCircle;
              const label = r.value === "subject" && subject ? `About ${subject.name}` : r.label;
              return (
                <div key={r.value} className="flex items-center gap-2">
                  <RadioGroupItem id={`reach-${r.value}`} value={r.value} disabled={disabled} />
                  <Label htmlFor={`reach-${r.value}`} className={disabled ? "text-muted-foreground" : undefined} title={r.hint}>{label}</Label>
                </div>
              );
            })}
          </RadioGroup>
          <div className="space-y-1.5">
            <Label htmlFor="memory-question">Your question</Label>
            <Textarea id="memory-question" required rows={2} maxLength={2000} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="What is still unresolved? What did each of us commit to?" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <RecordButton onText={(t) => setQuestion(appendSaid(question, t.text))} disabled={busy} />
            <Button type="submit" variant="secondary" className="max-sm:h-11" disabled={busy || !question.trim()}>{busy ? "The memory is thinking…" : "Ask"}</Button>
          </div>
        </form>

        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}

        {result && <MemoryAnswerView result={result} reachLabel={reachLabel} here={ceremonyId} />}
      </CardContent>
    </Card>
  );
}
