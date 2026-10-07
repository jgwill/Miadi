"use client";

/**
 * The home page for a person signed in: the circles they sit in, what was said
 * and written there lately, and the talking piece within reach. Everything is
 * read from `GET /api/wall`; speaking, witnessing and writing go through the
 * ceremony routes the ceremony room uses.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DirectionMark, WhenLabel } from "@/components/ceremony/ceremony-parts";
import { TurnComposer } from "@/components/ceremony/turn-composer";
import { DiaryComposer } from "@/components/ceremony/diary-composer";
import { api } from "@/lib/community/client";
import type { WallKind } from "@/lib/wall";
import { ActivityItem } from "./activity-item";
import { DiarySheet } from "./diary-sheet";
import type { WallFeedItem, WallResponse } from "./types";

const FILTERS: { kind: WallKind; label: string }[] = [
  { kind: "all", label: "Everything" },
  { kind: "turns", label: "Turns" },
  { kind: "diary", label: "Diary" },
  { kind: "ceremonies", label: "Ceremonies" },
];

/** Today's date in the reader's own words, written after mount so the server's locale never shows. */
function Today() {
  const [label, setLabel] = useState("");
  useEffect(() => {
    setLabel(new Intl.DateTimeFormat(navigator.language || "en", { weekday: "long", month: "long", day: "numeric" }).format(new Date()));
  }, []);
  return <p className="min-h-5 text-sm text-muted-foreground">{label}</p>;
}

export function Wall() {
  const [kind, setKind] = useState<WallKind>("all");
  const [data, setData] = useState<WallResponse | null>(null);
  const [items, setItems] = useState<WallFeedItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [diaryFor, setDiaryFor] = useState<string | null>(null);

  const load = useCallback(async (k: WallKind) => {
    const r = await api<WallResponse>(`/api/wall?kind=${k}`);
    if (!r.ok) return setError(r.data.error ?? `HTTP ${r.status}`);
    setError(null);
    setData(r.data);
    setItems(r.data.items);
  }, []);

  useEffect(() => { void load(kind); }, [kind, load]);

  const refresh = useCallback(() => { void load(kind); }, [kind, load]);

  async function earlier() {
    if (!data?.next) return;
    setMore(true);
    const r = await api<WallResponse>(`/api/wall?kind=${kind}&before=${encodeURIComponent(data.next)}`);
    setMore(false);
    if (!r.ok) return setError(r.data.error ?? `HTTP ${r.status}`);
    setData({ ...r.data, ceremonies: { ...data.ceremonies, ...r.data.ceremonies } });
    setItems((seen) => [...seen, ...r.data.items.filter((i) => !seen.some((s) => s.id === i.id && s.kind === i.kind))]);
  }

  const diaryTitle = diaryFor ? data?.ceremonies[diaryFor]?.title : undefined;

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[220px_minmax(0,1fr)_280px]">
        <aside aria-label="Where you sit" className="order-2 min-w-0 lg:order-1">
          <CircleRail data={data} />
        </aside>

        <section aria-labelledby="wall-heading" className="order-1 min-w-0 space-y-4 lg:order-2">
          <div>
            <Today />
            <h1 id="wall-heading" className="text-2xl font-semibold tracking-tight">Your circles today</h1>
          </div>

          {data && <WallComposer data={data} onChanged={refresh} />}

          <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <Button key={f.kind} size="sm" className="rounded-full" variant={kind === f.kind ? "default" : "outline"} aria-pressed={kind === f.kind} onClick={() => setKind(f.kind)}>
                {f.label}
              </Button>
            ))}
          </div>

          {error && <p className="rounded-md border border-destructive/40 p-3 text-sm text-destructive">{error}</p>}
          {!data && !error && <div className="space-y-3"><Skeleton className="h-28 w-full" /><Skeleton className="h-40 w-full" /><Skeleton className="h-28 w-full" /></div>}
          {data && items.length === 0 && (
            <Card><CardContent className="p-6 text-sm text-muted-foreground">
              Nothing here yet. The circles you sit in show their turns and diary entries here. <Link href="/circles" className="underline">See the circles</Link>.
            </CardContent></Card>
          )}

          <ol className="space-y-3">
            {items.map((item) => (
              <li key={`${item.kind}:${item.id}`}>
                <ActivityItem item={item} ceremony={data?.ceremonies[item.ceremony_id]} meId={data?.me.id ?? ""} onChanged={refresh} onOpenDiary={setDiaryFor} />
              </li>
            ))}
          </ol>

          {data?.next && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={earlier} disabled={more}>{more ? "Reading…" : "Show earlier"}</Button>
            </div>
          )}
        </section>

        <aside aria-label="Now" className="order-3 min-w-0 space-y-4">
          <OpenCeremonies data={data} />
          <EpisodesInMotion data={data} />
          <section aria-labelledby="germinating-h" className="rounded-xl border border-dashed p-4">
            <h2 id="germinating-h" className="text-sm font-semibold">Germinating</h2>
            <p className="mt-1 text-sm text-muted-foreground">Production context explorations will appear here: concepts fed in a circle before any episode exists.</p>
          </section>
        </aside>
      </div>

      <DiarySheet ceremonyId={diaryFor} title={diaryTitle} open={diaryFor !== null} onOpenChange={(o) => { if (!o) setDiaryFor(null); }} onChanged={refresh} />
    </main>
  );
}

