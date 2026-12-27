"use client";

/**
 * The person's side of trust between accounts (jgwill/Miadi#1165, step 2b; M6 part 5,
 * rispecs/community/10-trust-between-accounts.spec.md): who reaches the sessions of their accounts,
 * whose sessions they reach, and the form that gives a relation to a person or an agent of the
 * wheel, over every account or over the accounts named (jgwill/Miadi#1321). A row names the agents
 * who read through its holder. The person whose sessions are reached gives one, or a person who holds responsibility for
 * them (M6 D1), and a row says so when the speaker is not the owner. The owner ends it here. The
 * holder of a relation leaves it here. Every statement goes through /api/identity/session-reach and is kept
 * on the wheel under the speaker's name.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Ban, Bot, ChevronsDownUp, ChevronsUpDown, CircleDashed, CircleDot, CirclePause, CircleSlash, DoorClosed, Handshake, LoaderCircle, PenLine, RefreshCw, Replace, ScanEye, Scale, Send, Server, SquareTerminal, TriangleAlert, UserRound, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { OutsideLink } from "@/components/writing-host";
import { api } from "@/lib/community/client";
import { Fact, FIELD_LABEL, TAKES_AWAY, WARN } from "./agents";

const ICON = { flex: "0 0 auto" } as const;
type Kind = "session_witness" | "session_full";
type Named = { id: string; name: string };
type Grant = { kind: Kind; scope: string; since?: string; granted_by?: Named };
/** One relation as the door answers it, with the other person of the pair. */
export type ReachLine = { person: Named; state: string; grants: Grant[]; ahead?: string[]; through?: (Named & { kind: Kind })[]; words?: string; stated_by?: Named; state_set_by?: Named; since: string };
/** Someone a holder serves as an agent, what the holder reaches through them, and what they reach account by account. */
type Via = Named & { kind: Kind; on: (account: string) => Kind | undefined };
type Offered = { id: string; name: string; being?: string; here: boolean; accounts: string[] };
export type ReachAnswer = { host: string; me?: { id: string; name: string; accounts: string[] }; reached_by: ReachLine[]; reaches: ReachLine[]; people: Offered[] };

