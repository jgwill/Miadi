"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorNote, Loading, PageShell, SignInPrompt } from "@/components/community/page-shell";
import { api, episodeNumberOf, type Ceremony, type Invitation, type Membership } from "@/lib/community/client";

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
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await api<CircleView>(`/api/circles/${encodeURIComponent(id)}`);
    if (r.status === 401) return setStatus("anonymous");
    if (!r.ok) { setStatus("error"); setError(r.data.error ?? `HTTP ${r.status}`); return; }
    setView(r.data);
    setStatus("ready");
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  async function join(e: React.FormEvent) {
    e.preventDefault();
    const r = await api<{ joined?: string; role?: string }>(`/api/circles/${encodeURIComponent(id)}/join`, { method: "POST", json: { code } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not join");
    toast.success(`You are in the circle as ${r.data.role ?? "a member"}`);
    setCode("");
    await load();
  }

  async function invite() {
    const r = await api<{ invitation: Invitation }>(`/api/circles/${encodeURIComponent(id)}/invite`, { method: "POST", json: {} });
    if (!r.ok) return toast.error(r.data.error ?? "Could not invite");
    setMinted(r.data.invitation);
    await load();
  }

  async function openCeremony(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const json: Record<string, unknown> = { intention: open.intention, direction: open.direction, type: open.type };
    if (open.episode_path.trim()) json.episode_path = open.episode_path.trim();
    const r = await api<{ ceremony: { id: string } }>(`/api/circles/${encodeURIComponent(id)}/ceremonies`, { method: "POST", json });
    setBusy(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not open the ceremony");
    toast.success("The circle is open");
    router.push(`/ceremony/${encodeURIComponent(r.data.ceremony.id)}`);
  }

  const crumbs = [{ label: "Home", href: "/" }, { label: "Circles", href: "/circles" }, { label: view?.circle.name ?? id }];
  if (status === "loading") return <PageShell crumbs={crumbs} title="Circle"><Loading /></PageShell>;
  if (status === "anonymous") return <PageShell crumbs={crumbs} title="Circle"><SignInPrompt what="Entering a circle needs a person." /></PageShell>;
  if (status === "error" || !view) return <PageShell crumbs={crumbs} title="Circle"><ErrorNote message={error ?? "unknown"} /></PageShell>;

  const { circle, members, me, can, invitations, ceremonies } = view;
  const openInvites = Array.isArray(invitations) ? invitations : null;
  const openCount = openInvites ? openInvites.length : (invitations as { open: number }).open;
  const held = ceremonies.filter((c) => c.type !== "closing");

  return (
    <PageShell
      crumbs={crumbs}
      title={circle.name}
      description={<>{circle.intention} <span className="text-xs">· {members.length} member{members.length === 1 ? "" : "s"}{circle.capacity ? ` of ${circle.capacity}` : ""}{circle.direction ? ` · ${circle.direction}` : ""} · {me ? (me.role === "facilitator" ? "you are the facilitator" : "you are a member") : "you are not in this circle"}</span></>}
      actions={me && can.invite ? <Button variant="outline" onClick={invite}>Mint an invitation code</Button> : undefined}
    >
      {minted && (
        <Card className="border-amber-400/70">
          <CardHeader><CardTitle className="text-base">Invitation code, one use</CardTitle><CardDescription>Give it to the person. They register with it at <Link href="/register" className="underline">/register</Link>, or join from this page if they already have a token.</CardDescription></CardHeader>
          <CardContent className="flex flex-wrap items-center gap-3"><code className="rounded bg-secondary px-2 py-1 font-mono text-lg tracking-widest">{minted.code}</code><Button size="sm" variant="secondary" onClick={() => navigator.clipboard?.writeText(minted.code).then(() => toast.success("Copied"), () => undefined)}>Copy</Button></CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Members</CardTitle><CardDescription>{openCount > 0 ? `${openCount} open invitation${openCount === 1 ? "" : "s"}` : "No open invitation"}</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <ul className="divide-y text-sm">
              {members.map((m) => (
                <li key={m.person_id} className="flex items-center justify-between gap-2 py-2">
                  <span>{m.person?.name ?? m.person_id}</span>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground"><Badge variant={m.role === "facilitator" ? "default" : "secondary"}>{m.role}</Badge>since {new Date(m.since).toLocaleDateString()}</span>
                </li>
              ))}
            </ul>
            {!me && (
              <form onSubmit={join} className="flex flex-wrap items-end gap-2 pt-2">
                <div className="space-y-1.5"><Label htmlFor="invite-code">Invitation code</Label><Input id="invite-code" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="w-44 font-mono uppercase" /></div>
                <Button type="submit">Enter the circle</Button>
              </form>
            )}
            {openInvites && openInvites.length > 0 && (
              <details className="text-xs text-muted-foreground"><summary className="cursor-pointer">Open codes (facilitator view)</summary>
                <ul className="mt-1 space-y-0.5">{openInvites.map((i) => <li key={i.code}><code className="font-mono">{i.code}</code> · {i.role} · {i.accepted_by.length}/{i.max_uses} used{i.intended_for ? ` · for ${i.intended_for}` : ""}</li>)}</ul>
              </details>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Ceremonies</CardTitle><CardDescription>Held in this circle, on the wheel.</CardDescription></CardHeader>
          <CardContent>
            {held.length === 0 ? <p className="text-sm text-muted-foreground">None yet.</p> : (
              <ul className="divide-y text-sm">
                {held.map((c) => {
                  const closed = ceremonies.some((x) => x.closes === c.id);
                  const ep = episodeNumberOf(c.episode_path);
                  return (
                    <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <Link href={`/ceremony/${encodeURIComponent(c.id)}`} className="font-medium capitalize underline-offset-4 hover:underline">{c.type.replace("_", " ")} · {c.direction}</Link>
                      <span className="flex items-center gap-2 text-xs text-muted-foreground">{new Date(c.timestamp).toLocaleDateString()}{ep && <Badge variant="outline">ep {ep}</Badge>}<Badge variant={closed ? "secondary" : "default"}>{closed ? "closed" : "open"}</Badge></span>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {me && can.open_ceremony && (
        <Card>
          <CardHeader><CardTitle>Open a ceremony</CardTitle><CardDescription>A talking circle by default. Name an episode to bind it into the chronicle, or leave it free.</CardDescription></CardHeader>
          <CardContent>
            <form onSubmit={openCeremony} className="space-y-4">
              <div className="space-y-1.5"><Label htmlFor="ceremony-intention">Intention</Label><Textarea id="ceremony-intention" required rows={2} value={open.intention} onChange={(e) => setOpen({ ...open, intention: e.target.value })} /></div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5"><Label htmlFor="ceremony-type">Kind</Label>
                  <Select value={open.type} onValueChange={(v) => setOpen({ ...open, type: v })}><SelectTrigger id="ceremony-type" className="w-44"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="talking_circle">Talking circle</SelectItem><SelectItem value="opening">Opening</SelectItem><SelectItem value="smudging">Smudging</SelectItem><SelectItem value="spirit_feeding">Spirit feeding</SelectItem></SelectContent></Select>
                </div>
                <div className="space-y-1.5"><Label htmlFor="ceremony-direction">Direction</Label>
                  <Select value={open.direction} onValueChange={(v) => setOpen({ ...open, direction: v })}><SelectTrigger id="ceremony-direction" className="w-32"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="east">East</SelectItem><SelectItem value="south">South</SelectItem><SelectItem value="west">West</SelectItem><SelectItem value="north">North</SelectItem></SelectContent></Select>
                </div>
                <div className="min-w-[16rem] flex-1 space-y-1.5"><Label htmlFor="ceremony-episode">Episode directory (optional)</Label><Input id="ceremony-episode" value={open.episode_path} onChange={(e) => setOpen({ ...open, episode_path: e.target.value })} placeholder="2026-09-17-episode-349-…" className="font-mono text-xs" /></div>
                <Button type="submit" disabled={busy}>{busy ? "Opening…" : "Open"}</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </PageShell>
  );
}
