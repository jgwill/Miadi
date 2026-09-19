"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Power, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorNote, Loading, PageShell, SignInPrompt } from "@/components/community/page-shell";
import { CeremonyList } from "@/components/ceremony/ceremony-list";
import { CircleEditForm, CircleInvitations, CircleMembers } from "@/components/community/circle-admin";
import { api, type CircleView, type Me, type Person } from "@/lib/community/client";

/** One circle: who sits in it, its codes, its ceremonies; and, for its facilitator, everything that manages it. */
export default function CirclePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = decodeURIComponent(params.id);
  const [view, setView] = useState<CircleView | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [people, setPeople] = useState<Person[] | undefined>(undefined);
  const peopleAsked = useRef(false);
  const [status, setStatus] = useState<"loading" | "anonymous" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [open, setOpen] = useState({ intention: "", direction: "east", type: "talking_circle", episode_path: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [r, m] = await Promise.all([api<CircleView>(`/api/circles/${encodeURIComponent(id)}`), api<Me>("/api/identity/me")]);
    if (r.status === 401) return setStatus("anonymous");
    if (!r.ok) { setStatus("error"); setError(r.data.error ?? `HTTP ${r.status}`); return; }
    setView(r.data);
    if (m.ok) setMe(m.data);
    setStatus("ready");
    if (r.data.can.manage && !peopleAsked.current) {
      // The people directory is the admin's; a facilitator without it seats by invitation code.
      peopleAsked.current = true;
      const p = await api<{ people: Person[] }>("/api/identity/people?status=active&limit=1000");
      setPeople(p.ok ? p.data.people : undefined);
    }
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
  async function setActive(active: boolean) {
    const r = await api(`/api/circles/${encodeURIComponent(id)}`, { method: "PATCH", json: { active } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not change");
    toast.success(active ? "The circle is active again" : "The circle is deactivated");
    await load();
  }
  async function remove() {
    if (!view) return;
    if (!window.confirm(`Delete "${view.circle.name}"? Its memberships go with it.`)) return;
    const r = await api(`/api/circles/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!r.ok) return toast.error(r.data.error ?? "Could not delete");
    toast.success("Circle deleted");
    router.push("/circles");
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

  const { circle, members, me: mine, can, invitations, ceremonies } = view;
  const openCount = Array.isArray(invitations) ? invitations.length : invitations.open;
  const meId = me?.person.id ?? "";

  return (
    <PageShell
      crumbs={crumbs}
      title={<span className="flex flex-wrap items-center gap-2">{circle.name}{!circle.active && <Badge variant="outline">inactive</Badge>}{circle.is_public && <Badge variant="secondary">public</Badge>}</span>}
      description={<>{circle.intention} <span className="text-xs">· {members.length} member{members.length === 1 ? "" : "s"}{circle.capacity ? ` of ${circle.capacity}` : ""} · {circle.circle_type.replace("_", " ")} · facilitated by {circle.facilitator_name ?? circle.facilitator_id} · {mine ? (mine.role === "facilitator" ? "you are the facilitator" : "you are a member") : "you are not in this circle"}</span></>}
      actions={can.manage ? (
        <span className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setActive(!circle.active)}><Power className="mr-1.5 h-4 w-4" aria-hidden="true" />{circle.active ? "Deactivate" : "Activate"}</Button>
          {can.delete && <Button variant="destructive" onClick={remove}><Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />Delete</Button>}
        </span>
      ) : undefined}
    >
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Members</CardTitle><CardDescription>{can.manage ? "Seat, remove, or hand the circle to another member." : mine ? "Who sits with you." : "Who sits in this circle."}</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <CircleMembers view={view} meId={meId} people={people} onChanged={load} idPrefix="cp" />
            {!mine && (
              <form onSubmit={join} className="flex flex-wrap items-end gap-2 border-t pt-3">
                <div className="space-y-1.5"><Label htmlFor="invite-code">Invitation code</Label><Input id="invite-code" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="w-44 font-mono uppercase" /></div>
                <Button type="submit">Enter the circle</Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Ceremonies</CardTitle><CardDescription>Held in this circle, on the wheel.</CardDescription></CardHeader>
          <CardContent>
            <CeremonyList ceremonies={ceremonies} showEpisode emptyText="None yet." />
          </CardContent>
        </Card>
      </div>

      {(can.invite || can.manage) && (
        <Card>
          <CardHeader><CardTitle>Invitations</CardTitle><CardDescription>{openCount > 0 ? `${openCount} open code${openCount === 1 ? "" : "s"}.` : "No open code."} A code is given to a person; they register with it at <Link href="/register" className="underline">/register</Link>, or enter from this page with a token they already hold.</CardDescription></CardHeader>
          <CardContent><CircleInvitations view={view} onChanged={load} idPrefix="cp" /></CardContent>
        </Card>
      )}

      {can.manage && (
        <Card>
          <CardHeader><CardTitle>Manage</CardTitle><CardDescription>The circle's name, intention, kind, capacity and visibility. Every change is a record.</CardDescription></CardHeader>
          <CardContent><CircleEditForm key={circle.updated_at ?? circle.id} circle={circle} onSaved={load} idPrefix="cp" /></CardContent>
        </Card>
      )}

      {mine && can.open_ceremony && (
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
