"use client";

/**
 * The Search Center: one box that reads what was typed or said and looks in
 * every place the Factory keeps things. A Miadi address opens its page; any
 * other words are looked for in your research (inquiries, delivered reports,
 * requests), can be asked of your circles' memory, and can be followed as a
 * cluster, RedStone or Lattice key, the lookups that used to sit in the top
 * bar. Phase 1 of jgwill/Miadi#884: each source is a section a later phase
 * can rank.
 */

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, BrainCircuit, CircleX, KeyRound, Link2, MessagesSquare, Search, Telescope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/community/client";
import { clusterHref, latticeHref, redstoneHref } from "@/lib/nav-keys";
import type { ResearchItem, ResearchReading } from "@/lib/research";
import { NavKeyPanel } from "@/components/nav/nav-key-panel";
import { MemoryAnswerView, MemoryPromptLine, type MemoryAnswer } from "@/components/memory/memory-answer";
import { appendSaid, RecordButton } from "@/components/voice/voice";

const ADDRESS = /^(miadi-[a-z]+|rise):\/{0,2}\S+$/i;

/** `/research`'s own anchor for an item (app/research/page.tsx). */
const researchAnchor = (ref: string) => `/research#r-${ref.replace(/[^\w-]/g, "-")}`;

/** Every word of the query is found in the item's title, status, kind or refs. */
export function matchesResearch(item: Pick<ResearchItem, "title" | "status" | "kind" | "refs">, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return false;
  const hay = [item.title, item.status, item.kind.replace(/_/g, " "), ...item.refs].join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
}

