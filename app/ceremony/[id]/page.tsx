"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorNote, Loading, PageShell } from "@/components/community/page-shell";
import { api, type Ceremony } from "@/lib/community/client";

type Turn = { id: string; title: string; prose?: string; description: string; timestamp: string; speaker?: string; speaker_name?: string; witnesses?: string[]; witness_names: string[] };
type Entry = { id: string; participant: string; phase: string; entryType: string; content: string; timestamp: string; metadata?: { participant_name?: string } };
type View = {
  ceremony: Ceremony;
  episode: { episode_path: string; episode_number?: number } | null;
  circle: { id: string; name: string; members: { person_id: string; role: string; name: string }[] } | null;
  turns: Turn[];
  diary: Entry[];
  closing: { id: string; intentions: string[]; timestamp: string } | null;
  closed: boolean;
  names: Record<string, string>;
  me: { id: string; name: string; role: string; member: boolean; facilitator: boolean } | null;
  can: { speak: boolean; witness: boolean; diary: boolean; close: boolean };
};

const PHASES = [["miigwechiwendam", "Miigwechiwendam · sacred space"], ["nindokendaan", "Nindokendaan · gathering"], ["ningwaab", "Ningwaab · integration"], ["nindoodam", "Nindoodam · creative expression"], ["migwech", "Migwech · closing"]];
const ENTRY_TYPES = ["intention", "observation", "hypothesis", "data", "synthesis", "action", "reflection", "learning"];

