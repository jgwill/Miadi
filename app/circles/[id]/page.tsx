"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";

type Person = { id: string; name: string; role: string };
type Membership = { person_id: string; role: string; since: string; person: Person | null };
type Invitation = { code: string; role: string; intended_for?: string; max_uses: number; accepted_by: string[]; expires_at?: string };
type Ceremony = { id: string; type: string; direction: string; intentions: string[]; timestamp: string; episode_path?: string; closes?: string };
type CircleView = {
  circle: { id: string; name: string; intention: string; facilitator_id: string; direction?: string; capacity?: number };
  members: Membership[];
  me: { role: string } | null;
  can: { invite: boolean; open_ceremony: boolean };
  invitations: Invitation[] | { open: number };
  ceremonies: Ceremony[];
};

export default function CirclePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = decodeURIComponent(params.id);
  const [view, setView] = useState<CircleView | null>(null);
  const [status, setStatus] = useState<"loading" | "anonymous" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [minted, setMinted] = useState<Invitation | null>(null);
  const [open, setOpen] = useState({ intention: "", direction: "east", type: "talking_circle", episode_path: "" });

  const load = useCallback(async () => {
    const res = await fetch(`/api/circles/${encodeURIComponent(id)}`, { credentials: "include" });
    if (res.status === 401) return setStatus("anonymous");
    const data = (await res.json().catch(() => ({}))) as CircleView & { error?: string };
    if (!res.ok) {
      setStatus("error");
      setError(data.error ?? `HTTP ${res.status}`);
      return;
    }
    setView(data);
    setStatus("ready");
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function post<T>(path: string, body: unknown): Promise<{ ok: boolean; data: T & { error?: string } }> {
    const res = await fetch(path, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    return { ok: res.ok, data: (await res.json().catch(() => ({}))) as T & { error?: string } };
  }

  async function join(e: React.FormEvent) {
    e.preventDefault();
    const r = await post<{ joined?: string }>(`/api/circles/${encodeURIComponent(id)}/join`, { code });
    if (!r.ok) return toast.error(r.data.error ?? "Could not join");
    toast.success("You are in the circle");
    setCode("");
    await load();
  }

  async function invite() {
    const r = await post<{ invitation: Invitation }>(`/api/circles/${encodeURIComponent(id)}/invite`, {});
    if (!r.ok) return toast.error(r.data.error ?? "Could not invite");
    setMinted(r.data.invitation);
    await load();
  }

  async function openCeremony(e: React.FormEvent) {
    e.preventDefault();
    const body: Record<string, unknown> = { intention: open.intention, direction: open.direction, type: open.type };
    if (open.episode_path.trim()) body.episode_path = open.episode_path.trim();
    const r = await post<{ ceremony: { id: string } }>(`/api/circles/${encodeURIComponent(id)}/ceremonies`, body);
    if (!r.ok) return toast.error(r.data.error ?? "Could not open the ceremony");
    toast.success("The circle is open");
    router.push(`/ceremony/${encodeURIComponent(r.data.ceremony.id)}`);
  }

  if (status === "loading") return <main className="mx-auto max-w-3xl px-4 py-8 text-sm text-muted-foreground">Asking the wheel…</main>;
  if (status === "anonymous") return <main className="mx-auto max-w-3xl px-4 py-8 text-sm"><Link href="/me" className="underline">Sign in</Link> to enter the circle.</main>;
  if (status === "error" || !view) return <main className="mx-auto max-w-3xl px-4 py-8 text-sm text-red-600">{error}</main>;

  const { circle, members, me, can, invitations, ceremonies } = view;
  const openInvites = Array.isArray(invitations) ? invitations : null;
  const openCeremonies = ceremonies.filter((c) => c.type !== "closing");

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 space-y-8">
      <header className="space-y-1">
        <p className="text-xs text-muted-foreground"><Link href="/circles" className="underline">Circles</Link> / {circle.id}</p>
        <h1 className="text-2xl font-semibold">{circle.name}</h1>
        <p className="text-sm text-muted-foreground">{circle.intention}</p>
        <p className="text-xs text-muted-foreground">{circle.direction ? `${circle.direction} · ` : ""}{members.length} member{members.length === 1 ? "" : "s"}{circle.capacity ? ` of ${circle.capacity}` : ""}{me ? ` · you are ${me.role === "facilitator" ? "the facilitator" : "a member"}` : " · you are not in this circle"}</p>
      </header>

      <section className="rounded-lg border p-4 space-y-2">
        <h2 className="font-medium">Members</h2>
        <ul className="text-sm divide-y">
          {members.map((m) => (
            <li key={m.person_id} className="flex flex-wrap justify-between gap-2 py-1.5">
              <span>{m.person?.name ?? m.person_id} {m.role === "facilitator" && <span className="mw-badge">facilitator</span>}</span>
              <span className="text-xs text-muted-foreground">since {new Date(m.since).toLocaleDateString()}</span>
            </li>
          ))}
        </ul>
        {!me && (
          <form onSubmit={join} className="flex flex-wrap gap-2 pt-2">
            <input id="invite-code" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="invitation code" className="rounded-md border bg-background px-3 py-2 font-mono text-sm" />
            <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Enter with a code</button>
          </form>
        )}
        {can.invite && (
          <div className="pt-2 space-y-2">
            <button onClick={invite} className="rounded-md border px-3 py-1.5 text-sm">Mint an invitation code</button>
            {minted && <p className="text-sm">New code, one use: <code className="font-mono">{minted.code}</code></p>}
            {openInvites && openInvites.length > 0 && (
              <ul className="text-xs text-muted-foreground">
                {openInvites.map((i) => <li key={i.code}><code className="font-mono">{i.code}</code> · {i.role} · {i.accepted_by.length}/{i.max_uses} used{i.intended_for ? ` · for ${i.intended_for}` : ""}</li>)}
              </ul>
            )}
            {!openInvites && typeof invitations === "object" && "open" in invitations && <p className="text-xs text-muted-foreground">{invitations.open} open invitation{invitations.open === 1 ? "" : "s"}</p>}
          </div>
        )}
      </section>

      <section className="rounded-lg border p-4 space-y-2">
        <h2 className="font-medium">Ceremonies of this circle</h2>
        <ul className="text-sm divide-y">
          {openCeremonies.map((c) => {
            const closed = ceremonies.some((x) => x.closes === c.id);
            return (
              <li key={c.id} className="py-1.5 flex flex-wrap justify-between gap-2">
                <Link href={`/ceremony/${encodeURIComponent(c.id)}`} className="underline">{c.type.replace("_", " ")} · {c.direction}</Link>
                <span className="text-xs text-muted-foreground">{new Date(c.timestamp).toLocaleString()}{closed ? " · closed" : " · open"}{c.episode_path ? ` · ep ${c.episode_path.match(/-episode-(\d+)-/)?.[1] ?? ""}` : ""}</span>
              </li>
            );
          })}
          {openCeremonies.length === 0 && <li className="py-1.5 text-muted-foreground">No ceremony yet.</li>}
        </ul>
        {can.open_ceremony && (
          <form onSubmit={openCeremony} className="space-y-2 pt-2">
            <h3 className="text-sm font-medium">Open a ceremony</h3>
            <textarea id="ceremony-intention" required value={open.intention} onChange={(e) => setOpen({ ...open, intention: e.target.value })} placeholder="intention" rows={2} className="w-full rounded-md border bg-background px-3 py-2 text-sm" />
            <div className="flex flex-wrap gap-2">
              <select id="ceremony-type" value={open.type} onChange={(e) => setOpen({ ...open, type: e.target.value })} className="rounded-md border bg-background px-3 py-2 text-sm">
                <option value="talking_circle">talking circle</option><option value="opening">opening</option><option value="smudging">smudging</option><option value="spirit_feeding">spirit feeding</option>
              </select>
              <select id="ceremony-direction" value={open.direction} onChange={(e) => setOpen({ ...open, direction: e.target.value })} className="rounded-md border bg-background px-3 py-2 text-sm">
                <option value="east">east</option><option value="south">south</option><option value="west">west</option><option value="north">north</option>
              </select>
              <input id="ceremony-episode" value={open.episode_path} onChange={(e) => setOpen({ ...open, episode_path: e.target.value })} placeholder="episode directory (optional)" className="min-w-[18rem] flex-1 rounded-md border bg-background px-3 py-2 font-mono text-xs" />
              <button type="submit" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Open</button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
