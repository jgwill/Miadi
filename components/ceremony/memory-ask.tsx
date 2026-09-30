"use client";

/**
 * Ask the wheel's memory from inside a ceremony. Every turn and diary entry
 * already reaches Honcho through the chronicle wheel; this asks it a question
 * and lets the reader choose how far the answer may reach: this ceremony, its
 * circle, or every circle they sit in. The route decides which ceremonies that
 * is and Honcho reads nothing else. jgwill/Miadi#690
 */

import { useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/community/client";
import { WhenLabel } from "./ceremony-parts";

export type MemoryScope = "ceremony" | "circle" | "subject" | "mine";

export interface MemorySource {
  id: string;
  kind: string;
  speaker: string;
  /** Whose words: a person, an agent holding a seat, or the wheel's own record (jgwill/medicine-wheel#152). */
  speaker_kind?: "person" | "agent" | "wheel" | null;
  content: string;
  created_at: string | null;
  /** `wheel` when the wheel matched its own records, else the memory provider that returned it. */
  provider?: string;
  ceremony: { id: string; title: string; timestamp: string } | null;
}

export interface MemoryAnswer {
  mode: "dialectic" | "search" | "matched" | "empty";
  answer: string | null;
  note?: string | null;
  scope: MemoryScope;
  reached: number;
  sources: MemorySource[];
}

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

/** A projected turn reads "[direction] title\ndescription\n\nprose"; show what was said. */
function said(content: string): string {
  return content.replace(/^\[[a-z]+\]\s[^\n]*\n/, "").trim();
}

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
          <Button type="submit" variant="secondary" disabled={busy || !question.trim()}>{busy ? "The memory is thinking…" : "Ask"}</Button>
        </form>

        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}

        {result && (
          <div className="space-y-3" aria-live="polite">
            {result.mode === "empty" ? (
              <p className="text-sm text-muted-foreground">No ceremony you sit in falls within that reach, so nothing was asked.</p>
            ) : (
              <>
                {result.mode === "dialectic" && result.answer && (
                  <div className="prose prose-sm dark:prose-invert max-w-none rounded-md border p-3">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{result.answer}</ReactMarkdown>
                  </div>
                )}
                {result.mode === "search" && (
                  <p className="text-sm text-muted-foreground">The memory cannot yet keep its reasoning within {reachLabel}, so it was not asked to reason. Here is what was said closest to your question.</p>
                )}
                {result.mode === "matched" && (
                  <p className="text-sm text-muted-foreground">The memory did not answer{result.note ? ` (${result.note})` : ""}. Here are the words recorded on the wheel that are closest to your question.</p>
                )}
                {result.sources.length > 0 && result.sources.every((s) => s.speaker_kind === "agent" || s.speaker_kind === "wheel") && (
                  <p className="text-xs text-muted-foreground">Every source of this answer is what an agent said or the wheel recorded; no person's words are among them.</p>
                )}
                <p className="text-xs text-muted-foreground">
                  Reached {result.reached} {result.reached === 1 ? "ceremony" : "ceremonies"} ({reachLabel}).
                  {result.sources.length > 0 ? " Closest words:" : " Nothing said there is close to your question."}
                </p>
                {result.sources.length > 0 && (
                  <ul className="space-y-2">
                    {result.sources.map((s) => (
                      <li key={s.id} className="rounded-md border p-3 text-sm">
                        <p className="mb-1 text-xs text-muted-foreground">
                          {s.speaker}{s.speaker_kind === "agent" && <span title="Software holds this seat"> · agent</span>} · {s.kind === "beat" ? "turn" : s.kind}
                          {s.created_at && <> · <WhenLabel iso={s.created_at} /></>}
                          {s.ceremony && s.ceremony.id !== ceremonyId && <> · <Link href={`/ceremony/${encodeURIComponent(s.ceremony.id)}`} className="underline">{s.ceremony.title}</Link></>}
                        </p>
                        <p className="line-clamp-4 whitespace-pre-wrap">{said(s.content)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
