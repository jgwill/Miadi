"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorNote, Loading, PageShell, SignInPrompt } from "@/components/community/page-shell";
import { ReturnLink } from "@/components/community/return-link";
import { api, type Ceremony } from "@/lib/community/client";
import { TurnCard, type TurnRecord } from "@/components/ceremony/turn-card";
import { parsePagePost } from "@/lib/page-post";
import { MemoryAsk } from "@/components/ceremony/memory-ask";
import { EpisodeReviews } from "@/components/ceremony/episode-reviews";

type Entry = { id: string; participant: string; phase: string; entryType: string; content: string; timestamp: string; metadata?: { participant_name?: string } };
type View = {
  ceremony: Ceremony;
  episode: { episode_path: string; episode_number?: number } | null;
  /** The node the ceremony gathers around, for a review its public page. #682 */
  subject?: { id: string; name: string; kind?: string; url?: string } | null;
  circle: { id: string; name: string; members: { person_id: string; role: string; name: string }[] } | null;
  turns: TurnRecord[];
  diary: Entry[];
  closing: { id: string; intentions: string[]; timestamp: string } | null;
  closed: boolean;
  names: Record<string, string>;
  me: { id: string; name: string; role: string; member: boolean; facilitator: boolean } | null;
  can: { speak: boolean; witness: boolean; diary: boolean; close: boolean; ask: boolean };
};

const PHASES = [["miigwechiwendam", "Miigwechiwendam · sacred space"], ["nindokendaan", "Nindokendaan · gathering"], ["ningwaab", "Ningwaab · integration"], ["nindoodam", "Nindoodam · creative expression"], ["migwech", "Migwech · closing"]];
const ENTRY_TYPES = ["intention", "observation", "hypothesis", "data", "synthesis", "action", "reflection", "learning"];

export default function CeremonyPage() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);
  const router = useRouter();
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  // A signed-out visitor who opened a ceremony's link is asked to sign in and brought back here (jgwill/Miadi#709).
  const [anonymous, setAnonymous] = useState(false);
  const [said, setSaid] = useState("");
  const [entry, setEntry] = useState({ phase: "nindokendaan", entryType: "reflection", content: "" });
  const [learnings, setLearnings] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await api<View>(`/api/ceremony/${encodeURIComponent(id)}`);
    if (r.status === 401) return setAnonymous(true);
    if (!r.ok) return setError(r.data.error ?? `HTTP ${r.status}`);
    // A reference may name the ceremony by the start of its id; the page, and
    // every write it makes, goes on under the whole id (jgwill/Miadi#680).
    if (r.data.ceremony.id !== id) return router.replace(`/ceremony/${encodeURIComponent(r.data.ceremony.id)}`);
    setView(r.data);
    setError(null);
  }, [id, router]);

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
  if (anonymous) return <PageShell crumbs={crumbs} title="Ceremony"><SignInPrompt what="A ceremony is open to the people on the wheel." /></PageShell>;
  if (error) return <PageShell crumbs={crumbs} title="Ceremony"><ErrorNote message={error} /></PageShell>;
  if (!view) return <PageShell crumbs={crumbs} title="Ceremony"><Loading lines={5} /></PageShell>;

  const { ceremony, episode, subject, circle, turns, diary, closing, closed, me, can, names } = view;
  const name = (pid: string) => names[pid] ?? pid;
  // A Page post's approval is the facilitator's witness on that exact version; its receipt names the permalink (#642).
  const seats = new Set([...(circle?.members ?? []).filter((m) => m.role === "facilitator").map((m) => m.person_id)]);
  const permalinks = new Map<string, string>();
  for (const t of turns) {
    const post = parsePagePost(t.prose ?? t.description);
    if (post?.kind === "published") permalinks.set(post.version ?? "", post.permalink);
  }
  const pagePostStatus = (t: TurnRecord) => {
    const post = parsePagePost(t.prose ?? t.description);
    if (post?.kind !== "proposal") return undefined;
    return { approvedBy: (t.witnesses ?? []).filter((w) => seats.has(w)).map(name), permalink: permalinks.get(post.version ?? "") };
  };
  const revise = (t: TurnRecord) => {
    const post = parsePagePost(t.prose ?? t.description);
    setSaid(`Revision for ${post?.kind === "proposal" && post.version ? post.version : "this post"}: `);
    const box = document.getElementById("said") as HTMLTextAreaElement | null;
    box?.scrollIntoView({ behavior: "smooth", block: "center" });
    box?.focus();
  };

  return (
    <PageShell
      crumbs={crumbs}
      title={<span className="capitalize">{ceremony.type.replace("_", " ")} <span className="text-muted-foreground">· {ceremony.direction}</span></span>}
      description={<>
        {ceremony.intentions.join(" · ")}
        <span className="mt-1 block text-xs">
          opened {new Date(ceremony.timestamp).toLocaleString()}
          {episode && <> · <Link href={`/chronicle/${encodeURIComponent(episode.episode_path)}`} className="underline">episode {episode.episode_number ?? episode.episode_path}</Link></>}
          {subject && <> · about {subject.url ? <a href={subject.url} target="_blank" rel="noreferrer" className="underline">{subject.name}</a> : subject.name}</>}
          {ceremony.participants.length > 0 && <> · present: {ceremony.participants.map(name).join(", ")}</>}
        </span>
      </>}
      actions={<Badge variant={closed ? "secondary" : "default"}>{closed ? "closed" : "open"}</Badge>}
    >
      {!me && <p className="text-sm text-muted-foreground"><ReturnLink className="underline">Sign in</ReturnLink> to take part.</p>}

      <section aria-labelledby="turns-heading" className="space-y-3">
        <h2 id="turns-heading" className="text-lg font-medium">Turns</h2>
        {turns.length === 0 ? <p className="text-sm text-muted-foreground">No one has spoken yet.</p> : (
          <ol className="space-y-3">
            {turns.map((t, i) => (
              <li key={t.id}>
                <TurnCard
                  turn={t}
                  index={i + 1}
                  onWitness={can.witness && !closed && me && t.speaker !== me.id && !(t.witnesses ?? []).includes(me.id) ? () => witness(t.id) : undefined}
                  pagePost={pagePostStatus(t)}
                  approves={!!me && seats.has(me.id)}
                  onRevise={can.speak && !closed ? () => revise(t) : undefined}
                />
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

      {episode && <EpisodeReviews episodePath={episode.episode_path} episodeNumber={episode.episode_number} ceremonyId={ceremony.id} />}

      {can.ask && <MemoryAsk ceremonyId={ceremony.id} inCircle={!!circle} subject={subject ? { id: subject.id, name: subject.name } : null} />}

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
