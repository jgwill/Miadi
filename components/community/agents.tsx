"use client";

/**
 * A person's agents (Episode 580, phase 2): each agent with the words that were
 * said, the form that defines an agent, the form that says a relation, and an
 * agent's tokens. /me/agents is made of these; /me shows `AgentRelationLines`
 * to an agent about itself.
 *
 * The words on screen are the wheel's: comes from, answers for, serves, sees
 * circles. No sentence is written for the person: every words field starts
 * empty and is required. What a statement will change is shown before it is
 * said, because saying a relation again replaces what the wheel held.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AppWindow, Ban, Bot, ChevronDown, CircleDot, CircleSlash, DoorClosed, Eye, HandHelping, KeyRound, LoaderCircle, LogOut, Monitor, MonitorDot, MonitorOff, PenLine, ScanEye, Replace, Send, ShieldAlert, ShieldCheck, Sprout, TriangleAlert, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { TokenDialog } from "@/components/community/token-dialog";
import { agentKindLabel, api, type AgentDetail, type AgentRelations, type Person, type PersonAgent, type PersonStatus, type Said, type SeesCircles, type SessionChoice, type Token } from "@/lib/community/client";

const ICON = { flex: "0 0 auto" } as const;
type Changed = () => void | Promise<void>;
type Kind = "comes_from" | "responsibility_held_by" | "serves";
/** The person at the page. `steers`: they steer a session, so they can give an agent full reach (jgwill/Miadi#1513). */
type Self = { id: string; name: string; steers: boolean };

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
/** The last segment of a wheel or credential id: what tells one from another. The whole id goes in `title`. */
const lastSegment = (id: string) => id.split(":").slice(-1)[0];
/** Where an agent's card sits on /me/agents, so a row elsewhere can lead to it. */
export const agentAnchor = (id: string) => `agent-${lastSegment(id)}`;
const moment = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
/** A warning inside an unfold, and the confirm of an act that takes something away: readable on both themes. */
export const WARN = "text-red-700 dark:text-red-400";
/**
 * The filled confirm of an act that takes something away. It does not take `miadi-press`: that class washes
 * the background on hover and outranks a utility fill, which left white words on a pale ground. It carries
 * the same press, focus and reduced-motion behaviour itself, and keeps its fill under a pointer.
 */
export const TAKES_AWAY = "bg-red-700 text-white transition-transform duration-100 hover:bg-red-800 active:scale-[0.94] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current motion-reduce:transition-none motion-reduce:active:scale-100 dark:bg-red-400 dark:text-black dark:hover:bg-red-300";

/** What an agent sees of a person's circles, said to that person ("your") or about them ("their"). */
export function seesLabel(sees: SeesCircles, whose: "your" | "their"): string {
  const sit = whose === "your" ? "you sit" : "they sit";
  const facilitate = whose === "your" ? "you facilitate" : "they facilitate";
  if (sees === "sits_in") return `sees every circle ${sit} in`;
  if (sees === "facilitated") return `sees the circles ${facilitate}`;
  return `sees none of ${whose} circles`;
}

const NO_SESSIONS: SessionChoice = { start: false, reach: "none" };

/** The choice as it opens something today: what was said beyond what the person holds is left out (jgwill/Miadi#1513). */
const heldNow = (s: SessionChoice = NO_SESSIONS): SessionChoice => ({ start: s.start && !s.starts_none, reach: s.only_reads ? "session_witness" : s.reach });

/**
 * What an agent inherits of a person's sessions, said to that person ("your") or about them
 * ("their"): what it reaches of the sessions they reach, and whether it starts sessions where they
 * may (jgwill/Miadi#1203). Nothing chosen reads as nothing, never as an absence.
 */
export function sessionsLabel(sessions: SessionChoice | undefined, whose: "your" | "their"): string {
  const s = heldNow(sessions);
  const they = whose === "your" ? "you" : "they";
  const reach = s.reach === "session_full" ? `has full reach on the sessions ${they} reach` : s.reach === "session_witness" ? `witnesses the sessions ${they} reach` : `reaches none of ${whose} sessions`;
  return s.start ? `${reach}, starts sessions where ${they} may` : `${reach}, starts none`;
}

/** The same choice as one short fact for a row: "sessions: full, starts", "no sessions". */
export function sessionsShort(sessions: SessionChoice | undefined): string {
  const s = heldNow(sessions);
  if (s.reach === "none" && !s.start) return "no sessions";
  const level = s.reach === "session_full" ? "full" : s.reach === "session_witness" ? "witness" : "none";
  return `sessions: ${level}${s.start ? ", starts" : ""}`;
}

/**
 * What an agent holds of a person's sessions, as glyphs (critic U2): MonitorDot when it reaches
 * them (full or witness), AppWindow when it starts them, MonitorOff when it holds neither.
 */
export function SessionsGlyph({ sessions, className = "ml-1.5" }: { sessions: SessionChoice | undefined; className?: string }) {
  const s = heldNow(sessions);
  const Reach = REACH_ICON[s.reach];
  return (
    // Decoration beside words that say the same: hidden from screen readers, its words in title (critic U15).
    <span aria-hidden className={`${className} inline-flex items-center gap-0.5 align-[-3px]`} title={sessionsShort(s)}>
      <Reach size={15} strokeWidth={1.9} className={s.reach === "none" ? "text-muted-foreground" : ""} style={ICON} />
      {s.start && <AppWindow size={15} strokeWidth={1.9} style={ICON} />}
    </span>
  );
}

