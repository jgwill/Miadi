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
import { ErrorNote, Loading, PageShell, SignInPrompt } from "@/components/community/page-shell";
import { ReturnLink } from "@/components/community/return-link";
import { api, readAgain, type Ceremony } from "@/lib/community/client";
import { TurnCard, type TurnRecord } from "@/components/ceremony/turn-card";
import { TurnText } from "@/components/ceremony/turn-text";
import { NamedPieces } from "@/components/pieces/named-pieces";
import { WhenLabel } from "@/components/ceremony/ceremony-parts";
import { parsePagePost } from "@/lib/page-post";
import { CeremonyCompanion } from "@/components/companion/ceremony-companion";
import { CeremonySessions } from "@/components/ceremony/ceremony-sessions";
import { RunningCompanionLines } from "@/components/companion/running-companions";
import type { RunningCompanionsAnswer } from "@/lib/running-companion-words";
import { MemoryAsk } from "@/components/ceremony/memory-ask";
import { EpisodeReviews } from "@/components/ceremony/episode-reviews";
import { EpisodeBelts } from "@/components/ceremony/episode-belts";
import { TurnComposer } from "@/components/ceremony/turn-composer";
import { DiaryComposer } from "@/components/ceremony/diary-composer";
import { ReactionLegend, TurnAnswers, type TurnAnswer, type TurnReactionHeld } from "@/components/ceremony/turn-answers";
import { HelpTip } from "@/components/ceremony/help-tip";
import { RoomContext } from "@/components/ceremony/room-context";
import { CeremonyAgreement } from "@/components/ceremony/ceremony-agreement";
import { CeremonyDrawingsLink } from "@/components/ceremony/ceremony-drawings-link";
import { RoomNav, type RoomNavItem } from "@/components/ceremony/room-nav";
import { RESPONSE_PRODUCER } from "@/lib/turn-response";
import { holdInView } from "@/lib/hold-in-view";
import { ArrowLeft, ArrowRight, Bot, BrainCircuit, CircleCheck, CircleDot, Feather, Handshake, LoaderCircle, MessagesSquare, MoonStar, NotebookPen, Rows3, Shapes, Users } from "lucide-react";

/** A facilitator's revision or approval handed to the agent who spoke the post (lib/agent-handoff.ts). */
type Handoff = { id: string; at: string; kind: "revision" | "publish"; turn_id: string; agent_name: string; status: "sent" | "off" | "no-door" | "failed"; detail: string; run_id?: string };
type Entry = { id: string; participant: string; phase: string; entryType: string; content: string; media?: { address: string; title?: string }[]; timestamp: string; metadata?: { participant_name?: string } };
type View = {
  ceremony: Ceremony;
  episode: { episode_path: string; episode_number?: number; summary?: { title: string; goal: string; status: string; number_label: string; date: string } } | null;
  /** The circle's ceremonies, oldest first (jgwill/Miadi#1061). */
  siblings?: { id: string; timestamp: string; type: string; direction: string; intention: string; closed: boolean }[];
  /** The node the ceremony gathers around, for a review its public page. #682 */
  subject?: { id: string; name: string; kind?: string; url?: string } | null;
  circle: { id: string; name: string; members: { person_id: string; role: string; name: string }[] } | null;
  /** Each turn with the answers people gave it (lib/turn-response.ts). */
  turns: (TurnRecord & { responses?: TurnAnswer[]; reactions?: TurnReactionHeld[]; origin?: { producer?: string } })[];
  diary: Entry[];
  handoffs?: Handoff[];
  closing: { id: string; intentions: string[]; timestamp: string } | null;
  closed: boolean;
  names: Record<string, string>;
  beings?: Record<string, "human" | "agent">;
  me: { id: string; name: string; role: string; member: boolean; facilitator: boolean } | null;
  can: { speak: boolean; witness: boolean; respond?: boolean; diary: boolean; close: boolean; ask: boolean };
};

/** One line that says the page is waiting for the wheel. */
function Asking({ children }: { children: string }) {
  return <p role="status" className="flex items-start gap-2 text-sm text-muted-foreground"><LoaderCircle aria-hidden strokeWidth={1.9} className="mt-0.5 h-4 w-4 shrink-0 motion-safe:animate-spin" />{children}</p>;
}

