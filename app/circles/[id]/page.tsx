"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, FileText, Power, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ErrorNote, Loading, PageShell, SignInPrompt } from "@/components/community/page-shell";
import { CeremonyList } from "@/components/ceremony/ceremony-list";
import { CeremonyOpenForm } from "@/components/ceremony/ceremony-open-form";
import { episodeNumber } from "@/lib/ceremony-view";
import { EPISODE_PATH, episodeWheelHref } from "@/lib/episode-wheel";
import { CircleEditForm, CircleInvitations, CircleMembers } from "@/components/community/circle-admin";
import { api, whoAmI, type CircleView, type Me, type Person } from "@/lib/community/client";
import { OutsideLink } from "@/components/writing-host";

/** A report on the inquiry shelf shared with this circle, as GET /api/circles/{id}/shared lists it to its members (jgwill/Miadi#1005). */
type CircleShare = { artefact: string; title: string; owner?: { name?: string }; by: { person_id: string; name?: string }; at: string; words: number };

/** One circle: who sits in it, its codes, its ceremonies; and, for its facilitator, everything that manages it. */
export default function CirclePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = decodeURIComponent(params.id);
  // Arriving from an episode (its panel, or "New circle") names it, so the ceremony form opens bound to it.
  const search = useSearchParams();
  const fromEpisode = search.get("episode_path")?.trim() ?? "";
  // `?subject=<node id>` opens the next ceremony about that node: a review, a PDE (pde:<root uuid>). jgwill/Miadi#690
  const subjectId = search.get("subject")?.trim() ?? "";
  const [view, setView] = useState<CircleView | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [people, setPeople] = useState<Person[] | undefined>(undefined);
  const peopleAsked = useRef(false);
  const [status, setStatus] = useState<"loading" | "anonymous" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  // What is shared with the circle: read for its members only; null when not read.
  const [shared, setShared] = useState<CircleShare[] | null>(null);

  const load = useCallback(async () => {
    const [r, m] = await Promise.all([api<CircleView>(`/api/circles/${encodeURIComponent(id)}`), whoAmI()]);
    if (r.status === 401) return setStatus("anonymous");
    if (!r.ok) { setStatus("error"); setError(r.data.error ?? `HTTP ${r.status}`); return; }
    setView(r.data);
    if (m.ok) setMe(m.data);
    setStatus("ready");
    if (r.data.me) {
      const sh = await api<{ items: CircleShare[] }>(`/api/circles/${encodeURIComponent(id)}/shared`);
      setShared(sh.ok ? sh.data.items : null);
    }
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
  const crumbs = [{ label: "Home", href: "/" }, { label: "Circles", href: "/circles" }, { label: view?.circle.name ?? id }];
  if (status === "loading") return <PageShell crumbs={crumbs} title="Circle"><Loading /></PageShell>;
  if (status === "anonymous") return <PageShell crumbs={crumbs} title="Circle"><SignInPrompt what="Entering a circle needs a person." /></PageShell>;
  if (status === "error" || !view) return <PageShell crumbs={crumbs} title="Circle"><ErrorNote message={error ?? "unknown"} /></PageShell>;

  const { circle, members, me: mine, can, invitations, ceremonies, context } = view;
  const openCount = Array.isArray(invitations) ? invitations.length : invitations.open;
  const meId = me?.person.id ?? "";
  const episode = EPISODE_PATH.test(fromEpisode) ? fromEpisode : circle.episode_path ?? "";

  return (
    <PageShell
      crumbs={crumbs}
      title={<span className="flex flex-wrap items-center gap-2">{circle.name}{!circle.active && <Badge variant="outline">inactive</Badge>}{circle.is_public && <Badge variant="secondary">public</Badge>}</span>}
      description={<>{circle.intention} <span className="text-xs">· {members.length} member{members.length === 1 ? "" : "s"}{circle.capacity ? ` of ${circle.capacity}` : ""} · {circle.circle_type.replace("_", " ")} · facilitated by {circle.facilitator_name ?? circle.facilitator_id} · {mine ? (mine.role === "facilitator" ? "you are the facilitator" : "you are a member") : "you are not in this circle"}{circle.episode_path && <> · opened for <Link href={episodeWheelHref.room(circle.episode_path)} className="underline underline-offset-4" title={circle.episode_path}>episode {episodeNumber(circle.episode_path) ?? circle.episode_path}</Link></>}</span></>}
      actions={can.manage ? (
        <span className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setActive(!circle.active)}><Power className="mr-1.5 h-4 w-4" aria-hidden="true" />{circle.active ? "Deactivate" : "Activate"}</Button>
          {can.delete && <Button variant="destructive" onClick={remove}><Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />Delete</Button>}
        </span>
      ) : undefined}
    >
      {/* What is shared with the circle comes first for its members: it is how a circle is told of a share (jgwill/Miadi#1005). */}
      {mine && shared !== null && shared.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Shared with this circle</CardTitle><CardDescription>{`${shared.length} report${shared.length === 1 ? "" : "s"} from the inquiry shelf. Every member reads ${shared.length === 1 ? "it" : "them"} from their own account, under Shared.`}</CardDescription></CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {shared.map((r) => (
                <li key={r.artefact} className="py-1">
                  <OutsideLink href={`/research?report=${encodeURIComponent(r.artefact)}#shared`} className="miadi-press flex min-h-10 items-center gap-2 rounded-md px-2 py-1" aria-label={`Read ${r.title}`}>
                    <FileText aria-hidden size={16} strokeWidth={1.9} className="text-muted-foreground" style={{ flex: "0 0 auto" }} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium [overflow-wrap:anywhere]" title={r.title}>{r.title}</span>
                      <span className="block text-xs text-muted-foreground">Shared by {r.by.name ?? r.owner?.name ?? "its owner"}</span>
                      <span className="block font-mono text-xs text-muted-foreground">{new Date(r.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · {r.words} words</span>
                    </span>
                    <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} className="text-muted-foreground" style={{ flex: "0 0 auto" }} />
                  </OutsideLink>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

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
            {/* Inside the circle its own name says nothing; the episode titles do. */}
            <CeremonyList ceremonies={ceremonies} context={context && { ...context, circles: {} }} showEpisode emptyText="None yet." />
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
          <CardHeader><CardTitle>Open a ceremony</CardTitle><CardDescription>{episode ? <>A talking circle by default, bound to <Link href={episodeWheelHref.room(episode)} className="underline underline-offset-4">episode {episodeNumber(episode) ?? episode}</Link>. Clear the field to leave it free.</> : "A talking circle by default. Name an episode to bind it into the chronicle, or leave it free."}</CardDescription></CardHeader>
          <CardContent>
            <CeremonyOpenForm key={`${episode}|${subjectId}`} circleId={id} episodePath={episode} subject={subjectId ? { id: subjectId } : null} idPrefix="cp-open" onOpened={(ceremonyId) => router.push(`/ceremony/${encodeURIComponent(ceremonyId)}`)} />
          </CardContent>
        </Card>
      )}
    </PageShell>
  );
}
