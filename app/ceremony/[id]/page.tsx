"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";

type Turn = { id: string; title: string; prose?: string; description: string; timestamp: string; speaker?: string; speaker_name?: string; witnesses?: string[]; witness_names: string[] };
type Entry = { id: string; participant: string; phase: string; entryType: string; content: string; timestamp: string; metadata?: { participant_name?: string } };
type View = {
  ceremony: { id: string; type: string; direction: string; intentions: string[]; participants: string[]; medicines_used: string[]; timestamp: string; episode_path?: string; circle_id?: string };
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

const PHASES = ["miigwechiwendam", "nindokendaan", "ningwaab", "nindoodam", "migwech"];
const ENTRY_TYPES = ["intention", "observation", "hypothesis", "data", "synthesis", "action", "reflection", "learning"];

export default function CeremonyPage() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const [entry, setEntry] = useState({ phase: "nindokendaan", entryType: "reflection", content: "" });
  const [learnings, setLearnings] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/ceremony/${encodeURIComponent(id)}`, { credentials: "include" });
    const data = (await res.json().catch(() => ({}))) as View & { error?: string };
    if (!res.ok) return setError(data.error ?? `HTTP ${res.status}`);
    setView(data);
    setError(null);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function post<T>(path: string, body: unknown): Promise<{ ok: boolean; data: T & { error?: string } }> {
    const res = await fetch(path, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { ok: res.ok, data: (await res.json().catch(() => ({}))) as T & { error?: string } };
  }

  async function speak(e: React.FormEvent) {
    e.preventDefault();
    const r = await post(`/api/ceremony/${encodeURIComponent(id)}/turns`, { said });
    if (!r.ok) return toast.error(r.data.error ?? "Could not speak");
    setSaid("");
    await load();
  }

  async function witness(beatId: string) {
    const r = await post(`/api/ceremony/${encodeURIComponent(id)}/turns/${encodeURIComponent(beatId)}/witness`, {});
    if (!r.ok) return toast.error(r.data.error ?? "Could not witness");
    await load();
  }

  async function writeEntry(e: React.FormEvent) {
    e.preventDefault();
    const r = await post(`/api/ceremony/${encodeURIComponent(id)}/diary`, entry);
    if (!r.ok) return toast.error(r.data.error ?? "Could not write");
    setEntry({ ...entry, content: "" });
    await load();
  }

  async function close() {
    const r = await post(`/api/ceremony/${encodeURIComponent(id)}/close`, { learnings: learnings.split("\n").map((s) => s.trim()).filter(Boolean) });
    if (!r.ok) return toast.error(r.data.error ?? "Could not close");
    toast.success("The circle is closed");
    await load();
  }

  if (error) return <main className="mx-auto max-w-3xl px-4 py-8 text-sm text-red-600">{error}</main>;
  if (!view) return <main className="mx-auto max-w-3xl px-4 py-8 text-sm text-muted-foreground">Entering…</main>;

  const { ceremony, episode, circle, turns, diary, closing, closed, me, can, names } = view;
  const name = (pid: string) => names[pid] ?? pid;

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 space-y-8">
      <header className="space-y-1">
        <p className="text-xs text-muted-foreground">
          <Link href="/ceremony/ceremonies" className="underline">Ceremonies</Link>
          {circle && <> / <Link href={`/circles/${encodeURIComponent(circle.id)}`} className="underline">{circle.name}</Link></>}
        </p>
        <h1 className="text-2xl font-semibold capitalize">{ceremony.type.replace("_", " ")} · {ceremony.direction}</h1>
        <p className="text-sm">{ceremony.intentions.join(" · ")}</p>
        <p className="text-xs text-muted-foreground">
          opened {new Date(ceremony.timestamp).toLocaleString()} · <code>{ceremony.id}</code>
          {episode && <> · <Link href={`/chronicle/${encodeURIComponent(episode.episode_path)}`} className="underline">episode {episode.episode_number ?? episode.episode_path}</Link></>}
          {closed ? " · closed" : " · open"}
        </p>
        {ceremony.participants.length > 0 && <p className="text-xs text-muted-foreground">present: {ceremony.participants.map(name).join(", ")}</p>}
        {!me && <p className="text-xs"><Link href="/me" className="underline">Sign in</Link> to take part.</p>}
      </header>

      <section className="space-y-3">
        <h2 className="font-medium">Turns</h2>
        <ol className="space-y-3">
          {turns.map((t, i) => (
            <li key={t.id} className="rounded-lg border p-3 space-y-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-medium">{i + 1}. {t.speaker_name ?? t.title}</span>
                <span className="text-xs text-muted-foreground">{new Date(t.timestamp).toLocaleTimeString()}</span>
              </div>
              <p className="text-sm whitespace-pre-wrap">{t.prose ?? t.description}</p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>{t.witness_names.length === 0 ? "no witness yet" : `witnessed by ${t.witness_names.join(", ")}`}</span>
                {can.witness && !closed && me && t.speaker !== me.id && !(t.witnesses ?? []).includes(me.id) && (
                  <button onClick={() => witness(t.id)} className="rounded-md border px-2 py-0.5">I witness this</button>
                )}
              </div>
            </li>
          ))}
          {turns.length === 0 && <li className="text-sm text-muted-foreground">No one has spoken yet.</li>}
        </ol>
        {can.speak && !closed && (
          <form onSubmit={speak} className="space-y-2">
            <textarea id="said" required value={said} onChange={(e) => setSaid(e.target.value)} placeholder="Speak. The talking piece is yours." rows={3} className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
            <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Speak</button>
          </form>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-medium">Diary</h2>
        <ul className="space-y-2">
          {diary.map((d) => (
            <li key={d.id} className="rounded-lg border p-3 text-sm">
              <p className="text-xs text-muted-foreground">{d.metadata?.participant_name ?? name(d.participant)} · {d.phase} · {d.entryType} · {new Date(d.timestamp).toLocaleString()}</p>
              <p className="whitespace-pre-wrap">{d.content}</p>
            </li>
          ))}
          {diary.length === 0 && <li className="text-sm text-muted-foreground">The diary is empty.</li>}
        </ul>
        {can.diary && (
          <form onSubmit={writeEntry} className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <select id="entry-phase" value={entry.phase} onChange={(e) => setEntry({ ...entry, phase: e.target.value })} className="rounded-md border bg-background px-3 py-2 text-sm">{PHASES.map((p) => <option key={p}>{p}</option>)}</select>
              <select id="entry-type" value={entry.entryType} onChange={(e) => setEntry({ ...entry, entryType: e.target.value })} className="rounded-md border bg-background px-3 py-2 text-sm">{ENTRY_TYPES.map((p) => <option key={p}>{p}</option>)}</select>
            </div>
            <textarea id="entry-content" required value={entry.content} onChange={(e) => setEntry({ ...entry, content: e.target.value })} placeholder="In your own voice." rows={3} className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
            <button type="submit" className="rounded-md border px-4 py-2 text-sm font-medium">Write</button>
          </form>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="font-medium">Closing</h2>
        {closing ? (
          <div className="rounded-lg border p-3 text-sm space-y-1">
            <p className="text-xs text-muted-foreground">closed {new Date(closing.timestamp).toLocaleString()} · <code>{closing.id}</code></p>
            <ul className="list-disc pl-5">{closing.intentions.map((l, i) => <li key={i}>{l}</li>)}</ul>
          </div>
        ) : can.close ? (
          <div className="space-y-2">
            <textarea id="learnings" value={learnings} onChange={(e) => setLearnings(e.target.value)} placeholder="What the circle learned, one line each (optional)" rows={3} className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
            <button onClick={close} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Close the circle</button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Still open. The facilitator closes it.</p>
        )}
      </section>
    </main>
  );
}