/** "A", "A and B", "A, B and C". */
const listOf = (names: string[]) => (names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const ALL = "all";
/** The capability over every session, the grants on the accounts named, and those on one session each. */
const wide = (line: ReachLine) => line.grants.find((g) => g.scope === ALL);
const onAccounts = (line: ReachLine) => line.grants.filter((g) => g.scope.startsWith("account:"));
const narrow = (line: ReachLine) => line.grants.filter((g) => g.scope.startsWith("session:"));
const accountOf = (scope: string) => scope.replace(/^account:/, "");
/** What gives something now: every grant but those on an account its owner does not hold yet. */
const gives = (line: ReachLine) => line.grants.filter((g) => !line.ahead?.includes(accountOf(g.scope)));
const sessionOf = (scope: string) => scope.replace(/^session:/, "");

/** What an active relation gives on one account now: the account's own grant, else the one over every account. */
const levelOn = (line: ReachLine, account: string) => (gives(line).find((g) => accountOf(g.scope) === account) ?? wide(line))?.kind;
/** Those someone reaches your sessions through, as their agent, whatever their own relation says. */
const viaFor = (data: ReachAnswer, id: string): Via[] => data.reached_by.flatMap((l) => (l.state === "active" && l.person.id !== id ? (l.through ?? []).filter((a) => a.id === id).map((a) => ({
  ...l.person,
  kind: a.kind,
  on: (account: string) => (a.kind === "session_witness" && levelOn(l, account) ? "session_witness" as const : levelOn(l, account)),
})) : []));
/** What an agent does in your sessions through the person it serves, with its level said. */
const asAgentOf = (person: Via) => (person.kind === "session_full" ? `does in your sessions what ${person.name} may do, as ${person.name}'s agent` : `reads the sessions of yours that ${person.name} reads, as ${person.name}'s agent`);

const KINDS: { value: Kind; label: string; icon: LucideIcon; gives: (name: string) => string }[] = [
  { value: "session_witness", label: "Witness", icon: ScanEye, gives: (name) => `${name} sees and reads them: the screen, the last reply, and the drafts without their words. Nothing is typed there by ${name}.` },
  { value: "session_full", label: "Full trust", icon: Handshake, gives: (name) => `${name} does in them what you do: type, press Enter, mark, deliver, decide and run drafts.` },
];
const kindOf = (kind: Kind) => KINDS.find((k) => k.value === kind)!;

const STATE: Record<string, { icon: LucideIcon; word: string; dim: boolean }> = {
  active: { icon: CircleDot, word: "active", dim: false },
  paused: { icon: CirclePause, word: "paused", dim: true },
  ended: { icon: Ban, word: "ended", dim: true },
  proposed: { icon: CircleDashed, word: "proposed", dim: true },
};

/**
 * What a relation gives, as one sentence for the person reading their own profile. It is read over
 * every grant of the relation, one session's too, so it never says "steers nothing" of someone who
 * holds full trust on part of it (critic U2 of 2026-12-21).
 */
function sentence(line: ReachLine, side: "toward-me" | "from-me"): string {
  const name = line.person.name;
  const mine = side === "toward-me";
  if (line.state === "ended") return mine ? `Ended. It gives ${name} nothing.` : "Ended. It gives you nothing.";
  if (line.state !== "active") return mine ? `It gives ${name} nothing until it is said again.` : `It gives you nothing until ${name} says it again.`;
  const all = wide(line);
  const now = gives(line);
  if (now.length === 0) return mine ? `It gives ${name} nothing yet.` : "It gives you nothing yet.";
  const mixed = new Set(now.map((g) => g.kind)).size > 1;
  const full = now[0]!.kind === "session_full";
  if (mine) {
    if (all && !mixed) return full ? `${name} sees every session of yours and does in it what you do.` : `${name} sees every session of yours and reads it. ${name} steers nothing.`;
    if (all) return all.kind === "session_full" ? `${name} does what you do in every session of yours, and only reads those marked witness.` : `${name} reads every session of yours, and does what you do in those marked full trust.`;
    if (mixed) return `${name} does what you do in those marked full trust, and only reads the others.`;
    return full ? `${name} sees these and does in them what you do.` : `${name} sees and reads these, and steers nothing in them.`;
  }
  if (all && !mixed) return full ? `You see every session of ${name}'s and do in it what ${name} does.` : `You see every session of ${name}'s and read it. You steer nothing.`;
  if (all) return all.kind === "session_full" ? `You do what ${name} does in every session of theirs, and only read those marked witness.` : `You read every session of ${name}'s, and do what ${name} does in those marked full trust.`;
  if (mixed) return `You do what ${name} does in those marked full trust, and only read the others.`;
  return full ? `You see these and do in them what ${name} does.` : "You see and read these, and steer nothing in them.";
}

/**
 * What a relation names, one entry each: an account, or one session of an account. Where the relation
 * holds two levels, each entry leads with the glyph and the word of its own. An account its owner does
 * not hold yet says that it gives nothing.
 */
function Named({ line }: { line: ReachLine }) {
  const named = [...onAccounts(line), ...narrow(line)];
  if (named.length === 0) return null;
  const mixed = new Set(gives(line).map((g) => g.kind)).size > 1;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1" aria-label="What it names" data-reach-accounts="">
      {named.map((g) => {
        const session = g.scope.startsWith("session:");
        const ahead = line.ahead?.includes(accountOf(g.scope));
        const Icon = ahead ? CircleDashed : mixed ? kindOf(g.kind).icon : session ? SquareTerminal : Server;
        return (
          <li key={g.scope} className={`inline-flex max-w-full items-start gap-1.5 font-mono text-xs leading-5 ${ahead ? "text-muted-foreground" : ""}`}>
            <Icon aria-hidden size={15} strokeWidth={1.9} className={`mt-0.5 ${mixed && !ahead ? "" : "text-muted-foreground"}`} style={ICON} />
            <span className="min-w-0 [overflow-wrap:anywhere]">{session ? sessionOf(g.scope) : accountOf(g.scope)}{mixed && !ahead && ` ${kindOf(g.kind).label.toLowerCase()}`}{session && ", one session"}{ahead && ", nothing until it is recorded"}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** The words a relation was said in: one line, and the whole of it on a press when it is longer. */
function Words({ text, who }: { text: string; who: string }) {
  const [whole, setWhole] = useState(false);
  const long = text.length > 80;
  return (
    <div className="flex items-start gap-1">
      <p className={`min-w-0 flex-1 text-muted-foreground [overflow-wrap:anywhere] ${long && !whole ? "line-clamp-1" : ""}`}>“{text}”</p>
      {long && (
        <Button type="button" variant="ghost" size="icon" className="miadi-press -mr-[9px] -mt-1.5 h-[34px] w-[34px] shrink-0" aria-expanded={whole} aria-label={whole ? `Fold the words about ${who} back to one line` : `Read in full the words about ${who}`} title={whole ? "Fold to one line" : "Read it in full"} onClick={() => setWhole((w) => !w)}>
          {whole ? <ChevronsDownUp aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <ChevronsUpDown aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
        </Button>
      )}
    </div>
  );
}

/** One relation: its state, the other person, what is held, the words it was said in, and the one act the reader has on it. */
function ReachRow({ line, side, meId, via = [], ownFirst, busy, onEnd, onSayAgain }: { line: ReachLine; side: "toward-me" | "from-me"; meId: string; /** Those this holder reaches the same sessions through, as their agent. What is left when this relation ends. */ via?: Via[]; /** Agents who hold a relation of their own, over every session or some: it answers first there, whatever their person holds. */ ownFirst?: ReadonlyMap<string, "all" | "some">; busy: boolean; onEnd: () => Promise<void>; onSayAgain?: () => void }) {
  const [asking, setAsking] = useState(false);
  // Their own relation over every session answers before what they reach as an agent: the row says the second only without the first.
  const governs = line.state === "active" && Boolean(wide(line));
  const state = STATE[line.state] ?? STATE.proposed;
  // The levels it gives now, over everything it names: two of them are both shown, never folded into a word.
  const levels = line.state === "active" ? KINDS.filter((k) => gives(line).some((g) => g.kind === k.value)) : [];
  const name = line.person.name;
  const ends = side === "toward-me" ? `End what ${name} holds on your sessions` : `Leave what you hold on the sessions of ${name}`;
  const action = "miadi-press h-[34px] w-[34px]";
  // The action column keeps its two places in every row, so what is held lines up down both lists.
  const noAction = <span aria-hidden className="inline-block h-[34px] w-[34px] shrink-0" />;
  const panel = `reach-${side}-${line.person.id}`;
  // Whose sessions the relation reaches, and whether the one who said it is that person.
  const ownerId = side === "toward-me" ? meId : line.person.id;
  const saidForOwner = Boolean(line.stated_by) && line.stated_by!.id !== ownerId;
  return (
    <li className={`rounded-[10px] border ${asking ? "border-red-700 dark:border-red-400" : ""}`} data-reach-row={side} data-reach-state={line.state}>
      <div className="flex min-h-10 items-center gap-2 rounded-t-[10px] bg-muted/40 py-[3px] pl-2.5 pr-[3px]">
        <span title={state.word} className="inline-flex"><state.icon aria-hidden size={16} strokeWidth={1.9} className={state.dim ? "text-muted-foreground" : ""} style={ICON} /><span className="sr-only">{state.word}</span></span>
        <Link href={`/people/${encodeURIComponent(line.person.id)}`} className="flex min-h-[34px] min-w-0 flex-1 items-center font-medium underline underline-offset-4" title={`${name}: their page`}><span className="truncate">{name}</span></Link>
        {levels.length > 0 ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-xs">{levels.map((l) => <l.icon key={l.value} aria-hidden size={15} strokeWidth={1.9} style={ICON} />)}{levels.length > 1 ? "both" : levels[0]!.label.toLowerCase()}{levels.length > 1 && <span className="sr-only">: witness on some, full trust on others</span>}</span>
        ) : (
          <span className="whitespace-nowrap font-mono text-xs text-muted-foreground">{line.state === "active" ? "nothing yet" : state.word}</span>
        )}
        {onSayAgain ? <Button variant="ghost" size="icon" className={action} aria-label={`Say again what ${name} holds on your sessions`} title="Say it again, or change it" onClick={onSayAgain}><PenLine aria-hidden size={16} strokeWidth={1.9} style={ICON} /></Button> : noAction}
        {line.state === "ended" && noAction}
        {line.state !== "ended" && <Button variant="ghost" size="icon" className={action} aria-expanded={asking} aria-controls={panel} aria-label={asking ? `Keep the relation with ${name}` : ends} title={asking ? "Keep it" : side === "toward-me" ? "End it" : "Leave it"} onClick={() => setAsking((a) => !a)}>{asking ? <X aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <DoorClosed aria-hidden size={16} strokeWidth={1.9} style={ICON} />}</Button>}
      </div>
      <div className="space-y-1 px-3 py-2 text-sm">
        <p className="[overflow-wrap:anywhere]">{sentence(line, side)}</p>
        {line.state === "active" && <Named line={line} />}
        {/* An agent reads through the person it serves: the one whose sessions they are is told, by name and with its level. */}
        {line.state === "active" && (line.through ?? []).map((agent) => (
          <p key={agent.id} className="flex items-start gap-2 [overflow-wrap:anywhere]" data-reach-through={agent.kind}>
            <Bot aria-hidden size={15} strokeWidth={1.9} className="mt-0.5 text-muted-foreground" style={ICON} />
            <span className="min-w-0 flex-1">
              <Link href={`/people/${encodeURIComponent(agent.id)}`} className="underline underline-offset-4">{agent.name}</Link>
              {side === "toward-me" ? `, ${name}'s agent, ` : ", your agent, "}
              {ownFirst?.get(agent.id) === "all" ? "holds a relation of its own, listed here, and it answers first." : agent.kind === "session_full" ? <span className="font-medium">{side === "toward-me" ? `does there what ${name} may do` : "does there what you may do"}</span> : "reads them too"}{ownFirst?.get(agent.id) !== "all" && (ownFirst?.has(agent.id) ? ", except where its own relation, listed here, says otherwise." : ".")}
            </span>
          </p>
        ))}
        {/* The holder is also someone's agent: what this row does not cover, they still reach that way (critic U1 of 2026-12-21). */}
        {!governs && via.map((person) => (
          <p key={person.id} className="flex items-start gap-2 [overflow-wrap:anywhere]" data-reach-via="">
            <Bot aria-hidden size={15} strokeWidth={1.9} className="mt-0.5" style={ICON} />
            <span className="min-w-0 flex-1 font-medium">{line.state === "active" ? `Outside of these, ${name} ${asAgentOf(person)}.` : `${name} still ${asAgentOf(person)}.`}</span>
          </p>
        ))}
        {line.words && <Words text={line.words} who={name} />}
        {/* Said by someone other than the person whose sessions they are: the fact to read first in this row (critic U24). */}
        {saidForOwner && (
          <p className="flex items-start gap-2 [overflow-wrap:anywhere]" data-reach-said-for="">
            <Scale aria-hidden size={15} strokeWidth={1.9} className="mt-0.5" style={ICON} />
            <span className="min-w-0 flex-1">
              {side === "toward-me"
                ? `Said by ${line.stated_by!.name}, who holds responsibility for you. You did not say it yourself, and you end it here.`
                : line.stated_by!.id === meId
                  ? `You said it yourself: you hold responsibility for ${name}.`
                  : `Said by ${line.stated_by!.name}, who holds responsibility for ${name}.`}
            </span>
          </p>
        )}
        <p className="miadi-facts flex flex-wrap font-mono text-xs text-muted-foreground">
          {/* The line above names who said it when that is not the person whose sessions they are: once is enough (critic U38). */}
          {!saidForOwner && <span className="whitespace-nowrap">said by {line.stated_by ? (line.stated_by.id === meId ? "you" : line.stated_by.name) : "nobody on record"}</span>}
          <span className="whitespace-nowrap">since {day(line.since)}</span>
        </p>
        {line.state !== "active" && line.state_set_by && <p className="font-mono text-xs text-muted-foreground">{state.word} by {line.state_set_by.id === meId ? "you" : line.state_set_by.name}</p>}
      </div>
      {asking && (
        <div id={panel} className="flex flex-col gap-3 border-t border-red-700 p-2.5 sm:flex-row sm:items-end dark:border-red-400">
          <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
            {side === "toward-me" ? (
              <>
                <Fact icon={DoorClosed}>Ended, this relation gives {name} no session of yours.</Fact>
                {(line.through ?? []).map((a) => <Fact key={a.id} icon={Bot}>{ownFirst?.has(a.id) ? `${a.name} keeps a relation of its own toward your sessions.` : `What ${a.name} reached through ${name} stops with it.`}</Fact>)}
                {via.length > 0 ? via.map((p) => <Fact key={p.id} icon={TriangleAlert} warn>{name} then {asAgentOf(p)}.</Fact>) : <Fact icon={CircleSlash}>The next thing {name} does on one is refused.</Fact>}
                <Fact icon={UserRound}>The wheel keeps the record, and that you ended it.</Fact>
              </>
            ) : (
              <>
                <Fact icon={DoorClosed}>Left, this relation gives you no session of {name}&apos;s.</Fact>
                {(line.through ?? []).length > 0 && <Fact icon={Bot}>What {listOf(line.through!.map((a) => a.name))} reached through you stops with it.</Fact>}
                <Fact icon={UserRound}>{name} can give it again, on their own page.</Fact>
              </>
            )}
          </ul>
          <Button size="sm" disabled={busy} className={`${TAKES_AWAY} self-end`} onClick={() => void onEnd()}>{busy ? <LoaderCircle aria-hidden strokeWidth={1.9} className="motion-safe:animate-spin" style={ICON} /> : <DoorClosed aria-hidden strokeWidth={1.9} style={ICON} />}{side === "toward-me" ? "End" : "Leave"}</Button>
        </div>
      )}
    </li>
  );
}

const COVERS = [
  { value: "all", label: "Every account" },
  { value: "some", label: "Only some accounts" },
] as const;
const CHOICE = (on: boolean, off = false) => `flex min-h-10 items-center gap-2 rounded-[10px] border px-2.5 py-2 font-normal ${off ? "cursor-not-allowed text-muted-foreground" : "cursor-pointer"} ${on ? "border-foreground/60 bg-muted/40" : ""}`;

/** Give a person or an agent of the wheel a relation toward your sessions, or say again the one they hold. */
function GiveForm({ data, person, onPerson, onSaid }: { data: ReachAnswer; person: string; onPerson: (id: string) => void; onSaid: () => Promise<void> }) {
  const [wanted, setKind] = useState<Kind>("session_witness");
  const [covers, setCovers] = useState<"all" | "some">("all");
  const [picked, setPicked] = useState<string[]>([]);
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chosen = data.people.find((p) => p.id === person) ?? null;
  const held = chosen ? data.reached_by.find((l) => l.person.id === chosen.id) : undefined;
  // Full trust types in your terminal: it is given to someone who holds an account on this host.
  const kind: Kind = chosen && !chosen.here ? "session_witness" : wanted;
  // Your accounts on every host, and any the relation already names beside them.
  const accounts = [...new Set([...(data.me?.accounts ?? []), ...(held?.state === "active" ? onAccounts(held).map((g) => accountOf(g.scope)) : [])])];
  const some = covers === "some";
  const chosenAccounts = accounts.filter((a) => picked.includes(a));
  const mine = new Set(data.me?.accounts ?? []);
  const now = held?.state === "active" ? held : undefined;
  // Someone who is also an agent of a holder reaches your sessions that way when this relation does not answer.
  const still = chosen ? viaFor(data, chosen.id) : [];
  // What saying it changes, account by account: a level that rises is never only implied (critic U3). An agent
  // not named on an account holds there what the person it serves gives it, before and after alike (critic U25, U30).
  const own = new Map(now ? [...(wide(now) ? accounts.map((a) => [a, wide(now)!.kind] as const) : []), ...onAccounts(now).map((g) => [accountOf(g.scope), g.kind] as const)] : []);
  type Level = { kind: Kind; as?: string };
  const heldThrough = (a: string): Level | undefined => still.map((p) => ({ kind: p.on(a), as: p.name })).filter((l): l is { kind: Kind; as: string } => Boolean(l.kind)).sort((x) => (x.kind === "session_full" ? -1 : 1))[0];
  const changes = accounts.flatMap((a) => {
    const direct = own.get(a), named = !some || picked.includes(a);
    if (!mine.has(a)) return Boolean(direct) === named && (!named || direct === kind) ? [] : [{ account: a, recorded: false, was: undefined, next: named ? { kind } as Level : undefined }];
    const was: Level | undefined = direct ? { kind: direct } : heldThrough(a), next: Level | undefined = named ? { kind } : heldThrough(a);
    if (!now && !was) return [];
    return was?.kind === next?.kind && !next?.as ? [] : [{ account: a, recorded: true, was, next }];
  });
  const said = (l: Level | undefined) => (l ? kindOf(l.kind).label.toLowerCase() : "nothing");
  const stays = now ? narrow(now) : [];
  const recorded = chosenAccounts.filter((a) => mine.has(a)), later = chosenAccounts.filter((a) => !mine.has(a));

  // The form opens on what the person holds now, so saying it again changes only what is changed.
  useEffect(() => {
    const now = held?.state === "active" ? held : undefined;
    const all = now && wide(now);
    const named = now ? onAccounts(now) : [];
    // Two levels on two accounts: the form gives one, and opens on the narrower.
    setKind(all?.kind ?? (named.length > 0 && named.every((g) => g.kind === "session_full") ? "session_full" : "session_witness"));
    setCovers(!all && named.length > 0 ? "some" : "all");
    setPicked(all ? [] : named.map((g) => accountOf(g.scope)));
  }, [held, person]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!chosen) return;
    setBusy(true);
    setError(null);
    const r = await api("/api/identity/session-reach", { method: "POST", json: { holder_id: chosen.id, kind, ...(some ? { accounts: chosenAccounts } : {}), words } });
    setBusy(false);
    if (!r.ok) return setError((r.data as { error?: string }).error ?? "The wheel refused it");
    toast.success("Said, and kept on the wheel");
    setWords("");
    await onSaid();
  }

  if (data.people.length === 0) return <p className="text-sm text-muted-foreground">Nobody else is active on the wheel: there is nobody to give a relation to.</p>;
  const option = kindOf(kind);
  const here = data.people.filter((p) => p.here);
  const elsewhere = data.people.filter((p) => !p.here);
  return (
    <form onSubmit={submit} className="space-y-3" data-reach-form="">
      <div className="w-full space-y-1.5 sm:w-auto">
        <Label htmlFor="reach-person" className={FIELD_LABEL}>To whom</Label>
        <Select value={person} onValueChange={onPerson}>
          <SelectTrigger id="reach-person" className="w-full sm:w-72"><SelectValue placeholder="Choose a person or an agent" /></SelectTrigger>
          <SelectContent>
            {here.length > 0 && <SelectGroup><SelectLabel>With an account on {data.host}</SelectLabel>{here.map((p) => <SelectItem key={p.id} value={p.id}>{p.name} · {p.accounts.join(", ")}{p.being === "agent" ? " · agent" : ""}</SelectItem>)}</SelectGroup>}
            {elsewhere.length > 0 && <SelectGroup><SelectLabel>No account on {data.host}: witness only</SelectLabel>{elsewhere.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}{p.being === "agent" ? " · agent" : ""}</SelectItem>)}</SelectGroup>}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <span id="reach-kind-label" className="text-sm font-medium leading-5">What they hold on your sessions</span>
        <RadioGroup value={kind} onValueChange={(v) => setKind(v as Kind)} aria-labelledby="reach-kind-label" className="grid gap-2 sm:grid-cols-2">
          {KINDS.map((k) => {
            const off = k.value === "session_full" && Boolean(chosen && !chosen.here);
            return (
              <Label key={k.value} htmlFor={`reach-kind-${k.value}`} className={CHOICE(kind === k.value, off)}>
                <RadioGroupItem id={`reach-kind-${k.value}`} value={k.value} disabled={off} />
                <k.icon aria-hidden size={16} strokeWidth={1.9} style={ICON} />
                <span className="font-medium">{k.label}</span>
                {off && <span className="min-w-0 text-xs">needs an account on {data.host}</span>}
              </Label>
            );
          })}
        </RadioGroup>
      </div>
      {accounts.length > 1 && (
        <div className="space-y-1.5">
          <span id="reach-covers-label" className="text-sm font-medium leading-5">On which accounts</span>
          <RadioGroup value={covers} onValueChange={(v) => setCovers(v as "all" | "some")} aria-labelledby="reach-covers-label" className="grid gap-2 sm:grid-cols-2">
            {COVERS.map((c) => (
              <Label key={c.value} htmlFor={`reach-covers-${c.value}`} className={CHOICE(covers === c.value)}>
                <RadioGroupItem id={`reach-covers-${c.value}`} value={c.value} />
                <span className="font-medium">{c.label}</span>
              </Label>
            ))}
          </RadioGroup>
          {some && (
            <div role="group" aria-labelledby="reach-covers-label" className="flex flex-wrap gap-2 sm:ml-[calc(50%+4px)]">
              {accounts.map((a) => (
                <Label key={a} htmlFor={`reach-account-${a}`} className={CHOICE(picked.includes(a))}>
                  <Checkbox id={`reach-account-${a}`} checked={picked.includes(a)} onCheckedChange={(on) => setPicked((now) => (on === true ? [...now, a] : now.filter((x) => x !== a)))} />
                  <span className="font-mono text-xs [overflow-wrap:anywhere]">{a}</span>
                  {!mine.has(a) && <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><CircleDashed aria-hidden size={14} strokeWidth={1.9} style={ICON} />not yours yet</span>}
                </Label>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="space-y-1.5"><Label htmlFor="reach-words" className={FIELD_LABEL}>In your own words</Label><Textarea id="reach-words" required rows={2} maxLength={2000} value={words} onChange={(e) => setWords(e.target.value)} /></div>
      {chosen && (
        <ul className="space-y-1.5 border-t pt-3 text-sm" aria-label="What saying it does">
          <Fact icon={Server}>{some
            ? chosenAccounts.length === 0 ? "Choose at least one account." : `${recorded.length > 0 ? `It covers every session of ${listOf(recorded)}, the ones you start later too.` : "It gives nothing yet."}${later.length > 0 ? ` ${listOf(later)} ${later.length === 1 ? "gives" : "give"} nothing until recorded as yours.` : ""}`
            : "It covers every session of every account of yours, on any host, the ones you add later too."}</Fact>
          <Fact icon={option.icon}>{option.gives(chosen.name)}</Fact>
          {kind === "session_full" && <Fact icon={TriangleAlert} warn>Whatever {chosen.name} types there runs in your account.</Fact>}
          {chosen.being !== "agent" && (kind === "session_full"
            ? <Fact icon={Bot}>An agent {chosen.name} trusts may type there too, as far as {chosen.name} lets it. It is then named in the list above.</Fact>
            : <Fact icon={Bot}>An agent {chosen.name} trusts may read them too. It is then named in the list above.</Fact>)}
          {changes.map((c) => (
            <Fact key={c.account} icon={Replace} warn={c.next?.kind === "session_full"}>
              <span className="font-mono text-xs">{c.account}</span>
              {!c.recorded
                ? c.next ? `: ${said(c.next)} once it is recorded as yours.` : ", which gives nothing now, is no longer named."
                : c.was?.kind === c.next?.kind ? `: ${said(c.next)} now and after${c.next?.as ? `, as ${c.next.as}'s agent` : ""}.`
                  : `: ${said(c.was)} now${c.was?.as ? `, as ${c.was.as}'s agent` : ""}, ${said(c.next)} after${c.next?.as ? `, as ${c.next.as}'s agent` : ""}.`}
            </Fact>
          ))}
          {stays.map((g) => <Fact key={g.scope} icon={kindOf(g.kind).icon}>{chosen.name} keeps {kindOf(g.kind).label.toLowerCase()} on the session <span className="font-mono text-xs">{sessionOf(g.scope)}</span>. Ending the relation takes it away.</Fact>)}
          {held && <Fact icon={PenLine}>It replaces what {held.stated_by?.id === data.me?.id ? "you" : held.stated_by?.name ?? "someone"} said on {day(held.since)}. Its words are in the list above.</Fact>}
          <Fact icon={UserRound}>The wheel keeps it under your name.</Fact>
          {still.length > 0 ? still.map((p) => <Fact key={p.id} icon={DoorClosed} warn={p.kind === "session_full" && kind !== "session_full"}>You end it here. {chosen.name} then {asAgentOf(p)}.</Fact>) : <Fact icon={DoorClosed}>You end it here, and their next act is refused.</Fact>}
        </ul>
      )}
      {error && <p className={`flex items-start gap-2 text-sm ${WARN}`} role="alert"><CircleSlash aria-hidden size={15} strokeWidth={1.9} className="mt-0.5" style={ICON} /><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{error}</span></p>}
      <Button type="submit" size="sm" disabled={busy || !chosen || (some && chosenAccounts.length === 0)} className="miadi-press">{busy ? <LoaderCircle aria-hidden strokeWidth={1.9} className="motion-safe:animate-spin" style={ICON} /> : <Send aria-hidden strokeWidth={1.9} style={ICON} />}Say it</Button>
    </form>
  );
}

/** The relations of one direction: what gives something now, then the ended ones folded behind their count. */
function ReachList({ lines, side, none, row }: { lines: ReachLine[]; side: "toward-me" | "from-me"; /** Said when nothing is given now, ended records or not. */ none: React.ReactNode; row: (line: ReachLine) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const ended = lines.filter((l) => l.state === "ended");
  const now = lines.filter((l) => l.state !== "ended");
  const id = `reach-ended-${side}`;
  return (
    <>
      {now.length > 0 ? <ul className="space-y-2">{now.map(row)}</ul> : none}
      {ended.length > 0 && (
        <>
          <Button type="button" variant="ghost" size="sm" className="miadi-press h-[34px] gap-2 px-2.5 text-muted-foreground" aria-expanded={open} aria-controls={id} title={open ? "Fold the ended ones" : "Show the ended ones"} aria-label={open ? `Fold the ${ended.length} ended` : `Show the ${ended.length} ended`} onClick={() => setOpen((o) => !o)}>
            <Ban aria-hidden size={16} strokeWidth={1.9} style={ICON} />{ended.length} ended{open ? <ChevronsDownUp aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <ChevronsUpDown aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
          </Button>
          {open && <ul id={id} className="space-y-2">{ended.map(row)}</ul>}
        </>
      )}
    </>
  );
}

/** The card on /me. Drawn for a person who holds an account on any host or a relation either way. */
export function SessionReachCard() {
  const [data, setData] = useState<ReachAnswer | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [person, setPerson] = useState("");
  const form = useRef<HTMLDivElement>(null);
  // The card says why it holds nothing yet: it is being read, or it could not be read (critic U41).
  const [read, setRead] = useState<"reading" | "failed" | "read">("reading");
  const load = useCallback(async () => {
    let answer: ReachAnswer | null = null;
    try {
      const r = await api<ReachAnswer>("/api/identity/session-reach");
      if (r.ok && Array.isArray(r.data.reached_by)) answer = r.data;
    } catch {
      answer = null;
    }
    setData(answer);
    setRead(answer ? "read" : "failed");
  }, []);
  useEffect(() => { void load(); }, [load]);

  if (read !== "read" || !data) {
    return (
      <Card id="sessions" className="scroll-mt-16" data-reach-read={read}>
        <CardHeader><CardTitle>Sessions and trust</CardTitle></CardHeader>
        <CardContent>
          {read === "failed" ? (
            <div className="flex items-center gap-2 text-sm" role="alert">
              <TriangleAlert aria-hidden size={16} strokeWidth={1.9} className={WARN} style={ICON} />
              <span className="min-w-0 flex-1">Who may see your sessions could not be read.</span>
              <Button type="button" variant="ghost" size="icon" className="miadi-press h-[34px] w-[34px] shrink-0" aria-label="Read again who may see your sessions" title="Read it again" onClick={() => { setRead("reading"); void load(); }}><RefreshCw aria-hidden size={16} strokeWidth={1.9} style={ICON} /></Button>
            </div>
          ) : (
            <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><LoaderCircle aria-hidden size={16} strokeWidth={1.9} className="motion-safe:animate-spin" style={ICON} />Reading who may see your sessions…</p>
          )}
        </CardContent>
      </Card>
    );
  }
  const accounts = data.me?.accounts ?? [];
  if (!data.me || (accounts.length === 0 && data.reached_by.length === 0 && data.reaches.length === 0)) {
    return (
      <Card id="sessions" className="scroll-mt-16" data-reach-read={read}>
        <CardHeader><CardTitle>Sessions and trust</CardTitle></CardHeader>
        <CardContent>
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <CircleDashed size={16} strokeWidth={1.9} aria-hidden="true" className="mt-0.5 shrink-0" />
            No session access is recorded for this profile.
          </p>
        </CardContent>
      </Card>
    );
  }

  async function end(line: ReachLine, side: "toward-me" | "from-me") {
    setBusy(`${side}:${line.person.id}`);
    const json = side === "toward-me" ? { holder_id: line.person.id, state: "ended" } : { holder_id: data!.me!.id, target_id: line.person.id, state: "ended" };
    const r = await api("/api/identity/session-reach", { method: "POST", json });
    setBusy(null);
    if (!r.ok) return void toast.error((r.data as { error?: string }).error ?? "The wheel refused it");
    toast.success(side === "toward-me" ? `Ended: it gives ${line.person.name} nothing` : `You left the sessions of ${line.person.name}`);
    await load();
  }
  const offered = new Set(data.people.map((p) => p.id));
  const viaOf = (id: string) => viaFor(data, id);
  const ownFirst = new Map(data.reached_by.filter((l) => l.state === "active" && gives(l).length > 0).map((l) => [l.person.id, wide(l) ? "all" as const : "some" as const]));

  return (
    <Card id="sessions" className="scroll-mt-16">
      <CardHeader>
        <CardTitle>Sessions and trust</CardTitle>
        <CardDescription>Who may see the terminal sessions of your accounts, and whose sessions you may see. The person whose sessions they are gives this, or a person who holds responsibility for them.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <section className="space-y-2" aria-labelledby="reach-toward-me">
          <h3 id="reach-toward-me" className="text-sm font-medium">Who reaches your sessions</h3>
          {accounts.length > 0 ? <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-xs text-muted-foreground"><span className="w-full sm:w-auto">{accounts.length === 1 ? "your account" : "your accounts"}</span>{accounts.map((a) => <span key={a} className="font-mono text-foreground [overflow-wrap:anywhere]">{a}</span>)}</div> : <p className="text-sm text-muted-foreground">No account is recorded as yours, so there is no session of yours to reach. An admin records an account on a person.</p>}
          <ReachList lines={data.reached_by} side="toward-me" none={accounts.length > 0 && <p className="text-sm text-muted-foreground">Nobody. You alone see them.</p>} row={(line) => (
              <ReachRow key={line.person.id} line={line} side="toward-me" via={viaOf(line.person.id)} ownFirst={ownFirst} meId={data.me!.id} busy={busy === `toward-me:${line.person.id}`} onEnd={() => end(line, "toward-me")} onSayAgain={offered.has(line.person.id) ? () => { setPerson(line.person.id); form.current?.scrollIntoView({ block: "start" }); form.current?.querySelector<HTMLElement>("#reach-person")?.focus({ preventScroll: true }); } : undefined} />
            )} />
        </section>
        <section className="space-y-2" aria-labelledby="reach-from-me">
          <h3 id="reach-from-me" className="text-sm font-medium">Whose sessions you reach</h3>
          <ReachList lines={data.reaches} side="from-me" none={<p className="text-sm text-muted-foreground">Nobody&apos;s. The person whose sessions they are gives it, or a person who holds responsibility for them.</p>} row={(line) => <ReachRow key={line.person.id} line={line} side="from-me" meId={data.me!.id} busy={busy === `from-me:${line.person.id}`} onEnd={() => end(line, "from-me")} />} />
          <Button asChild variant="outline" size="sm"><OutsideLink href="/tide" className="miadi-press"><SquareTerminal aria-hidden size={16} strokeWidth={1.9} style={ICON} />The cockpit</OutsideLink></Button>
        </section>
        {accounts.length > 0 && (
          <section className="scroll-mt-16 space-y-2 border-t pt-4" aria-labelledby="reach-give" ref={form}>
            <h3 id="reach-give" className="text-sm font-medium">Give someone a relation toward your sessions</h3>
            <GiveForm data={data} person={person} onPerson={setPerson} onSaid={load} />
          </section>
        )}
      </CardContent>
    </Card>
  );
}