export default function CeremonyPage() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const [entry, setEntry] = useState({ phase: "nindokendaan", entryType: "reflection", content: "" });
  const [learnings, setLearnings] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await api<View>(`/api/ceremony/${encodeURIComponent(id)}`);
    if (!r.ok) return setError(r.data.error ?? `HTTP ${r.status}`);
    setView(r.data);
    setError(null);
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  async function speak(e: React.FormEvent) {
    e.preventDefault();
    setBusy("speak");
    const r = await api(`/api/ceremony/${encodeURIComponent(id)}/turns`, { method: "POST", json: { said } });
    setBusy(null);
    if (!r.ok) return toast.error(r.data.error ?? "Could not speak");
    setSaid("");
    await load();
  }
  async function witness(beatId: string) {
    const r = await api(`/api/ceremony/${encodeURIComponent(id)}/turns/${encodeURIComponent(beatId)}/witness`, { method: "POST", json: {} });
    if (!r.ok) return toast.error(r.data.error ?? "Could not witness");
    toast.success("Witnessed");
    await load();
  }
  async function writeEntry(e: React.FormEvent) {
    e.preventDefault();
    setBusy("diary");
    const r = await api(`/api/ceremony/${encodeURIComponent(id)}/diary`, { method: "POST", json: entry });
    setBusy(null);
    if (!r.ok) return toast.error(r.data.error ?? "Could not write");
    setEntry({ ...entry, content: "" });
    await load();
  }
  async function close() {
    setBusy("close");
    const r = await api(`/api/ceremony/${encodeURIComponent(id)}/close`, { method: "POST", json: { learnings: learnings.split("\n").map((s) => s.trim()).filter(Boolean) } });
    setBusy(null);
    if (!r.ok) return toast.error(r.data.error ?? "Could not close");
    toast.success("The circle is closed");
    await load();
  }

  const crumbs = [{ label: "Home", href: "/" }, { label: "Ceremonies", href: "/ceremony/ceremonies" }, ...(view?.circle ? [{ label: view.circle.name, href: `/circles/${encodeURIComponent(view.circle.id)}` }] : []), { label: view ? view.ceremony.type.replace("_", " ") : "Ceremony" }];
  if (error) return <PageShell crumbs={crumbs} title="Ceremony"><ErrorNote message={error} /></PageShell>;
  if (!view) return <PageShell crumbs={crumbs} title="Ceremony"><Loading lines={5} /></PageShell>;

  const { ceremony, episode, circle, turns, diary, closing, closed, me, can, names } = view;
  const name = (pid: string) => names[pid] ?? pid;

  return (
    <PageShell
      crumbs={crumbs}
      title={<span className="capitalize">{ceremony.type.replace("_", " ")} <span className="text-muted-foreground">· {ceremony.direction}</span></span>}
      description={<>
        {ceremony.intentions.join(" · ")}
        <span className="mt-1 block text-xs">
          opened {new Date(ceremony.timestamp).toLocaleString()}
          {episode && <> · <Link href={`/chronicle/${encodeURIComponent(episode.episode_path)}`} className="underline">episode {episode.episode_number ?? episode.episode_path}</Link></>}
          {ceremony.participants.length > 0 && <> · present: {ceremony.participants.map(name).join(", ")}</>}
        </span>
      </>}
      actions={<Badge variant={closed ? "secondary" : "default"}>{closed ? "closed" : "open"}</Badge>}
    >
      {!me && <p className="text-sm text-muted-foreground"><Link href="/me" className="underline">Sign in</Link> to take part.</p>}

      <section aria-labelledby="turns-heading" className="space-y-3">
        <h2 id="turns-heading" className="text-lg font-medium">Turns</h2>
        {turns.length === 0 ? <p className="text-sm text-muted-foreground">No one has spoken yet.</p> : (
          <ol className="space-y-3">
            {turns.map((t, i) => (
              <li key={t.id}>
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <CardTitle className="text-base">{i + 1}. {t.speaker_name ?? t.title}</CardTitle>
                      <span className="text-xs text-muted-foreground">{new Date(t.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{t.prose ?? t.description}</p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>{t.witness_names.length === 0 ? "no witness yet" : `witnessed by ${t.witness_names.join(", ")}`}</span>
                      {can.witness && !closed && me && t.speaker !== me.id && !(t.witnesses ?? []).includes(me.id) && <Button size="sm" variant="outline" onClick={() => witness(t.id)}>I witness this</Button>}
                    </div>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ol>
        )}
        {can.speak && !closed && (
          <form onSubmit={speak} className="space-y-2">
            <Label htmlFor="said">Your turn</Label>
            <Textarea id="said" required rows={3} value={said} onChange={(e) => setSaid(e.target.value)} placeholder="Speak. The talking piece is yours." />
            <Button type="submit" disabled={busy === "speak"}>{busy === "speak" ? "Speaking…" : "Speak"}</Button>
          </form>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Diary</CardTitle><CardDescription>Each entry is one voice, in one phase.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            {diary.length === 0 ? <p className="text-sm text-muted-foreground">The diary is empty.</p> : (
              <ul className="space-y-3">
                {diary.map((d) => (
                  <li key={d.id} className="rounded-md border p-3 text-sm">
                    <p className="mb-1 text-xs text-muted-foreground">{d.metadata?.participant_name ?? name(d.participant)} · {d.phase} · {d.entryType} · {new Date(d.timestamp).toLocaleString()}</p>
                    <p className="whitespace-pre-wrap">{d.content}</p>
                  </li>
                ))}
              </ul>
            )}
            {can.diary && (
              <form onSubmit={writeEntry} className="space-y-3">
                <div className="flex flex-wrap gap-3">
                  <div className="space-y-1.5"><Label htmlFor="entry-phase">Phase</Label>
                    <Select value={entry.phase} onValueChange={(v) => setEntry({ ...entry, phase: v })}><SelectTrigger id="entry-phase" className="w-64"><SelectValue /></SelectTrigger><SelectContent>{PHASES.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent></Select>
                  </div>
                  <div className="space-y-1.5"><Label htmlFor="entry-type">Kind</Label>
                    <Select value={entry.entryType} onValueChange={(v) => setEntry({ ...entry, entryType: v })}><SelectTrigger id="entry-type" className="w-40"><SelectValue /></SelectTrigger><SelectContent>{ENTRY_TYPES.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select>
                  </div>
                </div>
                <div className="space-y-1.5"><Label htmlFor="entry-content">Entry</Label><Textarea id="entry-content" required rows={3} value={entry.content} onChange={(e) => setEntry({ ...entry, content: e.target.value })} placeholder="In your own voice." /></div>
                <Button type="submit" variant="secondary" disabled={busy === "diary"}>{busy === "diary" ? "Writing…" : "Write"}</Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Closing</CardTitle><CardDescription>{closing ? `Closed ${new Date(closing.timestamp).toLocaleString()}` : "Still open. The facilitator closes it."}</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            {closing ? (
              <ul className="list-disc space-y-1 pl-5 text-sm">{closing.intentions.map((l, i) => <li key={i}>{l}</li>)}</ul>
            ) : can.close ? (
              <>
                <div className="space-y-1.5"><Label htmlFor="learnings">What the circle learned (one line each, optional)</Label><Textarea id="learnings" rows={3} value={learnings} onChange={(e) => setLearnings(e.target.value)} /></div>
                <Button onClick={close} disabled={busy === "close"}>{busy === "close" ? "Closing…" : "Close the circle"}</Button>
              </>
            ) : null}
            {circle && <p className="text-xs text-muted-foreground">Circle: <Link href={`/circles/${encodeURIComponent(circle.id)}`} className="underline">{circle.name}</Link> · {circle.members.map((m) => m.name).join(", ")}</p>}
          </CardContent>
        </Card>
      </div>
    </PageShell>
  );
}
