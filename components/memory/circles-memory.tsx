"use client";

/**
 * Ask the memory of every circle you sit in, from the home page: no circle or
 * ceremony to choose. On a wide screen the box sits in the right rail and the
 * answer opens in a sheet beside the wall; on a phone one folded line opens a
 * drawer holding the box and the answer. Record turns what you say into the
 * question, Hear reads the answer, and the prompt the memory was asked with is
 * shown and can be edited for one ask (an admin saves it as a new version).
 * Talks to `POST /api/circles/memory` and `/api/circles/memory/prompt` by
 * itself. jgwill/Miadi#884
 */

import { useCallback, useEffect, useId, useState } from "react";
import { BrainCircuit } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/community/client";
import { appendSaid, RecordButton } from "@/components/voice/voice";
import { MemoryAnswerView, MemoryPromptLine, type MemoryAnswer } from "./memory-answer";

const ENDPOINT = "/api/circles/memory";

interface PromptState {
  name: string;
  text: string;
  version: number | null;
  source: "provider" | "built-in";
  note?: string;
  variables: Record<string, string>;
  can_save: boolean;
  url?: string | null;
}

/** The asking, shared by the rail panel and the phone drawer. */
function useCirclesMemory() {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MemoryAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [template, setTemplate] = useState<string | null>(null);
  const ask = useCallback(async (q: string) => {
    if (!q.trim()) return false;
    setBusy(true);
    setError(null);
    const r = await api<MemoryAnswer>(ENDPOINT, { method: "POST", json: { question: q, ...(template !== null ? { template } : {}) } });
    setBusy(false);
    if (!r.ok) {
      setError(r.data.error ?? `HTTP ${r.status}`);
      return false;
    }
    setAsked(q);
    setResult(r.data);
    return true;
  }, [template]);
  return { question, setQuestion, asked, busy, result, error, ask, template, setTemplate };
}

type Asking = ReturnType<typeof useCirclesMemory>;

function AskForm({ m, onAsked, rows = 2, autoFocus }: { m: Asking; onAsked?: () => void; rows?: number; autoFocus?: boolean }) {
  // The rail panel and the phone line are both mounted (one hidden), so each box needs its own id (review U1).
  const qid = useId();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (await m.ask(m.question)) onAsked?.();
  }
  return (
    <form onSubmit={submit} className="space-y-2">
      <Label htmlFor={qid} className="sr-only">Your question to your circles&apos; memory</Label>
      <Textarea
        id={qid}
        data-memory-question=""
        rows={rows}
        maxLength={2000}
        autoFocus={autoFocus}
        value={m.question}
        onChange={(e) => m.setQuestion(e.target.value)}
        onKeyDown={(e) => {
          // Enter asks; Shift+Enter starts a new line.
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
        }}
        placeholder="What is still unresolved across my circles?"
      />
      <div className="flex flex-wrap items-center gap-2">
        <RecordButton onText={(t) => m.setQuestion(appendSaid(m.question, t.text))} disabled={m.busy} />
        <Button type="submit" className="max-sm:h-11" disabled={m.busy || !m.question.trim()}>{m.busy ? "The memory is thinking…" : "Ask"}</Button>
        {m.template !== null && <span className="text-xs text-muted-foreground">with your edited prompt</span>}
      </div>
      {m.error && <p className="text-sm text-destructive" role="alert">{m.error}</p>}
    </form>
  );
}

/** The answer, what it was asked with, and the template to read or change. */
function AnswerBody({ m, of }: { m: Asking; of?: number }) {
  return (
    <div className="space-y-4">
      {m.result && (
        <>
          <p className="rounded-md bg-muted/60 px-3 py-2 text-sm"><span className="text-muted-foreground">You asked: </span>{m.asked}</p>
          <MemoryAnswerView result={m.result} ofCircles={of} reachLabel={of === undefined ? "every circle you sit in" : undefined} groupByCircle />
          <MemoryPromptLine result={m.result} />
        </>
      )}
      <PromptEditor m={m} />
    </div>
  );
}