function CircleRail({ data }: { data: WallResponse | null }) {
  if (!data) return <div className="space-y-2"><Skeleton className="h-8 w-full" /><Skeleton className="h-8 w-full" /><Skeleton className="h-8 w-full" /></div>;
  return (
    <nav aria-label="Circles you sit in" className="space-y-1">
      <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Where you sit</p>
      {data.circles.length === 0 && <p className="px-2 text-sm text-muted-foreground">You sit in no circle yet.</p>}
      {data.circles.slice(0, 12).map((c) => (
        <Link key={c.id} href={`/circles/${encodeURIComponent(c.id)}`} className="flex min-h-10 items-center gap-2 rounded-md px-2 text-sm hover:bg-muted">
          <DirectionMark direction={c.direction} dotOnly />
          <span className="min-w-0 flex-1 truncate">{c.name}</span>
          {c.role === "facilitator" && <span className="text-[11px] text-muted-foreground">facilitator</span>}
        </Link>
      ))}
      <Link href="/circles" className="flex min-h-10 items-center px-2 text-sm text-muted-foreground hover:underline">All circles</Link>
    </nav>
  );
}

function OpenCeremonies({ data }: { data: WallResponse | null }) {
  const open = (data?.open ?? []).map((id) => data!.ceremonies[id]).filter(Boolean);
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">Open ceremonies</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {!data && <Skeleton className="h-12 w-full" />}
        {data && open.length === 0 && <p className="text-sm text-muted-foreground">No ceremony is open in your circles.</p>}
        {open.map((c) => (
          <Link key={c.id} href={`/ceremony/${encodeURIComponent(c.id)}`} className="flex gap-2 text-sm hover:underline">
            <span className="mt-1.5"><DirectionMark direction={c.direction} dotOnly /></span>
            <span className="min-w-0">
              <span className="line-clamp-2">{c.title}</span>
              <span className="block text-xs text-muted-foreground">{c.circle_name ?? "no circle"} · <WhenLabel iso={c.latest_at} /></span>
            </span>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}

function EpisodesInMotion({ data }: { data: WallResponse | null }) {
  if (!data || data.episodes.length === 0) return null;
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">Episodes in motion</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        {data.episodes.map((e) => (
          <Link key={e.episode_path} href={`/chronicle/${encodeURIComponent(e.episode_path)}`} className="block text-sm hover:underline">
            {[e.number !== undefined ? `Episode ${e.number}` : e.episode_path, e.title].filter(Boolean).join(" · ")}
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}

/** Speak or write in one of the open ceremonies of your circles, from the top of the wall. */
function WallComposer({ data, onChanged }: { data: WallResponse; onChanged: () => void }) {
  const choices = useMemo(() => data.open.map((id) => data.ceremonies[id]).filter((c) => c && c.can.speak), [data]);
  const [where, setWhere] = useState<string>("");
  const [mode, setMode] = useState<"turn" | "diary">("turn");
  useEffect(() => {
    if (!choices.some((c) => c.id === where)) setWhere(choices[0]?.id ?? "");
  }, [choices, where]);
  if (choices.length === 0) return null;
  const chosen = choices.find((c) => c.id === where);
  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-[1_1_14rem] space-y-1.5">
            <Label htmlFor="wall-where">Where</Label>
            <Select value={where} onValueChange={setWhere}>
              <SelectTrigger id="wall-where" className="w-full"><SelectValue placeholder="Choose a ceremony" /></SelectTrigger>
              <SelectContent>
                {choices.map((c) => <SelectItem key={c.id} value={c.id}>{c.circle_name ? `${c.circle_name} · ` : ""}{c.title.length > 70 ? `${c.title.slice(0, 70)}…` : c.title}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div role="group" aria-label="Kind" className="inline-flex overflow-hidden rounded-md border">
            <Button type="button" size="sm" className="rounded-none" variant={mode === "turn" ? "default" : "ghost"} aria-pressed={mode === "turn"} onClick={() => setMode("turn")}>Turn</Button>
            <Button type="button" size="sm" className="rounded-none" variant={mode === "diary" ? "default" : "ghost"} aria-pressed={mode === "diary"} onClick={() => setMode("diary")}>Diary entry</Button>
          </div>
        </div>
        {chosen && (mode === "turn" ? (
          <TurnComposer key={`t-${chosen.id}`} ceremonyId={chosen.id} id="wall-said" label="Speak in this circle" rows={2} hint={chosen.circle_name ? `Everyone seated in ${chosen.circle_name} reads it.` : undefined} onSpoken={onChanged} />
        ) : (
          <DiaryComposer key={`d-${chosen.id}`} ceremonyId={chosen.id} idPrefix="wall-top-entry" onWritten={onChanged} />
        ))}
      </CardContent>
    </Card>
  );
}
