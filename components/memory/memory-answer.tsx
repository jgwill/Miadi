"use client";

/**
 * What the wheel's memory answered, shown the same way wherever it is asked:
 * the ceremony room, the home page, any page that asks. The reasoned answer
 * (with Hear), why a fallback answered when one did, and the closest words,
 * grouped by circle when the reach spans circles. jgwill/Miadi#690, jgwill/Miadi#884
 */

import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { DirectionMark, WhenLabel } from "@/components/ceremony/ceremony-parts";
import { Hear } from "@/components/voice/voice";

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
  /** The circle the ceremony was held in, when the door names it (`/api/circles/memory`). */
  circle?: { id: string; name: string; direction: string } | null;
}

export interface MemoryAnswer {
  mode: "dialectic" | "search" | "matched" | "empty";
  answer: string | null;
  note?: string | null;
  scope: MemoryScope;
  reached: number;
  /** How many circles the reach spanned, when the door counts them. */
  circles?: number;
  sources: MemorySource[];
  /** What the memory was asked (`/api/circles/memory`): the template's version and the rendered prompt. */
  prompt?: { name: string; version: number | null; source: "provider" | "built-in" | "edited"; prompted: boolean; text?: string };
  trace?: { id: string; url?: string | null };
}

/** A projected turn reads "[direction] title\ndescription\n\nprose"; show what was said. */
export function said(content: string): string {
  return content.replace(/^\[[a-z]+\]\s[^\n]*\n/, "").trim();
}

export interface MemoryAnswerViewProps {
  result: MemoryAnswer;
  /** How far the answer reached, in words: "this circle", "every circle you sit in". */
  reachLabel?: string;
  /** The ceremony the reader is in; its own sources are not linked back to it. */
  here?: string;
  /** Group the closest words under their circle. */
  groupByCircle?: boolean;
  /** How many circles the person sits in, so the count reads "27 of your 34 circles". */
  ofCircles?: number;
}

export function MemoryAnswerView({ result, reachLabel, here, groupByCircle = false, ofCircles }: MemoryAnswerViewProps) {
  if (result.mode === "empty") {
    return <p className="text-sm text-muted-foreground">No ceremony you sit in falls within that reach, so nothing was asked.</p>;
  }
  const groups = groupByCircle ? groupSources(result.sources) : [{ key: "all", circle: null, sources: result.sources }];
  const circles = result.circles === undefined ? "" : ofCircles !== undefined ? ` in ${result.circles} of your ${ofCircles} circles` : ` in ${result.circles} ${result.circles === 1 ? "circle" : "circles"}`;
  const reached = `${result.reached} ${result.reached === 1 ? "ceremony" : "ceremonies"}${circles}`;
  return (
    <div className="space-y-3" aria-live="polite">
      {result.mode === "dialectic" && result.answer && (
        <div className="rounded-md border p-3">
          <div className="prose prose-sm max-w-none break-words dark:prose-invert">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{result.answer}</ReactMarkdown>
          </div>
          <div className="mt-2 flex justify-end"><Hear text={result.answer} /></div>
        </div>
      )}
      {result.mode === "search" && (
        <p className="text-sm text-muted-foreground">The memory cannot yet keep its reasoning within {reachLabel ?? "that reach"}, so it was not asked to reason. Here is what was said closest to your question.</p>
      )}
      {result.mode === "matched" && (
        <p className="text-sm text-muted-foreground">The memory did not answer{result.note ? ` (${result.note})` : ""}. Here are the words recorded on the wheel that are closest to your question.</p>
      )}
      {result.sources.length > 0 && result.sources.every((s) => s.speaker_kind === "agent" || s.speaker_kind === "wheel") && (
        <p className="text-xs text-muted-foreground">Every source of this answer is what an agent said or the wheel recorded; no person&apos;s words are among them.</p>
      )}
      <p className="text-xs text-muted-foreground">
        Reached {reached}{reachLabel ? ` (${reachLabel})` : ""}.
        {result.sources.length > 0 ? " Closest words:" : " Nothing said there is close to your question."}
      </p>
      {groups.map((g) => (
        <section key={g.key} className="space-y-2" aria-label={g.circle ? g.circle.name : undefined}>
          {g.circle && (
            <Link href={`/circles/${encodeURIComponent(g.circle.id)}`} className="flex items-center gap-2 text-xs font-medium text-muted-foreground hover:underline">
              <DirectionMark direction={g.circle.direction} dotOnly />
              <span className="truncate">{g.circle.name}</span>
            </Link>
          )}
          <ul className="space-y-2">
            {g.sources.map((s) => (
              <li key={s.id} className="rounded-md border p-3 text-sm">
                <p className="mb-1 text-xs text-muted-foreground">
                  {s.speaker || "someone"}{s.speaker_kind === "agent" && <span title="Software holds this seat"> · agent</span>} · {s.kind === "beat" ? "turn" : s.kind}
                  {s.created_at && <> · <WhenLabel iso={s.created_at} /></>}
                  {s.ceremony && s.ceremony.id !== here && <> · <Link href={`/ceremony/${encodeURIComponent(s.ceremony.id)}`} className="underline">{s.ceremony.title}</Link></>}
                </p>
                <p className="line-clamp-4 whitespace-pre-wrap break-words">{said(s.content)}</p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function groupSources(sources: MemorySource[]) {
  const groups = new Map<string, { key: string; circle: MemorySource["circle"]; sources: MemorySource[] }>();
  for (const s of sources) {
    const key = s.circle?.id ?? "none";
    if (!groups.has(key)) groups.set(key, { key, circle: s.circle ?? null, sources: [] });
    groups.get(key)!.sources.push(s);
  }
  return [...groups.values()];
}

/** What the memory was asked: the template's version and, unfolded, the rendered prompt. */
export function MemoryPromptLine({ result }: { result: MemoryAnswer }) {
  const p = result.prompt;
  if (!p) return null;
  const which = p.source === "edited" ? "your edited template" : p.source === "built-in" ? "the built-in template" : `template v${p.version}`;
  return (
    <details className="rounded-md border px-3 py-2 text-xs text-muted-foreground">
      <summary className="cursor-pointer select-none">
        Asked with {which}{p.prompted ? "" : " (the memory provider did not use it; the question was asked as typed)"}
        {result.trace?.url && <> · <a href={result.trace.url} target="_blank" rel="noreferrer" className="underline">trace</a></>}
      </summary>
      {p.text && <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed">{p.text}</pre>}
    </details>
  );
}