/** One glyph per reach level (critic U2, U13): none MonitorOff, witness ScanEye, full MonitorDot. */
const REACH_ICON: Record<SessionChoice["reach"], typeof Sprout> = { none: MonitorOff, session_witness: ScanEye, session_full: MonitorDot };
/** The glyph of a whole session choice, for a line that states it. */
const sessionsIcon = (s: SessionChoice) => (s.reach === "none" && s.start ? AppWindow : REACH_ICON[s.reach]);

const REACH_RANK: Record<SessionChoice["reach"], number> = { none: 0, session_witness: 1, session_full: 2 };

/** An off switch's track at 3:1 or more on the card and under the row's gold hover wash (critic U1, jgwill/Miadi#1203). */
const SWITCH = "data-[state=unchecked]:bg-[#7a7a7a]";

/** The same choice said to the agent itself, about the person it serves. */
export function sessionsSaidToAgent(sessions: SessionChoice | undefined): string {
  const s = heldNow(sessions);
  const reach = s.reach === "session_full" ? "you have full reach on the sessions they reach" : s.reach === "session_witness" ? "you witness the sessions they reach" : "you reach none of their sessions";
  return s.start ? `${reach}, you start sessions where they may` : `${reach}, you start none`;
}

/** Whether a seat is active, as the glyph every row leads with. */
export function SeatState({ status }: { status: PersonStatus }) {
  const active = status !== "deactivated";
  const Glyph = active ? CircleDot : Ban;
  return (
    <span className="inline-flex" title={active ? "active" : "deactivated: its tokens open nothing"}>
      <Glyph aria-hidden size={16} strokeWidth={1.9} className={active ? "" : "text-muted-foreground"} style={ICON} />
      <span className="sr-only">{active ? "active" : "deactivated"}</span>
    </span>
  );
}

/** The words of one relation, with who said them and since when. */
function Words({ said, youId }: { said: Said; youId?: string }) {
  const speaker = said.said_by && said.said_by === youId ? "you" : said.said_by_name ?? "nobody the wheel names";
  return (
    <span className="block space-y-0.5">
      {said.words ? <span className="block [overflow-wrap:anywhere]">“{said.words}”</span> : <span className="block text-muted-foreground">No words were kept with it.</span>}
      {/* One fact a line on a narrow screen, one line of facts on a wide one. A date never breaks before its year. */}
      <span className="flex flex-col font-mono text-xs text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-2">
        <span className="[overflow-wrap:anywhere]">said by {speaker}</span>
        <span aria-hidden className="hidden sm:inline">·</span>
        <span className="whitespace-nowrap">since {day(said.since)}</span>
      </span>
    </span>
  );
}

function RelationLine({ icon: Icon, title, fact, glyph, said, youId }: { icon: typeof Sprout; title: React.ReactNode; fact?: string; glyph?: React.ReactNode; said: Said; youId?: string }) {
  return (
    <li className="flex gap-2.5 py-2">
      <Icon aria-hidden size={16} strokeWidth={1.9} className="mt-0.5 text-muted-foreground" style={ICON} />
      <span className="min-w-0 flex-1 space-y-0.5 text-sm">
        <span className="block font-medium">{title}{fact && <span className="font-normal text-muted-foreground">, {fact}</span>}{glyph}</span>
        <Words said={said} youId={youId} />
      </span>
    </li>
  );
}

/**
 * An agent's relations, whole: whom it comes from, who answers for it, whom it
 * serves, and the circles it sees through them. `voice`: "agent" speaks to the
 * agent itself ("You come from Ada"); "person" speaks about it and calls the
 * reader "you" where a relation names them.
 */
export function AgentRelationLines({ relations, voice, youId }: { relations: AgentRelations; voice: "agent" | "person"; youId?: string }) {
  const who = (id: string, name: string) => (voice === "person" && id === youId ? "you" : name);
  const empty = relations.comes_from.length + relations.responsibility_held_by.length + relations.serves.length === 0;
  if (empty) return <p className="py-2 text-sm text-muted-foreground">{voice === "agent" ? "The wheel holds no relation between you and a person yet." : "The wheel holds no relation for this agent yet."}</p>;
  return (
    <ul className="divide-y">
      {relations.comes_from.map((r) => (
        <RelationLine key={`o-${r.person_id}`} icon={Sprout} title={voice === "agent" ? `You come from ${r.person_name}` : `Comes from ${who(r.person_id, r.person_name)}`} said={r} youId={youId} />
      ))}
      {relations.responsibility_held_by.map((r) => (
        <RelationLine key={`r-${r.person_id}`} icon={ShieldCheck} title={voice === "agent" ? `${r.person_name} answers for you` : who(r.person_id, r.person_name) === "you" ? "You answer for it" : `${r.person_name} answers for it`} said={r} youId={youId} />
      ))}
      {relations.serves.map((r) => (
        <RelationLine key={`s-${r.person_id}`} icon={HandHelping} title={voice === "agent" ? `You serve ${r.person_name}` : `Serves ${who(r.person_id, r.person_name)}`} glyph={<SessionsGlyph sessions={r.sessions} />} fact={voice === "agent" ? `${seesLabel(r.sees_circles, "their").replace(/^sees/, "you see")}; ${sessionsSaidToAgent(r.sessions)}` : `${seesLabel(r.sees_circles, r.person_id === youId ? "your" : "their")}; ${sessionsLabel(r.sessions, r.person_id === youId ? "your" : "their")}`} said={r} youId={youId} />
      ))}
      {relations.sees_circles.length > 0 && (
        <li className="flex gap-2.5 py-2">
          <Eye aria-hidden size={16} strokeWidth={1.9} className="mt-0.5 text-muted-foreground" style={ICON} />
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-medium">{voice === "agent" ? "Circles you see" : "Circles it sees"}</span>
            <span className="flex flex-col">
              {relations.sees_circles.map((c) => (
                <Link key={`${c.circle_id}-${c.through_person_id}`} href={`/circles/${encodeURIComponent(c.circle_id)}`} className="miadi-press -mx-1 flex min-h-[34px] flex-col items-start justify-center gap-y-1 rounded-md px-1 py-1.5 sm:flex-row sm:items-center sm:justify-start sm:gap-x-2.5" title={`${c.circle_name}, seen through ${c.through_person_name}`}>
                  <span className="underline underline-offset-4 [overflow-wrap:anywhere]">{c.circle_name}</span>
                  <span className="font-mono text-xs text-muted-foreground">through {who(c.through_person_id, c.through_person_name)}</span>
                </Link>
              ))}
            </span>
          </span>
        </li>
      )}
    </ul>
  );
}