export function SearchCenter() {
  const params = useSearchParams();
  const router = useRouter();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [submitted, setSubmitted] = useState(params.get("q") ?? "");

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    const q = query.trim();
    setSubmitted(q);
    router.replace(q ? `/search?q=${encodeURIComponent(q)}` : "/search", { scroll: false });
  }

  const isAddress = ADDRESS.test(submitted);

  return (
    <div className="space-y-6">
      <form role="search" onSubmit={submit} className="space-y-2">
        <label htmlFor="search-center-q" className="text-sm font-medium">Search the Factory</label>
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-0 flex-[1_1_18rem]">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              id="search-center-q"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Words, a question, or an address like miadi-chronicle://564"
              className="h-11 pl-9 text-base"
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          {/* Record mounts after hydration; the reserved width keeps Search from jumping (review U7). */}
          <span className="min-w-[6.5rem] [&_button]:h-11">
            <RecordButton onText={(t) => setQuery(appendSaid(query, t.text))} />
          </span>
          <Button type="submit" className="h-11">Search</Button>
        </div>
        <p className="text-xs text-muted-foreground">Looks in your research, can ask your circles&apos; memory, opens Miadi addresses, and follows cluster, RedStone and Lattice keys.</p>
      </form>

      {submitted && isAddress && <AddressResult uri={submitted} />}
      {submitted && !isAddress && (
        <div className="grid gap-4 lg:grid-cols-2">
          <ResearchResults query={submitted} />
          <MemoryResult key={submitted} query={submitted} />
          <KeyResults query={submitted} className="lg:col-span-2" />
        </div>
      )}
      {!submitted && (
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><KeyRound className="size-4" aria-hidden="true" />Keys</CardTitle><CardDescription className="text-xs">Paste a RedStone or Lattice key to open it, or search the box above for a cluster.</CardDescription></CardHeader>
            <CardContent className="-mx-4 -mb-3"><NavKeyPanel /></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Telescope className="size-4" aria-hidden="true" />Where it looks</CardTitle></CardHeader>
            <CardContent className="space-y-1.5 text-sm text-muted-foreground">
              <p><Link href="/research" className="underline">My Research</Link>: inquiries, delivered reports and requests.</p>
              <p>Your circles&apos; memory: every ceremony of every circle you sit in.</p>
              <p>Miadi addresses: episodes, circles, ceremonies, reviews, foundations.</p>
              <p>Cluster, RedStone and Lattice keys.</p>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

interface Resolved {
  ok: boolean;
  error?: string;
  wheelRef?: { kind: string; id: string; route: string };
  resolution?: { resolved: boolean; target?: { name?: string; number?: number; title?: string; route?: string } };
  artefact?: { kind: string; title?: string; route?: string; exists?: boolean };
}

function AddressResult({ uri }: { uri: string }) {
  const [r, setR] = useState<Resolved | null>(null);
  useEffect(() => {
    setR(null);
    void api<Resolved>(`/api/chronicle/resolve?uri=${encodeURIComponent(uri)}`).then((res) => setR(res.data));
  }, [uri]);
  const route = r?.wheelRef?.route ?? r?.resolution?.target?.route ?? r?.artefact?.route;
  const label = r?.wheelRef ? `${r.wheelRef.kind} ${r.wheelRef.id}` : r?.resolution?.target ? [r.resolution.target.number !== undefined ? `Episode ${r.resolution.target.number}` : r.resolution.target.name, r.resolution.target.title].filter(Boolean).join(" · ") : r?.artefact?.title ?? r?.artefact?.kind;
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Link2 className="size-4" aria-hidden="true" />Address</CardTitle><CardDescription className="break-all font-mono text-xs">{uri}</CardDescription></CardHeader>
      <CardContent className="text-sm">
        {!r && <p className="text-muted-foreground">Resolving…</p>}
        {r && route && r.ok !== false && <Button asChild className="h-11"><Link href={route}>Open {label ?? "it"}</Link></Button>}
        {r && (!route || r.ok === false) && <p className="text-destructive">{r.error ?? "That address resolves to nothing you can open here."}</p>}
      </CardContent>
    </Card>
  );
}

function ResearchResults({ query }: { query: string }) {
  const [reading, setReading] = useState<ResearchReading | null>(null);
  const [state, setState] = useState<"loading" | "signed-out" | "error" | "ready">("loading");
  useEffect(() => {
    void api<ResearchReading>("/api/research").then((r) => {
      if (r.status === 401 || r.status === 403) return setState("signed-out");
      if (!r.ok) return setState("error");
      setReading(r.data);
      setState("ready");
    });
  }, []);
  const hits = useMemo(() => (reading?.threads ?? []).flatMap((t) => t.items.map((i) => ({ ...i, thread: t.title }))).filter((i) => matchesResearch(i, query)).slice(0, 8), [reading, query]);
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Telescope className="size-4" aria-hidden="true" />In your research</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm">
        {state === "loading" && <p className="text-muted-foreground">Reading your research…</p>}
        {state === "signed-out" && <p className="text-muted-foreground">My Research belongs to a person. <Link href="/me" className="underline">Sign in at /me</Link>.</p>}
        {state === "error" && <p className="text-destructive">Your research could not be read.</p>}
        {state === "ready" && hits.length === 0 && <p className="text-muted-foreground">Nothing in your research names all of those words. <Link href="/research" className="underline">Open My Research</Link></p>}
        {hits.length > 0 && (
          <ul className="space-y-2">
            {hits.map((i) => (
              <li key={i.ref}>
                <Link href={researchAnchor(i.ref)} className="block rounded-md border p-2.5 hover:bg-muted">
                  <span className="block text-xs text-muted-foreground">{i.kind.replace(/_/g, " ")} · {i.status}</span>
                  <span className="line-clamp-2">{i.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{i.thread}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/** The conversation the home door kept this question in (jgwill/medicine-wheel#174). */
const conversationOf = (r: MemoryAnswer): string | null => ((r as MemoryAnswer & { conversation?: { id?: string } }).conversation?.id ?? null);

function MemoryResult({ query }: { query: string }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<MemoryAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function ask() {
    setBusy(true);
    setError(null);
    const r = await api<MemoryAnswer>("/api/circles/memory", { method: "POST", json: { question: query } });
    setBusy(false);
    if (!r.ok) return setError(r.status === 401 || r.status === 403 ? "Asking the memory needs a person who may ask it. Sign in at /me." : (r.data.error ?? `HTTP ${r.status}`));
    setResult(r.data);
  }
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><BrainCircuit className="size-4" aria-hidden="true" />Your circles&apos; memory</CardTitle><CardDescription className="text-xs">Asked only when you choose: the memory reasons, which takes a moment.</CardDescription></CardHeader>
      <CardContent className="space-y-3 text-sm">
        {!result && <Button type="button" variant="secondary" onClick={ask} disabled={busy} className="h-auto min-h-11 whitespace-normal text-left">{busy ? "The memory is thinking…" : `Ask your circles: “${query}”`}</Button>}
        {error && <p className="flex items-center gap-1.5 text-red-700 dark:text-[#ff7b72]" role="alert"><CircleX className="size-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />{error}</p>}
        {result && <><MemoryAnswerView result={result} reachLabel="every circle you sit in" groupByCircle /><MemoryPromptLine result={result} /></>}
        {result && conversationOf(result) && (
          <Link href={`/?conversation=${encodeURIComponent(conversationOf(result)!)}`} className="miadi-row miadi-press flex min-h-10 items-center gap-2 rounded-[10px] border py-[3px] pl-2.5 pr-[3px] text-sm" title="Kept as a conversation: reply to it on your home page" aria-label={`Kept as a conversation: ${query}. Reply to it on your home page`}>
            <MessagesSquare className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.9} aria-hidden="true" />
            <span className="shrink-0 text-xs text-muted-foreground">kept</span>
            <span className="min-w-0 flex-1 truncate text-[#d4a843]">{query}</span>
            <span className="inline-flex size-[34px] shrink-0 items-center justify-center"><ArrowUpRight className="size-4" strokeWidth={1.9} aria-hidden="true" /></span>
          </Link>
        )}
      </CardContent>
    </Card>
  );
}

function KeyResults({ query, className }: { query: string; className?: string }) {
  const rows = [
    { label: "Cluster keys matching", href: clusterHref(query) },
    { label: "RedStone key", href: redstoneHref(query) },
    { label: "Lattice key", href: latticeHref(query) },
  ].filter((r): r is { label: string; href: string } => !!r.href);
  return (
    <Card className={className}>
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><KeyRound className="size-4" aria-hidden="true" />As a key</CardTitle></CardHeader>
      <CardContent className="flex flex-wrap gap-2 text-sm">
        {rows.map((r) => (
          <Button key={r.label} asChild variant="outline" className="h-auto min-h-11 max-w-full whitespace-normal">
            <Link href={r.href}><span className="text-muted-foreground">{r.label}</span>&nbsp;<span className="break-all font-mono text-xs">{query}</span></Link>
          </Button>
        ))}
      </CardContent>
    </Card>
  );
}