export default function CeremonyPage() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id);
  const router = useRouter();
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<string | null>(null);
  // An answer that says no (not a member, no such ceremony) is not a silence: asking again would not change it.
  const [refused, setRefused] = useState(false);
  // Whether the page says that it is asking: at once after an act or "Ask again", and on opening only when
  // the first read was not answered (jgwill/Miadi#1197).
  const [asking, setAsking] = useState(false);
  // Where an act was made that the page has not read back yet ("speak", "diary", "closing", or a turn's id).
  const [unread, setUnread] = useState<string[]>([]);
  // A signed-out visitor who opened a ceremony's link is asked to sign in and brought back here (jgwill/Miadi#709).
  const [anonymous, setAnonymous] = useState(false);
  const [said, setSaid] = useState("");
  const [learnings, setLearnings] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  // Whether the companion's section holds anything for this reader, so the bar leads to it (jgwill/Miadi#1197).
  const [companion, setCompanion] = useState(false);
  const [running, setRunning] = useState<RunningCompanionsAnswer | null>(null);
  const [drawings, setDrawings] = useState(false);
  const [sessions, setSessions] = useState(false);
  // Whether the agreement stands at the top, so the bar leads to it, and the last place of the page, where it stands otherwise.
  const [agreement, setAgreement] = useState(false);
  const [foot, setFoot] = useState<HTMLDivElement | null>(null);

  const read = useCallback(async (again: boolean) => {
    if (again) setAsking(true);
    const r = await readAgain(() => api<View>(`/api/ceremony/${encodeURIComponent(id)}`), undefined, () => setAsking(true));
    setAsking(false);
    if (r.status === 401) return setAnonymous(true);
    setRefused(r.status >= 400 && r.status < 500);
    if (!r.ok) return setError(r.status === 403 ? "Its circle is not open to you." : r.data.error ?? `HTTP ${r.status}`);
    // A reference may name the ceremony by the start of its id; the page, and
    // every write it makes, goes on under the whole id (jgwill/Miadi#680).
    if (r.data.ceremony.id !== id) return router.replace(`/ceremony/${encodeURIComponent(r.data.ceremony.id)}`);
    setView(r.data);
    setUnread([]);
    setError(null);
  }, [id, router]);
  /** Reads the ceremony again after an act the wheel has kept, made at this place of the page. A sign given to a turn
   *  empties no box, so there the page speaks only when the wheel is late. */
  const readAfter = useCallback((place: string) => { setUnread((held) => [...held.filter((p) => p !== place), place]); return read(["speak", "diary", "closing"].includes(place)); }, [read]);
  const askAgain = useCallback(() => void read(true), [read]);

  useEffect(() => { void read(false); }, [read]);

  // An address may name a turn, a diary entry or a part of the page (jgwill/Miadi#1430). It is here only once the wheel
  // has answered, so the page goes to it then, and marks the turn or the entry it was sent to.
  const [sentTo, setSentTo] = useState<string | null>(null);
  const answered = view !== null;
  useEffect(() => {
    if (!answered) return;
    let undo: (() => void) | undefined;
    const go = () => {
      undo?.();
      let named = "";
      try { named = decodeURIComponent(window.location.hash.slice(1)); } catch { /* it names no place */ }
      const place = named ? document.getElementById(named) : null;
      undo = place ? holdInView(place) : undefined;
      setSentTo(place?.id ?? null);
      if (place?.matches("li")) place.focus({ preventScroll: true });
    };
    go();
    window.addEventListener("hashchange", go);
    return () => { undo?.(); window.removeEventListener("hashchange", go); };
  }, [answered]);
  /** What a turn and a diary entry need to be an address of their own. */
  const placeOf = (id: string, look = "rounded-lg") => ({ id, tabIndex: -1, className: `scroll-mt-14 outline-none ${look} ${sentTo === id ? "ring-2 ring-ring" : ""}` });

  async function witness(beatId: string) {
    const r = await api(`/api/ceremony/${encodeURIComponent(id)}/turns/${encodeURIComponent(beatId)}/witness`, { method: "POST", json: {} });
    if (!r.ok) return toast.error(r.data.error ?? "Could not witness");
    const h = (r.data as { handoff?: Handoff | null }).handoff;
    if (h?.status === "sent") toast.success(`Approved. Sent to ${h.agent_name} to publish`);
    else if (h) toast.warning(`Approved. Not sent to ${h.agent_name}: ${h.detail}`);
    else toast.success("Witnessed");
    await readAfter(beatId);
  }
  async function close() {
    setBusy("close");
    const r = await api(`/api/ceremony/${encodeURIComponent(id)}/close`, { method: "POST", json: { learnings: learnings.split("\n").map((s) => s.trim()).filter(Boolean) } });
    setBusy(null);
    if (!r.ok) return toast.error(r.data.error ?? "Could not close");
    toast.success("The circle is closed");
    await readAfter("closing");
  }

  const crumbs = [{ label: "Home", href: "/" }, { label: "Ceremonies", href: "/ceremony/ceremonies" }, ...(view?.circle ? [{ label: view.circle.name, href: `/circles/${encodeURIComponent(view.circle.id)}` }] : []), { label: view ? view.ceremony.type.replace("_", " ") : "Ceremony" }];
  if (anonymous) return <PageShell crumbs={crumbs} title="Ceremony"><SignInPrompt what="A ceremony is open to the people on the wheel." /></PageShell>;
  // A read that fails after an act leaves on the page what it already shows, under a note that says so.
  if (error && !view) return <PageShell crumbs={crumbs} title="Ceremony">{refused ? <ErrorNote title="This ceremony cannot be shown" message={error} /> : <ErrorNote message={error} onAgain={askAgain} asking={asking} />}</PageShell>;
  if (!view) return (
    <PageShell crumbs={crumbs} title="Ceremony">
      {asking && <Asking>The wheel has not answered yet. This page asks it again by itself.</Asking>}
      <Loading lines={5} />
    </PageShell>
  );

  const { ceremony, episode, subject, circle, turns, diary, closing, closed, me, can, names } = view;
  const name = (pid: string) => names[pid] ?? pid;
  // Said where the act was made, so nobody believes it lost and does it twice (jgwill/Miadi#1197).
  const kept = (place: string) => {
    if (!unread.includes(place)) return null;
    if (error) return <ErrorNote title="This page shows what was there before" message="What you did is kept. This page could not read the ceremony again." onAgain={refused ? undefined : askAgain} asking={asking} />;
    return asking ? <Asking>What you did is kept. This page is reading the ceremony again.</Asking> : null;
  };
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

  // Who the composer offers after `@`, and whose `@Name` a turn links: the circle's members and who is present.
  const being = (pid: string) => view.beings?.[pid] ?? (pid.startsWith("node:agent:") ? "agent" : "human");
  const people = [...new Map([...(circle?.members ?? []).map((m) => [m.person_id, { id: m.person_id, name: m.name, being: being(m.person_id) }] as const), ...ceremony.participants.map((pid) => [pid, { id: pid, name: name(pid), being: being(pid) }] as const)]).values()].filter((p) => p.name !== p.id);
  // Where a question for Miette comes from: the episode when the ceremony serves one, else the ceremony.
  const about = episode?.episode_number ? `miadi-chronicle://${episode.episode_number}` : `miadi-ceremony://${ceremony.id}`;
  const siblings = view.siblings ?? [];
  const at = siblings.findIndex((c) => c.id === ceremony.id);
  const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const prev = at > 0 ? siblings[at - 1] : null;
  const next = at >= 0 && at < siblings.length - 1 ? siblings[at + 1] : null;
  const out: RoomNavItem[] = [
    ...(circle ? [{ href: `/circles/${encodeURIComponent(circle.id)}`, label: circle.name, icon: Users, hint: `The circle: ${circle.name}` }] : []),
    ...(prev ? [{ href: `/ceremony/${encodeURIComponent(prev.id)}`, label: day(prev.timestamp), icon: ArrowLeft, iconOnly: drawings, hint: `The ceremony before, ${day(prev.timestamp)}${prev.closed ? ", closed" : ""}: ${prev.intention}` }] : []),
    ...(next ? [{ href: `/ceremony/${encodeURIComponent(next.id)}`, label: day(next.timestamp), icon: ArrowRight, iconOnly: drawings, hint: `The ceremony after, ${day(next.timestamp)}${next.closed ? ", closed" : ""}: ${next.intention}` }] : []),
  ];
  const parts: RoomNavItem[] = [
    ...(agreement ? [{ href: "#agreement", label: "Agreement", icon: Handshake }] : []),
    { href: "#turns", label: "Turns", icon: MessagesSquare, hint: `Turns (${turns.length})` },
    ...(can.speak && !closed ? [{ href: "#your-turn", label: "Your turn", icon: Feather }] : []),
    ...(companion ? [{ href: "#companion", label: "Companion", icon: Bot }] : []),
    ...(sessions ? [{ href: "#sessions", label: "Sessions", icon: Rows3 }] : []),
    ...(drawings ? [{ href: "#drawings", label: "Drawings", icon: Shapes }] : []),
    // The memory card shows itself to a reader who may not ask only when a conversation is shared there.
    ...(can.ask ? [{ href: "#memory", label: "Memory", icon: BrainCircuit }] : []),
    { href: "#diary", label: "Diary", icon: NotebookPen },
    { href: "#closing", label: "Closing", icon: MoonStar },
  ];
  const summary = episode?.summary;

  return (
    <PageShell
      crumbs={crumbs}
      title={<span className="capitalize">{ceremony.type.replace("_", " ")} <span className="text-muted-foreground">· {ceremony.direction}</span></span>}
      description={
        <span className="miadi-facts font-mono text-xs">
          <span>opened {new Date(ceremony.timestamp).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
          {at >= 0 && siblings.length > 1 && <span>{at + 1} of {siblings.length} in the circle</span>}
          <span>{turns.length} turn{turns.length === 1 ? "" : "s"}</span>
        </span>
      }
      actions={<Badge variant={closed ? "secondary" : "default"} className="gap-1">{closed ? <CircleCheck aria-hidden className="h-3.5 w-3.5" /> : <CircleDot aria-hidden className="h-3.5 w-3.5" />}{closed ? "closed" : "open"}</Badge>}
    >
      <RoomNav label="In this ceremony" out={out} parts={parts} />

      <RunningCompanionLines running={running} />

      <RoomContext
        episode={episode ? { href: `/chronicle/${encodeURIComponent(episode.episode_path)}`, numberLabel: summary?.number_label ?? String(episode.episode_number ?? ""), title: summary?.title ?? episode.episode_path, goal: summary?.goal, status: summary?.status, date: summary?.date } : null}
        whyLabel="Why this ceremony"
        why={ceremony.intentions.length ? ceremony.intentions.join(" · ") : "No intention was written when it was opened."}
        subject={subject ? { name: subject.name, href: subject.url } : null}
        present={ceremony.participants.map((pid) => ({ id: pid, name: name(pid), being: being(pid) }))}
      />

      {me && <CeremonyAgreement ceremonyId={ceremony.id} closed={closed} foot={foot} onShown={setAgreement} />}

      {!me && <p className="text-sm text-muted-foreground"><ReturnLink className="underline">Sign in</ReturnLink> to take part.</p>}

      <section id="turns" aria-labelledby="turns-heading" className="scroll-mt-12 space-y-3">
        <HelpTip topic="the turns" terms={["talking circle", "turn"]} ask="How does a talking circle work, and how do I answer a turn?" about={about} lines={[
          "Each person speaks in turn, and what they say is kept on the wheel with their name. Witnessing a turn says you heard it.",
          <ReactionLegend key="legend" />,
          "Who gave each sign is shown by name, never as a count. Press a direction sign again to take it back. Your latest thumb counts: press the other to change it.",
        ]}>
          <h2 id="turns-heading" className="text-lg font-medium">Turns</h2>
        </HelpTip>
        {turns.length === 0 ? <p className="text-sm text-muted-foreground">No one has spoken yet.</p> : (
          <ol className="space-y-3">
            {turns.map((t, i) => (
              <li key={t.id} {...placeOf(`turn-${t.id}`)}>
                <TurnCard
                  turn={t}
                  index={i + 1}
                  people={people}
                  onWitness={can.witness && !closed && me && t.speaker !== me.id && !(t.witnesses ?? []).includes(me.id) ? () => witness(t.id) : undefined}
                  pagePost={pagePostStatus(t)}
                  approves={!!me && seats.has(me.id)}
                  onRevise={can.speak && !closed ? () => revise(t) : undefined}
                  footer={<>
                    <HandoffLines records={(view.handoffs ?? []).filter((h) => h.turn_id === t.id)} />
                    <TurnAnswers ceremonyId={id} turnId={t.id} answers={t.responses ?? []} reactions={t.reactions ?? []} meId={me?.id} canAnswer={!!can.respond && !closed && !!me && t.speaker !== me.id && t.origin?.producer !== RESPONSE_PRODUCER} onAnswered={() => readAfter(t.id)} />
                    {kept(t.id)}
                  </>}
                />
              </li>
            ))}
          </ol>
        )}
        {kept("speak")}
        {can.speak && !closed && <div id="your-turn" className="scroll-mt-12"><TurnComposer ceremonyId={id} value={said} onValueChange={setSaid} onSpoken={() => readAfter("speak")} people={people} /></div>}
      </section>

      {episode && <CeremonyCompanion ceremonyId={ceremony.id} episode={episode.episode_path} circleId={circle?.id} closed={closed} about={about} onShown={setCompanion} onRunning={setRunning} />}
      <CeremonySessions ceremonyId={ceremony.id} about={about} again={running?.companions.filter((c) => c.state !== "starting" && c.state !== "away").map((c) => c.place).join(" ")} onShown={setSessions} />
      {episode && <CeremonyDrawingsLink ceremonyId={ceremony.id} onShown={setDrawings} />}

      {episode && <div id="reviews" className="scroll-mt-12"><EpisodeReviews episodePath={episode.episode_path} episodeNumber={episode.episode_number} ceremonyId={ceremony.id} /></div>}

      {episode && <EpisodeBelts episodePath={episode.episode_path} episodeNumber={episode.episode_number} />}

      {/* Every reader of the room reads the conversations shared in it; asking stays the permission ask_memory. */}
      <div id="memory" className="scroll-mt-12"><MemoryAsk ceremonyId={ceremony.id} inCircle={!!circle} subject={subject ? { id: subject.id, name: subject.name } : null} canAsk={!!can.ask} /></div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card id="diary" className="scroll-mt-12">
          <CardHeader><HelpTip topic="the diary" terms={["diary entry"]} about={about} lines={["Each entry is one voice, in one phase of the ceremony.", "A turn is said to the circle. A diary entry is your own notebook in the ceremony, for whoever reads it later."]}><CardTitle>Diary</CardTitle></HelpTip></CardHeader>
          <CardContent className="space-y-4">
            {diary.length === 0 ? <p className="text-sm text-muted-foreground">The diary is empty.</p> : (
              <ul className="space-y-3 [overflow-wrap:anywhere]">
                {diary.map((d) => (
                  <li key={d.id} {...placeOf(`diary-${d.id}`, "rounded-md border p-3 text-sm")}>
                    <p className="mb-1 text-xs text-muted-foreground">{d.metadata?.participant_name ?? name(d.participant)} · {d.phase} · {d.entryType} · {new Date(d.timestamp).toLocaleString()}</p>
                    <p className="whitespace-pre-wrap"><TurnText text={d.content} people={people} /></p>
                    <NamedPieces text={d.content} media={d.media} />
                  </li>
                ))}
              </ul>
            )}
            {kept("diary")}
            {can.diary && <DiaryComposer ceremonyId={id} onWritten={() => readAfter("diary")} />}
          </CardContent>
        </Card>

        <Card id="closing" className="scroll-mt-12">
          <CardHeader><HelpTip topic="the closing" terms={["ceremony"]} about={about} lines={["The facilitator closes the ceremony, with what the circle learned, one line each.", "A closed ceremony keeps every turn and the diary, and takes no new turn."]}><CardTitle>Closing</CardTitle></HelpTip>{closing && <CardDescription>Closed {new Date(closing.timestamp).toLocaleString()}</CardDescription>}{!closing && !can.close && <CardDescription>Still open.</CardDescription>}</CardHeader>
          <CardContent className="space-y-3">
            {closing ? (
              <ul className="list-disc space-y-1 pl-5 text-sm [overflow-wrap:anywhere]">{closing.intentions.map((l, i) => <li key={i}>{l}</li>)}</ul>
            ) : can.close ? (
              <>
                <div className="space-y-1.5"><Label htmlFor="learnings">What the circle learned (one line each, optional)</Label><Textarea id="learnings" rows={3} value={learnings} onChange={(e) => setLearnings(e.target.value)} /></div>
                {kept("closing")}
                <Button onClick={close} disabled={busy === "close" || unread.includes("closing")}><MoonStar aria-hidden className="mr-1.5 h-4 w-4" />{busy === "close" ? "Closing…" : "Close the circle"}</Button>
              </>
            ) : null}
            {circle && <p className="text-xs text-muted-foreground">Circle: <Link href={`/circles/${encodeURIComponent(circle.id)}`} className="underline">{circle.name}</Link> · {circle.members.map((m) => m.name).join(", ")}</p>}
          </CardContent>
        </Card>
      </div>

      <div ref={setFoot} className="empty:hidden" />
    </PageShell>
  );
}

/** Under the turn that caused it: what was handed to the post's agent, or why it was not. */
function HandoffLines({ records }: { records: Handoff[] }) {
  if (records.length === 0) return null;
  return (
    <ul className="space-y-1 text-xs">
      {records.map((h) => {
        const what = h.kind === "revision" ? "Revision" : "Approval";
        const to = h.kind === "revision" ? "revise" : "publish";
        return (
          <li key={h.id} className={h.status === "sent" ? "text-muted-foreground" : "text-destructive"}>
            ↪ {h.status === "sent" ? `${what} sent to ${h.agent_name} to ${to}` : `${what} not sent to ${h.agent_name}: ${h.detail}`} · <WhenLabel iso={h.at} />
          </li>
        );
      })}
    </ul>
  );
}