/** The people a relation can name, read once when a form needs them. Agents are left out of the list. */
export function usePeople(enabled: boolean): Person[] {
  const [people, setPeople] = useState<Person[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    void api<{ people: Person[] }>("/api/identity/people?status=active&limit=1000").then((r) => {
      if (live && r.ok) setPeople(r.data.people.filter((p) => p.being !== "agent").sort((a, b) => a.name.localeCompare(b.name)));
    });
    return () => { live = false; };
  }, [enabled]);
  return people;
}

const SEES_OPTIONS: { value: SeesCircles; label: string }[] = [
  { value: "none", label: "None of your circles" },
  { value: "facilitated", label: "The circles you facilitate" },
  { value: "sits_in", label: "Every circle you sit in" },
];

function PersonSelect({ id, value, onChange, me, people }: { id: string; value: string; onChange: (v: string) => void; me: Self; people: Person[] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full sm:w-64"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value={me.id}>You ({me.name})</SelectItem>
        {people.filter((p) => p.id !== me.id).map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

const REACH_OPTIONS: { value: SessionChoice["reach"]; label: string }[] = [
  { value: "none", label: "None: no session of yours" },
  { value: "session_witness", label: "Witness: sees and reads them" },
  { value: "session_full", label: "Full: every act you may do" },
];

function ReachSelect({ id, describedBy, steers, value, onChange }: { id: string; describedBy?: string; steers: boolean; value: SessionChoice["reach"]; onChange: (v: SessionChoice["reach"]) => void }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as SessionChoice["reach"])}>
      <SelectTrigger id={id} aria-describedby={describedBy} className="w-full sm:w-80"><SelectValue /></SelectTrigger>
      <SelectContent>{REACH_OPTIONS.map((o) => { const Glyph = REACH_ICON[o.value]; return <SelectItem key={o.value} value={o.value} disabled={o.value === "session_full" && !steers} className="data-[disabled]:text-muted-foreground data-[disabled]:opacity-100"><span className="inline-flex items-center gap-2"><Glyph aria-hidden size={15} strokeWidth={1.9} style={ICON} />{o.value === "session_full" && !steers ? "Full: needs a linked account" : o.label}</span></SelectItem>; })}</SelectContent>
    </Select>
  );
}

/**
 * The two session choices a person makes for an agent that serves them (jgwill/Miadi#1203): what
 * it reaches of the sessions they reach, and whether it starts sessions where they may. Two
 * choices: reach without start, start without reach, both, or neither, which is the default.
 */
function SessionChoices({ id, steers, value, onChange }: { id: string; steers: boolean; value: SessionChoice; onChange: (v: SessionChoice) => void }) {
  return (
    <div className="space-y-3">
      <div className="space-y-1.5"><Label htmlFor={`${id}-reach`} className={FIELD_LABEL}><Monitor aria-hidden size={15} strokeWidth={1.9} style={ICON} />What it reaches of the sessions you reach</Label><ReachSelect id={`${id}-reach`} describedBy={`${id}-reach-help`} steers={steers} value={value.reach} onChange={(reach) => onChange({ ...value, reach })} /><p id={`${id}-reach-help`} className="text-xs text-muted-foreground">{steers ? "Your own sessions and those your trust reaches, never more than you hold. It never holds your seat itself." : "No account on a machine of the factory is linked to you, so you steer no session and start none. It can witness the sessions you reach. An admin links an account to a person."}</p></div>
      <Label htmlFor={`${id}-start`} className="miadi-press -mx-1 flex min-h-[34px] cursor-pointer items-center gap-2 rounded-md px-1 leading-5"><Switch id={`${id}-start`} className={SWITCH} checked={value.start} disabled={!steers} onCheckedChange={(start) => onChange({ ...value, start })} /><AppWindow aria-hidden size={15} strokeWidth={1.9} style={ICON} />Let it start sessions where you may</Label>
    </div>
  );
}

function SeesSelect({ id, value, onChange }: { id: string; value: SeesCircles; onChange: (v: SeesCircles) => void }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as SeesCircles)}>
      <SelectTrigger id={id} className="w-full sm:w-64"><SelectValue /></SelectTrigger>
      <SelectContent>{SEES_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
    </Select>
  );
}