/** The memory's prompt template: read it, change it for your next ask, or save it as a new version (admins). */
function PromptEditor({ m }: { m: Asking }) {
  const tid = useId();
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<PromptState | null>(null);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || saved) return;
    void api<PromptState>(`${ENDPOINT}/prompt`).then((r) => {
      if (!r.ok) return setStatus({ tone: "error", text: r.data.error ?? `HTTP ${r.status}` });
      setSaved(r.data);
      setDraft(m.template ?? r.data.text);
    });
  }, [open, saved, m.template]);

  async function save() {
    setSaving(true);
    const r = await api<PromptState & { saved: number }>(`${ENDPOINT}/prompt`, { method: "PUT", json: { text: draft } });
    setSaving(false);
    if (!r.ok) return setStatus({ tone: "error", text: r.data.error ?? `HTTP ${r.status}` });
    setSaved(r.data);
    m.setTemplate(null);
    setStatus({ tone: "ok", text: `Saved as version ${r.data.saved}. Every ask uses it from now on.` });
  }

  return (
    <details className="rounded-md border px-3 py-2 text-sm" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary className="cursor-pointer select-none text-xs text-muted-foreground">
        The prompt the memory is asked with{saved ? ` · ${saved.version !== null ? `v${saved.version}` : "built-in"}` : ""}
      </summary>
      {saved && (
        <div className="mt-3 space-y-2">
          {saved.note && <p className="text-xs text-muted-foreground">{saved.note}</p>}
          <Label htmlFor={tid} className="text-xs">Template</Label>
          <Textarea id={tid} rows={9} value={draft} onChange={(e) => setDraft(e.target.value)} className="font-mono text-xs" />
          <p className="text-xs text-muted-foreground">
            It may name {Object.entries(saved.variables).map(([k, v], i) => <span key={k}>{i > 0 && ", "}<code>{`{{${k}}}`}</code> ({v})</span>)}.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => { m.setTemplate(draft === saved.text ? null : draft); setStatus({ tone: "ok", text: draft === saved.text ? "Your next ask uses the saved template." : "Your next ask uses this wording. Nothing is saved." }); }}>Use for my next ask</Button>
            {saved.can_save && <Button type="button" size="sm" onClick={save} disabled={saving || !draft.trim() || draft === saved.text}>{saving ? "Saving…" : "Save as a new version"}</Button>}
            {m.template !== null && <Button type="button" size="sm" variant="ghost" onClick={() => { m.setTemplate(null); setDraft(saved.text); setStatus(null); }}>Back to the saved one</Button>}
            {saved.url && <a href={saved.url} target="_blank" rel="noreferrer" className="self-center text-xs underline">its versions</a>}
          </div>
          {status && <p className={status.tone === "error" ? "text-xs text-destructive" : "text-xs text-muted-foreground"} role="status">{status.text}</p>}
        </div>
      )}
      {!saved && status && <p className="mt-2 text-xs text-destructive">{status.text}</p>}
    </details>
  );
}

export interface CirclesMemoryProps {
  /** "panel": a card in the right rail, the answer in a sheet. "line": one folded line opening a drawer, for phones. */
  layout: "panel" | "line";
  /** How many circles the person sits in, for the card's line. */
  circles?: number;
  className?: string;
}

export function CirclesMemory({ layout, circles, className }: CirclesMemoryProps) {
  const m = useCirclesMemory();
  const [open, setOpen] = useState(false);
  const reach = circles !== undefined ? `Every ceremony of the ${circles} ${circles === 1 ? "circle" : "circles"} you sit in.` : "Every ceremony of every circle you sit in.";

  if (layout === "line") {
    return (
      <div className={className}>
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="flex min-h-12 w-full items-center gap-3 rounded-xl border bg-card px-4 text-left text-sm text-muted-foreground shadow-sm transition-colors hover:bg-muted/50">
          <BrainCircuit className="size-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate">{m.result ? `Your circles answered: ${m.asked}` : "Ask your circles’ memory…"}</span>
        </button>
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerContent className="max-h-[92vh]">
            <DrawerHeader className="text-left">
              <DrawerTitle>Ask your circles&apos; memory</DrawerTitle>
              <DrawerDescription>{reach}</DrawerDescription>
            </DrawerHeader>
            <div className="space-y-4 overflow-y-auto px-4 pb-6">
              <AskForm m={m} rows={3} />
              <AnswerBody m={m} of={circles} />
            </div>
          </DrawerContent>
        </Drawer>
      </div>
    );
  }

  return (
    <Card className={className}>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm"><BrainCircuit className="size-4" aria-hidden="true" />Ask your circles&apos; memory</CardTitle>
        <CardDescription className="text-xs">{reach}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <AskForm m={m} onAsked={() => setOpen(true)} />
        {m.result && (
          <button type="button" onClick={() => setOpen(true)} className="w-full rounded-md border px-3 py-2 text-left text-xs hover:bg-muted">
            <span className="text-muted-foreground">Last answer · </span>
            <span className="line-clamp-2">{m.asked}</span>
          </button>
        )}
      </CardContent>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader className="text-left">
            <SheetTitle>Your circles&apos; memory</SheetTitle>
            <SheetDescription>{reach}</SheetDescription>
          </SheetHeader>
          <div className="mt-4"><AnswerBody m={m} of={circles} /></div>
        </SheetContent>
      </Sheet>
    </Card>
  );
}
