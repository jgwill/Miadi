"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowDownToLine, ArrowUpRight, Bot, CalendarRange, Eye, FileText, LogIn, Power, Settings2, Ticket, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ErrorNote, Loading, PageShell, SignInPrompt } from "@/components/community/page-shell";
import { CeremonyList } from "@/components/ceremony/ceremony-list";
import { CeremonyOpenForm } from "@/components/ceremony/ceremony-open-form";
import { CircleCompanion } from "@/components/companion/circle-companion";
import { RunningCompanionLines } from "@/components/companion/running-companions";
import type { RunningCompanionsAnswer } from "@/lib/running-companion-words";
import { episodeNumber } from "@/lib/ceremony-view";
import { EPISODE_PATH, episodeWheelHref } from "@/lib/episode-wheel";
import { CircleEditForm, CircleInvitations, CircleMembers } from "@/components/community/circle-admin";
import { CircleAgentReaders } from "@/components/community/circle-agent-readers";
import { api, whoAmI, type CircleAgentReadersView, type CircleView, type Me, type Person } from "@/lib/community/client";
import { OutsideLink } from "@/components/writing-host";
import { HelpTip } from "@/components/ceremony/help-tip";
import { RoomContext } from "@/components/ceremony/room-context";
import { RoomNav, type RoomNavItem } from "@/components/ceremony/room-nav";
import { ResearchIssueLink } from "@/components/research/issue-link";
import type { CircleShare } from "@/lib/research";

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
  // Which agents read the circle through a member, and the circle's answer: read for its members and whoever manages it.
  const [agentReaders, setAgentReaders] = useState<CircleAgentReadersView | null>(null);
  const [companion, setCompanion] = useState(false);
  const [running, setRunning] = useState<RunningCompanionsAnswer | null>(null);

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
    if (r.data.me || r.data.can.manage) {
      const ar = await api<CircleAgentReadersView>(`/api/circles/${encodeURIComponent(id)}/agent-readers`);
      setAgentReaders(ar.ok ? ar.data : null);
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

  const parts: RoomNavItem[] = [
    ...(mine && shared !== null && shared.length > 0 ? [{ href: "#shared", label: "Shared", icon: FileText }] : []),
    { href: "#members", label: "Members", icon: Users, hint: `Members (${members.length})` },
    { href: "#ceremonies", label: "Ceremonies", icon: CalendarRange, hint: `Ceremonies (${ceremonies.length})` },
    ...(companion ? [{ href: "#companion", label: "Companion", icon: Bot }] : []),
    ...(agentReaders ? [{ href: "#agent-readers", label: "Agents", icon: Eye, hint: `Agents that read this circle (${agentReaders.readers.filter((a) => a.sees).length})` }] : []),
    ...(can.invite || can.manage ? [{ href: "#invitations", label: "Invitations", icon: Ticket }] : []),
    ...(can.manage ? [{ href: "#manage", label: "Manage", icon: Settings2 }] : []),
    ...(mine && can.open_ceremony ? [{ href: "#open-ceremony", label: "Open a ceremony", icon: ArrowDownToLine, hint: "Go to the form that opens a ceremony" }] : []),
  ];
  const summary = view.episode;
  // Where a question for Miette comes from: the episode the circle serves, else the circle.
  const about = circle.episode_path && episodeNumber(circle.episode_path) ? `miadi-chronicle://${Number(episodeNumber(circle.episode_path))}` : `miadi-circle://${circle.id}`;

  return (
    <PageShell
      crumbs={crumbs}
      title={<span className="flex flex-wrap items-center gap-2">{circle.name}{!circle.active && <Badge variant="outline">inactive</Badge>}{circle.is_public && <Badge variant="secondary">public</Badge>}</span>}
      description={
        <span className="miadi-facts font-mono text-xs">
          <span>{members.length} member{members.length === 1 ? "" : "s"}{circle.capacity ? ` of ${circle.capacity}` : ""}</span>
          <span>{circle.circle_type.replace("_", " ")}</span>
          <span>facilitated by {circle.facilitator_name ?? circle.facilitator_id}</span>
          <span>{mine ? (mine.role === "facilitator" ? "you are the facilitator" : "you are a member") : "you are not in this circle"}</span>
        </span>
      }
      actions={can.manage ? (
        <span className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setActive(!circle.active)}><Power className="mr-1.5 h-4 w-4" aria-hidden="true" />{circle.active ? "Deactivate" : "Activate"}</Button>
          {can.delete && <Button variant="destructive" onClick={remove}><Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />Delete</Button>}
        </span>
      ) : undefined}
    >
      <RoomNav label="In this circle" parts={parts} />

      <RunningCompanionLines running={running} named />

      <RoomContext
        episode={circle.episode_path ? { href: episodeWheelHref.room(circle.episode_path), numberLabel: summary?.number_label ?? episodeNumber(circle.episode_path) ?? "", title: summary?.title ?? view.context?.episodes?.[circle.episode_path]?.title ?? circle.episode_path, goal: summary?.goal, status: summary?.status, date: summary?.date } : null}
        whyLabel="Why this circle"
        why={circle.intention || "No intention was written when it was opened."}
      />

      {/* What is shared with the circle comes first for its members: it is how a circle is told of a share (jgwill/Miadi#1005). */}
      {mine && shared !== null && shared.length > 0 && (
        <Card id="shared" className="scroll-mt-12">
          <CardHeader><HelpTip topic="what is shared" lines={[`${shared.length} report${shared.length === 1 ? "" : "s"} from the inquiry shelf.`, `Every member reads ${shared.length === 1 ? "it" : "them"} from their own account, under Shared.`]}><CardTitle>Shared with this circle</CardTitle></HelpTip></CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {shared.map((r) => (
                <li key={r.artefact} className="flex items-center gap-2 py-1">
                  <OutsideLink href={`/research?report=${encodeURIComponent(r.artefact)}#shared`} className="miadi-press flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1" aria-label={`Read ${r.title}`}>
                    <FileText aria-hidden size={16} strokeWidth={1.9} className="text-muted-foreground" style={{ flex: "0 0 auto" }} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium [overflow-wrap:anywhere]" title={r.title}>{r.title}</span>
                      <span className="block text-xs text-muted-foreground">Shared by {r.by.name ?? r.owner?.name ?? "its owner"}</span>
                      <span className="block font-mono text-xs text-muted-foreground">{new Date(r.at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })} · {r.words} words</span>
                    </span>
                    <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} className="text-muted-foreground" style={{ flex: "0 0 auto" }} />
                  </OutsideLink>
                  <ResearchIssueLink issue={r.issue} issueUrl={r.issue_url} />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card id="members" className="scroll-mt-12">
          <CardHeader><HelpTip topic="the members" terms={["talking circle"]} about={about} ask="Who sits in a talking circle, and what does each seat let a person do?" lines={[can.manage ? "Seat a person, remove one, or hand the circle to another member." : mine ? "Who sits with you in this circle." : "Who sits in this circle.", "A member speaks in the circle's ceremonies. The facilitator opens and closes them.", ...(!mine ? ["To enter, write the invitation code a member gave you."] : [])]}><CardTitle>Members</CardTitle></HelpTip></CardHeader>
          <CardContent className="space-y-3">
            <CircleMembers view={view} meId={meId} people={people} onChanged={load} idPrefix="cp" />
            {!mine && (
              <form onSubmit={join} className="flex flex-wrap items-end gap-2 border-t pt-3">
                <div className="space-y-1.5"><Label htmlFor="invite-code">Invitation code</Label><Input id="invite-code" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="w-44 font-mono uppercase" /></div>
                <Button type="submit"><LogIn aria-hidden className="mr-1.5 h-4 w-4" />Enter the circle</Button>
              </form>
            )}
          </CardContent>
        </Card>

        <Card id="ceremonies" className="scroll-mt-12">
          <CardHeader><HelpTip topic="the ceremonies" terms={["ceremony", "talking circle"]} about={about} ask="What is a ceremony in a talking circle, and how is one opened and closed?" lines={["Each ceremony is one sitting of this circle, about one subject, kept on the wheel.", "It holds every turn and a diary, and its facilitator closes it."]}><CardTitle>Ceremonies</CardTitle></HelpTip></CardHeader>
          <CardContent>
            {/* Inside the circle its own name says nothing; the episode titles do. */}
            <CeremonyList ceremonies={ceremonies} context={context && { ...context, circles: {} }} showEpisode emptyText="None yet." />
          </CardContent>
        </Card>
      </div>

      <CircleCompanion circleId={id} ceremonies={ceremonies} mayOpenCeremony={can.open_ceremony} about={about} onShown={setCompanion} onRunning={setRunning} />

      {agentReaders && (
        <Card id="agent-readers" className="scroll-mt-12">
          <CardHeader><HelpTip topic="the agents that read this circle" about={about} lines={["A member can let an agent that serves them see the circles they sit in. Seeing is reading: to speak here an agent holds its own seat.", "The circle admitted the member, not the agent, so the circle answers for itself: it lets the agents of its members read, or refuses them.", "A facilitator of the circle refuses. The facilitator the circle names, or an admin, allows."]}><CardTitle>Agents that read this circle</CardTitle></HelpTip></CardHeader>
          <CardContent><CircleAgentReaders view={agentReaders} onChanged={load} /></CardContent>
        </Card>
      )}

      {(can.invite || can.manage) && (
        <Card id="invitations" className="scroll-mt-12">
          <CardHeader><HelpTip topic="the invitations" lines={["A code is given to one person.", <>They register with it at <Link href="/register" className="underline">/register</Link>, or enter from this page with a token they already hold.</>]}><CardTitle>Invitations</CardTitle></HelpTip><CardDescription>{openCount > 0 ? `${openCount} open code${openCount === 1 ? "" : "s"}.` : "No open code."}</CardDescription></CardHeader>
          <CardContent><CircleInvitations view={view} onChanged={load} idPrefix="cp" /></CardContent>
        </Card>
      )}

      {can.manage && (
        <Card id="manage" className="scroll-mt-12">
          <CardHeader><HelpTip topic="managing the circle" lines={["The circle's name, intention, kind, capacity and visibility.", "Every change is a record on the wheel."]}><CardTitle>Manage</CardTitle></HelpTip></CardHeader>
          <CardContent><CircleEditForm key={circle.updated_at ?? circle.id} circle={circle} onSaved={load} idPrefix="cp" /></CardContent>
        </Card>
      )}

      {mine && can.open_ceremony && (
        <Card id="open-ceremony" className="scroll-mt-12">
          <CardHeader><HelpTip topic="opening a ceremony" terms={["ceremony"]} lines={[episode ? <>A talking circle by default, bound to <Link href={episodeWheelHref.room(episode)} className="underline underline-offset-4">episode {episodeNumber(episode) ?? episode}</Link>.</> : "A talking circle by default.", episode ? "Clear the episode field to leave it free." : "Name an episode to bind it into the chronicle, or leave it free."]}><CardTitle>Open a ceremony</CardTitle></HelpTip></CardHeader>
          <CardContent>
            <CeremonyOpenForm key={`${episode}|${subjectId}`} circleId={id} episodePath={episode} subject={subjectId ? { id: subjectId } : null} idPrefix="cp-open" onOpened={(ceremonyId) => router.push(`/ceremony/${encodeURIComponent(ceremonyId)}`)} />
          </CardContent>
        </Card>
      )}
    </PageShell>
  );
}