/** One fact of what an act will do: an icon at its left, one line. */
export function Fact({ icon: Icon, children, warn = false }: { icon: typeof Sprout; children: React.ReactNode; warn?: boolean }) {
  return (
    <li className={`flex items-start gap-2 ${warn ? WARN : ""}`}>
      <Icon aria-hidden size={15} strokeWidth={1.9} className={`mt-0.5 ${warn ? "" : "text-muted-foreground"}`} style={ICON} />
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{children}</span>
    </li>
  );
}

export const FIELD_LABEL = "flex items-center gap-1.5 leading-5";
/** The grants a statement carries: what it sees of the circles, then the session choices. Each choice left at none gives nothing. */
const grantsFor = (sees: SeesCircles, sessions: SessionChoice = NO_SESSIONS) => [
  ...(sees === "none" ? [] : [{ kind: "see_circles", scope: sees }]),
  ...(sessions.start ? [{ kind: "start_sessions", scope: "all" }] : []),
  ...(sessions.reach === "none" ? [] : [{ kind: sessions.reach, scope: "all" }]),
];
const refusal = (data: { error?: string; issues?: string[] }) => [data.error, ...(data.issues ?? [])].filter(Boolean).join(" · ") || "The wheel refused it";

/** Define an agent you made: its name, where it comes from, and, when you say so, who answers for it and whom it serves. */
export function DefineAgentForm({ me, manages, onDefined }: { me: Self; manages: boolean; onDefined: Changed }) {
  // Naming another person is for whoever manages people; nobody else needs the directory.
  const people = usePeople(manages);
  const [name, setName] = useState("");
  const [origin, setOrigin] = useState("");
  const [held, setHeld] = useState({ on: false, words: "" });
  const [serves, setServes] = useState<{ on: boolean; person: string; words: string; sees: SeesCircles; sessions: SessionChoice }>({ on: false, person: me.id, words: "", sees: "none", sessions: NO_SESSIONS });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await api<{ agent: { id: string; name: string } }>("/api/identity/agents", {
      method: "POST",
      json: {
        agent: { name: name.trim() },
        comes_from: [{ person_id: me.id, words: origin }],
        ...(held.on ? { responsibility_held_by: [{ person_id: me.id, words: held.words }] } : {}),
        ...(serves.on ? { serves: [{ person_id: serves.person, words: serves.words, ...(serves.person === me.id ? { grants: grantsFor(serves.sees, serves.sessions) } : {}) }] } : {}),
      },
    });
    setBusy(false);
    if (!r.ok) return setError(refusal(r.data as { error?: string; issues?: string[] }));
    toast.success(`${r.data.agent.name} is on the wheel`);
    setName("");
    setOrigin("");
    setHeld({ on: false, words: "" });
    setServes({ on: false, person: me.id, words: "", sees: "none", sessions: NO_SESSIONS });
    await onDefined();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5"><Label htmlFor="agent-name" className={FIELD_LABEL}>Its name</Label><Input id="agent-name" required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" className="sm:w-64" /></div>
      <div className="space-y-1.5">
        <Label htmlFor="agent-origin" className={FIELD_LABEL}><Sprout aria-hidden size={15} strokeWidth={1.9} style={ICON} />It comes from you. Say it in your own words</Label>
        <Textarea id="agent-origin" required rows={2} maxLength={2000} value={origin} onChange={(e) => setOrigin(e.target.value)} />
      </div>

      <div className="space-y-3 border-t pt-3">
        <Label htmlFor="agent-held-on" className="miadi-press -mx-1 flex min-h-[34px] cursor-pointer items-center gap-2 rounded-md px-1 leading-5"><Switch id="agent-held-on" className={SWITCH} checked={held.on} onCheckedChange={(on) => setHeld({ ...held, on })} /><ShieldCheck aria-hidden size={15} strokeWidth={1.9} style={ICON} />Say that you answer for it</Label>
        {/* Said before the switch is touched: for a person who does not manage people, this form is the only place to say it. */}
        <ul className="space-y-1.5 text-sm"><Fact icon={KeyRound}>{manages ? "Whoever answers for an agent generates its tokens. You can also say it afterwards, from the agent's row." : "Whoever answers for an agent generates its tokens. You can say it only here, while you define it: afterwards an admin says who answers for it."}</Fact></ul>
        {held.on && <div className="space-y-1.5"><Label htmlFor="agent-held-words" className={FIELD_LABEL}>In your own words</Label><Textarea id="agent-held-words" required rows={2} maxLength={2000} value={held.words} onChange={(e) => setHeld({ ...held, words: e.target.value })} /></div>}
      </div>

      <div className="space-y-3 border-t pt-3">
        <Label htmlFor="agent-serves-on" className="miadi-press -mx-1 flex min-h-[34px] cursor-pointer items-center gap-2 rounded-md px-1 leading-5"><Switch id="agent-serves-on" className={SWITCH} checked={serves.on} onCheckedChange={(on) => setServes({ ...serves, on })} /><HandHelping aria-hidden size={15} strokeWidth={1.9} style={ICON} />{manages ? "Say whom it serves" : "Say that it serves you"}</Label>
        {serves.on && (
          <>
            {manages && <div className="space-y-1.5"><Label htmlFor="agent-serves-person" className={FIELD_LABEL}>Whom it serves</Label><PersonSelect id="agent-serves-person" value={serves.person} onChange={(person) => setServes({ ...serves, person })} me={me} people={people} /></div>}
            <div className="space-y-1.5"><Label htmlFor="agent-serves-words" className={FIELD_LABEL}>In your own words</Label><Textarea id="agent-serves-words" required rows={2} maxLength={2000} value={serves.words} onChange={(e) => setServes({ ...serves, words: e.target.value })} /></div>
            {serves.person === me.id ? (
              <>
                <div className="space-y-1.5"><Label htmlFor="agent-serves-sees" className={FIELD_LABEL}><Eye aria-hidden size={15} strokeWidth={1.9} style={ICON} />Which of your circles it sees</Label><SeesSelect id="agent-serves-sees" value={serves.sees} onChange={(sees) => setServes({ ...serves, sees })} /><p className="text-xs text-muted-foreground">Seeing is reading. To speak in a circle it needs a seat of its own there, and each circle can refuse the agents of its members.</p></div>
                <SessionChoices id="agent-serves-sessions" steers={me.steers} value={serves.sessions} onChange={(sessions) => setServes({ ...serves, sessions })} />
              </>
            ) : (
              <p className="text-xs text-muted-foreground">What it sees and reaches through another person is theirs to give.</p>
            )}
          </>
        )}
      </div>

      <ul className="space-y-1.5 border-t pt-3 text-sm" aria-label="What defining it does" aria-live="polite">
        {/* What it inherits of the person's sessions, each choice on a line of its own (critic U1). */}
        {serves.on && serves.person === me.id && serves.sessions.reach === "none" && !serves.sessions.start && <Fact icon={MonitorOff}>It reaches none of your sessions and starts none.</Fact>}
        {serves.on && serves.person === me.id && serves.sessions.reach !== "none" && <Fact icon={ShieldAlert} warn>{serves.sessions.reach === "session_full" ? "It will read and steer every session you reach, as far as you hold it." : "It will read every session you reach, and steer none."}</Fact>}
        {serves.on && serves.person === me.id && serves.sessions.start && <Fact icon={AppWindow} warn>It will start sessions where you may: on a team you hold, and in your own account.</Fact>}
        {held.on ? (
          <Fact icon={ShieldCheck}>You will answer for it, and generate its token from its row.</Fact>
        ) : manages ? (
          <Fact icon={ShieldCheck}>Nobody answers for it yet. You say who does from its row.</Fact>
        ) : (
          <Fact icon={TriangleAlert} warn>Nobody will answer for it, and you cannot say it afterwards. An admin will have to, before it gets a token.</Fact>
        )}
        <Fact icon={Bot}>It holds the role Participant. No token is made here.</Fact>
      </ul>
      {error && <p className={`text-sm ${WARN}`} role="alert">{error}</p>}
      <Button type="submit" disabled={busy} className="miadi-press">{busy ? <LoaderCircle aria-hidden strokeWidth={1.9} className="motion-safe:animate-spin" style={ICON} /> : <Bot aria-hidden strokeWidth={1.9} style={ICON} />}{busy ? "Writing to the wheel" : "Define the agent"}</Button>
    </form>
  );
}

/** What whoever manages people may say, about any person. */
const KIND_OPTIONS: { value: Kind; label: string }[] = [
  { value: "comes_from", label: "It comes from this person" },
  { value: "responsibility_held_by", label: "This person answers for it" },
  { value: "serves", label: "It serves this person" },
];
/** What anyone else says: the relations that name them. Who answers for an agent is not among them. */
const OWN_KIND_OPTIONS: { value: Kind; label: string }[] = [
  { value: "comes_from", label: "It comes from you" },
  { value: "serves", label: "It serves you" },
];

/**
 * Say a relation of an agent that exists, again or for the first time. It
 * starts from what the wheel holds: the circles the agent sees through the
 * person today. What the statement will replace, and what it changes in what
 * the agent sees, is listed before "Say it".
 *
 * A person states the relations that name them. Whoever manages people may
 * name another person, and says who answers for an agent. A relation another
 * person said is not replaced: the form says who said it, and does not offer
 * "Say it".
 */
function SayRelationForm({ agent, me, manages, onSaid }: { agent: PersonAgent; me: Self; manages: boolean; onSaid: Changed }) {
  const people = usePeople(manages);
  const kinds = manages ? KIND_OPTIONS : OWN_KIND_OPTIONS;
  const seesNow: SeesCircles = agent.served_by?.sees_circles ?? "none";
  const [kind, setKind] = useState<Kind>("serves");
  const [person, setPerson] = useState(me.id);
  const [words, setWords] = useState("");
  const [sees, setSees] = useState<SeesCircles>(seesNow);
  // What was said beyond what this person holds opens nothing and cannot be said again: the form starts from what opens something today.
  const sessionsSaid = agent.served_by?.sessions;
  const sessionsNow: SessionChoice = heldNow(sessionsSaid);
  const [sessions, setSessions] = useState<SessionChoice>(sessionsNow);
  const leftOut = [...(sessionsSaid?.only_reads ? ["full reach"] : []), ...(sessionsSaid?.starts_none ? ["starting sessions"] : [])].join(" and ");
  const sessionsChange = sessions.start !== sessionsNow.start || sessions.reach !== sessionsNow.reach;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const p = `say-${agent.id}`;
  const mine = person === me.id;
  /** The relation of this person that the statement would replace, when the wheel holds one. */
  const held: Said | undefined = !mine ? undefined : kind === "comes_from" ? agent.gave_rise_to : kind === "responsibility_held_by" ? agent.answers_for : agent.served_by;
  const givesSight = kind === "serves" && mine;
  /** Said by someone else: without manage_people this person's statement would replace theirs, and the door refuses it. */
  const saidByAnother = !manages && held !== undefined && held.said_by !== me.id ? held.said_by_name ?? "someone else" : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const relation = { person_id: person, words, ...(givesSight ? { grants: grantsFor(sees, sessions) } : {}) };
    const r = await api(`/api/identity/agents/${encodeURIComponent(agent.id)}/relations`, { method: "POST", json: { [kind]: [relation] } });
    setBusy(false);
    if (!r.ok) return setError(refusal(r.data as { error?: string; issues?: string[] }));
    toast.success("Said, and kept on the wheel");
    setWords("");
    await onSaid();
  }

  const relationField = (
    <div className="w-full space-y-1.5 sm:w-auto"><Label htmlFor={`${p}-kind`} className={FIELD_LABEL}>The relation</Label>
      <Select value={kind} onValueChange={(v) => setKind(v as Kind)}><SelectTrigger id={`${p}-kind`} className="w-full sm:w-64"><SelectValue /></SelectTrigger><SelectContent>{kinds.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent></Select>
    </div>
  );

  // Another person said this relation: nothing here can be said, so the form shows who said it and offers no words field and no "Say it".
  if (saidByAnother) {
    return (
      <div className="space-y-3">
        {relationField}
        <ul className="space-y-1.5 border-t pt-3 text-sm"><Fact icon={TriangleAlert} warn>{saidByAnother} said this relation on {day(held!.since)}. Yours would replace theirs, so it is not yours to say again: an admin does.</Fact></ul>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {/* Whoever manages people names the person first: the relation then reads as a sentence about them. */}
        {manages && <div className="w-full space-y-1.5 sm:w-auto"><Label htmlFor={`${p}-person`} className={FIELD_LABEL}>The person</Label><PersonSelect id={`${p}-person`} value={person} onChange={setPerson} me={me} people={people} /></div>}
        {relationField}
      </div>
      <div className="space-y-1.5"><Label htmlFor={`${p}-words`} className={FIELD_LABEL}>In your own words</Label><Textarea id={`${p}-words`} required rows={2} maxLength={2000} value={words} onChange={(e) => setWords(e.target.value)} /></div>
      {givesSight && (
        <>
          <div className="space-y-1.5"><Label htmlFor={`${p}-sees`} className={FIELD_LABEL}><Eye aria-hidden size={15} strokeWidth={1.9} style={ICON} />Which of your circles it sees</Label><SeesSelect id={`${p}-sees`} value={sees} onChange={setSees} /></div>
          <SessionChoices id={`${p}-sessions`} steers={me.steers} value={sessions} onChange={setSessions} />
        </>
      )}
      <ul className="space-y-1.5 border-t pt-3 text-sm" aria-label="What saying it does" aria-live="polite">
        {givesSight && sees !== seesNow && <Fact icon={TriangleAlert} warn>Today {agent.name} {seesLabel(seesNow, "your")}. After this it {seesLabel(sees, "your")}.</Fact>}
        {givesSight && sees === seesNow && <Fact icon={Eye}>What it sees stays as it is: {agent.name} {seesLabel(seesNow, "your")}.</Fact>}
        {/* A change says today's choice, then each new choice on its line: red only where it gives more (critic U4, U10). */}
        {givesSight && sessionsChange && <Fact icon={sessionsIcon(sessionsNow)}>Today {agent.name} {sessionsLabel(sessionsNow, "your")}.</Fact>}
        {givesSight && REACH_RANK[sessions.reach] > REACH_RANK[sessionsNow.reach] && <Fact icon={ShieldAlert} warn>{sessions.reach === "session_full" ? "After this it reads and steers every session you reach, as far as you hold it." : "After this it reads every session you reach, and steers none."}</Fact>}
        {givesSight && REACH_RANK[sessions.reach] < REACH_RANK[sessionsNow.reach] && <Fact icon={REACH_ICON[sessions.reach]}>{sessions.reach === "none" ? `After this it reaches none of your sessions${sessions.start ? ", and still starts sessions where you may" : ""}.` : "After this it reads the sessions you reach, and steers none."}</Fact>}
        {givesSight && sessions.start && !sessionsNow.start && <Fact icon={AppWindow} warn>After this it starts sessions where you may: on a team you hold, and in your own account.</Fact>}
        {givesSight && !sessions.start && sessionsNow.start && <Fact icon={CircleSlash}>After this it starts none.</Fact>}
        {givesSight && leftOut && <Fact icon={CircleSlash} warn>You also gave it {leftOut}. That opens nothing today, and saying this again takes it back.</Fact>}
        {givesSight && !sessionsChange && <Fact icon={sessionsIcon(sessionsNow)}>Its sessions stay as they are: {agent.name} {sessionsLabel(sessionsNow, "your")}.</Fact>}
        {kind === "serves" && !mine && <Fact icon={Eye}>What it sees and reaches through another person is theirs to give. This says the service and gives nothing.</Fact>}
        {held && <Fact icon={Replace}>It replaces what {held.said_by === me.id ? "you" : held.said_by_name ?? "someone"} said on {day(held.since)}{held.words ? <>: “{held.words}”</> : "."}</Fact>}
        {kind === "responsibility_held_by" && <Fact icon={KeyRound}>Whoever answers for an agent generates its tokens.</Fact>}
        <Fact icon={UserRound}>The wheel keeps it under your name.</Fact>
      </ul>
      {error && <p className={`text-sm ${WARN}`} role="alert">{error}</p>}
      <Button type="submit" size="sm" disabled={busy} className="miadi-press">{busy ? <LoaderCircle aria-hidden strokeWidth={1.9} className="motion-safe:animate-spin" style={ICON} /> : <Send aria-hidden strokeWidth={1.9} style={ICON} />}Say it</Button>
    </form>
  );
}

/** The tokens of an agent the person answers for: generate one (shown once), list them, revoke one after its plan was read. */
function AgentTokens({ agent, onChanged }: { agent: PersonAgent; onChanged: Changed }) {
  const [tokens, setTokens] = useState<Token[] | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const path = `/api/identity/agents/${encodeURIComponent(agent.id)}/tokens`;
  const load = useCallback(async () => {
    const r = await api<{ tokens: Token[] }>(path);
    setTokens(r.ok ? r.data.tokens : []);
    if (!r.ok) toast.error(r.data.error ?? "Could not read its tokens");
  }, [path]);
  useEffect(() => { void load(); }, [load]);

  async function revoke(id: string) {
    const r = await api(`${path}?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    setRevoking(null);
    if (!r.ok) return toast.error(r.data.error ?? "Could not revoke");
    toast.success("Token revoked");
    await load();
    await onChanged();
  }

  return (
    <div className="space-y-3">
      {agent.can.generate ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" variant="outline" onClick={() => setIssuing(true)} className="miadi-press"><KeyRound aria-hidden strokeWidth={1.9} style={ICON} />Generate a token</Button>
          <span className="min-w-[12rem] flex-1 text-xs text-muted-foreground">A token signs {agent.name} in under its own name. You answer for what it does with it.</span>
        </div>
      ) : (
        <p className="flex items-start gap-2 text-sm text-muted-foreground" role="status">
          {agent.status === "deactivated" ? <Ban aria-hidden size={15} strokeWidth={1.9} className="mt-0.5" style={ICON} /> : <CircleSlash aria-hidden size={15} strokeWidth={1.9} className="mt-0.5" style={ICON} />}
          <span>
            {agent.status === "deactivated"
              ? `${agent.name} is deactivated: its tokens open nothing.`
              : `An admin generates the token of ${agent.name}: ${agent.token_by_admin?.reason === "role" ? `it holds the role ${agent.token_by_admin.role_label}` : agent.token_by_admin?.reason === "grant" ? "it holds permissions of its own" : "it is not yours to generate"}. You list and revoke its tokens here.`}
          </span>
        </p>
      )}
      <TokenDialog open={issuing} onOpenChange={setIssuing} title={`New token for ${agent.name}`} description="Name it after where the agent runs, so you know what to revoke. It is shown once: give it to the agent." endpoint={path} onIssued={() => { void load(); void onChanged(); }} />
      {tokens === null ? <p className="text-sm text-muted-foreground" aria-busy="true">Reading its tokens</p> : tokens.length === 0 ? <p className="text-sm text-muted-foreground">It has no token yet.</p> : (
        <ul className="divide-y text-sm">
          {tokens.map((t) => {
            const revoked = Boolean(t.revoked_at);
            const State = revoked ? Ban : CircleDot;
            return (
              <li key={t.id} className="py-2">
                <div className="flex items-start gap-2">
                  <State aria-hidden size={16} strokeWidth={1.9} className={`mt-0.5 ${revoked ? "text-muted-foreground" : ""}`} style={ICON} />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className={`block [overflow-wrap:anywhere] ${revoked ? "text-muted-foreground line-through" : "font-medium"}`}>{t.label}</span>
                    {/* One fact a line on a narrow screen, one line of facts on a wide one. A fact never breaks inside: a date keeps its time. */}
                    <span className="flex flex-col font-mono text-xs text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-2">
                      <span className="whitespace-nowrap">{revoked ? `revoked ${moment(t.revoked_at!)}` : t.last_used_at ? `last used ${moment(t.last_used_at)}` : "never used"}</span>
                      <span aria-hidden className="hidden sm:inline">·</span>
                      <span className="whitespace-nowrap">issued {moment(t.created_at)}</span>
                      <span aria-hidden className="hidden sm:inline">·</span>
                      {/* The last segment of the id tells two tokens of one name apart; ids begin alike. */}
                      <span className="whitespace-nowrap" title={t.id}>{lastSegment(t.id)}</span>
                    </span>
                  </div>
                  {!revoked && <Button variant="ghost" size="icon" className="miadi-press h-[34px] w-[34px]" aria-expanded={revoking === t.id} aria-label={revoking === t.id ? `Keep the token ${t.label}` : `Revoke the token ${t.label}`} title={revoking === t.id ? "Keep it" : "Revoke it"} onClick={() => setRevoking(revoking === t.id ? null : t.id)}>{revoking === t.id ? <X aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <DoorClosed aria-hidden size={16} strokeWidth={1.9} style={ICON} />}</Button>}
                </div>
                {revoking === t.id && (
                  <div className="mt-2 flex flex-wrap items-end gap-3 rounded-md border border-red-700 p-2.5 dark:border-red-400">
                    <ul className="min-w-[12rem] flex-1 space-y-1.5">
                      <Fact icon={DoorClosed}>Revoked, this token opens nothing.</Fact>
                      <Fact icon={LogOut}>Whatever runs with it is signed out.</Fact>
                    </ul>
                    <Button size="sm" className={TAKES_AWAY} onClick={() => revoke(t.id)}><DoorClosed aria-hidden strokeWidth={1.9} style={ICON} />Revoke</Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** One agent of the person: its state and name, each relation the person has to it with the words, and what the person may do with it. */
export function AgentCard({ agent, me, manages, onChanged }: { agent: PersonAgent; me: Self; manages: boolean; onChanged: Changed }) {
  const [open, setOpen] = useState<"all" | "say" | "tokens" | null>(null);
  const [detail, setDetail] = useState<AgentDetail | null>(null);
  const toggle = (part: "all" | "say" | "tokens") => setOpen((now) => (now === part ? null : part));
  const loadDetail = useCallback(async () => {
    const r = await api<AgentDetail>(`/api/identity/agents/${encodeURIComponent(agent.id)}`);
    if (r.ok) setDetail(r.data);
    else toast.error(r.data.error ?? "Could not read its relations");
  }, [agent.id]);
  useEffect(() => { if (open === "all") void loadDetail(); }, [open, loadDetail]);

  const mine: AgentRelations = {
    comes_from: agent.gave_rise_to ? [{ person_id: me.id, person_name: me.name, ...agent.gave_rise_to }] : [],
    responsibility_held_by: agent.answers_for ? [{ person_id: me.id, person_name: me.name, ...agent.answers_for }] : [],
    serves: agent.served_by ? [{ person_id: me.id, person_name: me.name, ...agent.served_by }] : [],
    sees_circles: [],
  };
  const panel = `agent-${agent.id}-panel`;
  const action = "miadi-press h-[34px] w-[34px]";
  const live = agent.live_tokens ?? 0;

  return (
    <li id={agentAnchor(agent.id)} className={`scroll-mt-16 rounded-[10px] border ${open ? "border-foreground/40" : ""}`}>
      <div className="flex min-h-10 items-center gap-2 rounded-t-[10px] bg-muted/40 py-[3px] pl-2.5 pr-[3px]">
        <SeatState status={agent.status} />
        <div className="min-w-0 flex-1">
          <Link href={`/people/${encodeURIComponent(agent.id)}`} className="flex min-h-[34px] items-center font-medium underline underline-offset-4" title={`${agent.name}: its page`}><span className="truncate">{agent.name}</span></Link>
          {agent.kind && <p className="miadi-facts break-words font-mono text-xs text-muted-foreground">{agentKindLabel(agent.kind)}</p>}
        </div>
        <Button variant="ghost" size="icon" className={action} aria-expanded={open === "all"} aria-controls={panel} aria-label={open === "all" ? `Close all the relations of ${agent.name}` : `All the relations of ${agent.name}`} title={open === "all" ? "Close all its relations" : "All its relations"} onClick={() => toggle("all")}><ChevronDown aria-hidden size={16} strokeWidth={1.9} className={open === "all" ? "rotate-180" : ""} style={ICON} /></Button>
        {agent.can.relate && <Button variant="ghost" size="icon" className={action} aria-expanded={open === "say"} aria-controls={panel} aria-label={open === "say" ? `Close the form that says a relation of ${agent.name}` : `Say a relation of ${agent.name}`} title={open === "say" ? "Close the form" : "Say a relation"} onClick={() => toggle("say")}><PenLine aria-hidden size={16} strokeWidth={1.9} style={ICON} /></Button>}
        {agent.can.tokens && (
          <Button variant="ghost" className="miadi-press h-[34px] gap-1 px-2" aria-expanded={open === "tokens"} aria-controls={panel} aria-label={open === "tokens" ? `Close the tokens of ${agent.name}` : `Tokens of ${agent.name}: ${live} that open something`} title={open === "tokens" ? "Close its tokens" : `Its tokens: ${live} that open something`} onClick={() => toggle("tokens")}>
            <KeyRound aria-hidden size={16} strokeWidth={1.9} style={ICON} /><span className="font-mono text-xs">{live}</span>
          </Button>
        )}
      </div>
      {/* Closed: the relations this person has to the agent. With "all" open: every relation the wheel holds for it, said by anyone, once. */}
      <div id={open === "all" ? panel : undefined} className="px-3 pb-1">
        {open === "all" && detail ? (
          <>
            <p className="miadi-facts pt-2 font-mono text-xs text-muted-foreground"><span>{detail.agent.role_label ?? detail.agent.role}</span><span title={detail.agent.id}>{lastSegment(detail.agent.id)}</span></p>
            <AgentRelationLines relations={detail.relations} voice="person" youId={me.id} />
          </>
        ) : (
          <AgentRelationLines relations={mine} voice="person" youId={me.id} />
        )}
      </div>
      {(open === "say" || open === "tokens") && (
        <div id={panel} className="border-t px-3 py-3">
          {open === "say" && <SayRelationForm agent={agent} me={me} manages={manages} onSaid={async () => { await onChanged(); await loadDetail(); }} />}
          {open === "tokens" && <AgentTokens agent={agent} onChanged={onChanged} />}
        </div>
      )}
    </li>
  );
}
