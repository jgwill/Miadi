"use client";

/**
 * The person's side of trust between accounts (jgwill/Miadi#1165, step 2b; M6 part 5,
 * rispecs/community/10-trust-between-accounts.spec.md): who reaches the sessions of their accounts
 * on this host, whose sessions they reach, and the form that gives a relation to a person of this
 * host. The person whose sessions are reached gives one, or a person who holds responsibility for
 * them (M6 D1), and a row says so when the speaker is not the owner. The owner ends it here. The
 * holder of a relation leaves it here. Every statement goes through /api/identity/session-reach and is kept
 * on the wheel under the speaker's name.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Ban, ChevronsDownUp, ChevronsUpDown, CircleDashed, CircleDot, CirclePause, CircleSlash, DoorClosed, Handshake, LoaderCircle, PenLine, RefreshCw, Replace, ScanEye, Scale, Send, SquareTerminal, TriangleAlert, UserRound, X, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { OutsideLink } from "@/components/writing-host";
import { api } from "@/lib/community/client";
import { Fact, FIELD_LABEL, TAKES_AWAY, WARN } from "./agents";

const ICON = { flex: "0 0 auto" } as const;
type Kind = "session_witness" | "session_full";
type Named = { id: string; name: string };
type Grant = { kind: Kind; scope: string; since?: string; granted_by?: Named };
/** One relation as the door answers it, with the other person of the pair. */
export type ReachLine = { person: Named; state: string; grants: Grant[]; words?: string; stated_by?: Named; state_set_by?: Named; since: string };
type Offered = { id: string; name: string; accounts: string[] };
export type ReachAnswer = { host: string; me?: { id: string; name: string; accounts: string[] }; reached_by: ReachLine[]; reaches: ReachLine[]; people: Offered[] };

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const ALL = "all";
/** The capability over every session, and the grants on one session each. */
const wide = (line: ReachLine) => line.grants.find((g) => g.scope === ALL);
const narrow = (line: ReachLine) => line.grants.filter((g) => g.scope !== ALL);
const sessionOf = (scope: string) => scope.replace(/^session:/, "");

const KINDS: { value: Kind; label: string; icon: LucideIcon; gives: (name: string) => string }[] = [
  { value: "session_witness", label: "Witness", icon: ScanEye, gives: (name) => `${name} sees your sessions and reads them: the screen, the last reply, and the drafts without their words. ${name} steers nothing.` },
  { value: "session_full", label: "Full trust", icon: Handshake, gives: (name) => `${name} sees your sessions and does in them what you do: type, press Enter, mark, deliver, decide and run drafts.` },
];
const kindOf = (kind: Kind) => KINDS.find((k) => k.value === kind)!;

const STATE: Record<string, { icon: LucideIcon; word: string; dim: boolean }> = {
  active: { icon: CircleDot, word: "active", dim: false },
  paused: { icon: CirclePause, word: "paused", dim: true },
  ended: { icon: Ban, word: "ended", dim: true },
  proposed: { icon: CircleDashed, word: "proposed", dim: true },
};

/** What a relation gives, as one sentence for the person reading their own profile. */
function sentence(line: ReachLine, side: "toward-me" | "from-me", host: string): string {
  const name = line.person.name;
  if (line.state === "ended") return side === "toward-me" ? `Ended. ${name} reaches no session of yours.` : `Ended. You reach no session of ${name}'s.`;
  if (line.state !== "active") return side === "toward-me" ? `It gives ${name} nothing until it is said again.` : `It gives you nothing until ${name} says it again.`;
  const all = wide(line);
  if (!all) return side === "toward-me" ? `${name} reaches the sessions named below, and no other.` : `You reach the sessions named below, and no other.`;
  if (side === "toward-me") return all.kind === "session_full" ? `${name} sees every session of yours on ${host} and does in it what you do.` : `${name} sees every session of yours on ${host} and reads it. ${name} steers nothing.`;
  return all.kind === "session_full" ? `You see every session of ${name}'s on ${host} and do in it what ${name} does.` : `You see every session of ${name}'s on ${host} and read it. You steer nothing.`;
}

/** The words a relation was said in: two lines, and the whole of it on a press when it is longer. */
function Words({ text, who }: { text: string; who: string }) {
  const [whole, setWhole] = useState(false);
  const long = text.length > 150;
  return (
    <div className="flex items-start gap-1">
      <p className={`min-w-0 flex-1 text-muted-foreground [overflow-wrap:anywhere] ${long && !whole ? "line-clamp-2" : ""}`}>“{text}”</p>
      {long && (
        <Button type="button" variant="ghost" size="icon" className="miadi-press -mr-[9px] -mt-1.5 h-[34px] w-[34px] shrink-0" aria-expanded={whole} aria-label={whole ? `Fold the words about ${who} back to two lines` : `Read in full the words about ${who}`} title={whole ? "Fold to two lines" : "Read it in full"} onClick={() => setWhole((w) => !w)}>
          {whole ? <ChevronsDownUp aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <ChevronsUpDown aria-hidden size={16} strokeWidth={1.9} style={ICON} />}
        </Button>
      )}
    </div>
  );
}

/** One relation: its state, the other person, what is held, the words it was said in, and the one act the reader has on it. */
function ReachRow({ line, side, host, meId, busy, onEnd, onSayAgain }: { line: ReachLine; side: "toward-me" | "from-me"; host: string; meId: string; busy: boolean; onEnd: () => Promise<void>; onSayAgain?: () => void }) {
  const [asking, setAsking] = useState(false);
  const state = STATE[line.state] ?? STATE.proposed;
  const all = wide(line);
  const held = all && line.state === "active" ? kindOf(all.kind) : null;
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
        {held ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-xs"><held.icon aria-hidden size={15} strokeWidth={1.9} style={ICON} />{held.label.toLowerCase()}</span>
        ) : (
          <span className="whitespace-nowrap font-mono text-xs text-muted-foreground">{line.state === "active" ? "one session" : state.word}</span>
        )}
        {onSayAgain ? <Button variant="ghost" size="icon" className={action} aria-label={`Say again what ${name} holds on your sessions`} title="Say it again, or change it" onClick={onSayAgain}><PenLine aria-hidden size={16} strokeWidth={1.9} style={ICON} /></Button> : noAction}
        {line.state === "ended" && noAction}
        {line.state !== "ended" && <Button variant="ghost" size="icon" className={action} aria-expanded={asking} aria-controls={panel} aria-label={asking ? `Keep the relation with ${name}` : ends} title={asking ? "Keep it" : side === "toward-me" ? "End it" : "Leave it"} onClick={() => setAsking((a) => !a)}>{asking ? <X aria-hidden size={16} strokeWidth={1.9} style={ICON} /> : <DoorClosed aria-hidden size={16} strokeWidth={1.9} style={ICON} />}</Button>}
      </div>
      <div className="space-y-1 px-3 py-2 text-sm">
        <p className="[overflow-wrap:anywhere]">{sentence(line, side, host)}</p>
        {line.state === "active" && narrow(line).map((g) => (
          <p key={g.scope} className="flex items-start gap-2 [overflow-wrap:anywhere]"><SquareTerminal aria-hidden size={15} strokeWidth={1.9} className="mt-0.5 text-muted-foreground" style={ICON} /><span className="min-w-0 flex-1"><span className="font-mono text-xs">{sessionOf(g.scope)}</span>: {kindOf(g.kind).label.toLowerCase()} on this session</span></p>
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
        <p className="flex flex-col font-mono text-xs text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-2">
          {/* The line above names who said it when that is not the person whose sessions they are: once is enough (critic U38). */}
          {!saidForOwner && <><span className="whitespace-nowrap">said by {line.stated_by ? (line.stated_by.id === meId ? "you" : line.stated_by.name) : "nobody on record"}</span><span aria-hidden className="hidden sm:inline">·</span></>}
          <span className="whitespace-nowrap">since {day(line.since)}</span>
          {line.state !== "active" && line.state_set_by && <><span aria-hidden className="hidden sm:inline">·</span><span className="whitespace-nowrap">{state.word} by {line.state_set_by.id === meId ? "you" : line.state_set_by.name}</span></>}
        </p>
      </div>
      {asking && (
        <div id={panel} className="flex flex-col gap-3 border-t border-red-700 p-2.5 sm:flex-row sm:items-end dark:border-red-400">
          <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
            {side === "toward-me" ? (
              <>
                <Fact icon={DoorClosed}>Ended, {name} sees no session of yours.</Fact>
                <Fact icon={CircleSlash}>The next thing {name} does on one is refused.</Fact>
                <Fact icon={UserRound}>The wheel keeps the record, and that you ended it.</Fact>
              </>
            ) : (
              <>
                <Fact icon={DoorClosed}>Left, you see no session of {name}&apos;s.</Fact>
                <Fact icon={UserRound}>Only {name} gives it again.</Fact>
              </>
            )}
          </ul>
          <Button size="sm" disabled={busy} className={`${TAKES_AWAY} self-end`} onClick={() => void onEnd()}>{busy ? <LoaderCircle aria-hidden strokeWidth={1.9} className="motion-safe:animate-spin" style={ICON} /> : <DoorClosed aria-hidden strokeWidth={1.9} style={ICON} />}{side === "toward-me" ? "End" : "Leave"}</Button>
        </div>
      )}
    </li>
  );
}

/** Give a person of this host a relation toward your sessions, or say again the one they hold. */
function GiveForm({ data, person, onPerson, onSaid }: { data: ReachAnswer; person: string; onPerson: (id: string) => void; onSaid: () => Promise<void> }) {
  const [kind, setKind] = useState<Kind>("session_witness");
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chosen = data.people.find((p) => p.id === person) ?? null;
  const held = chosen ? data.reached_by.find((l) => l.person.id === chosen.id) : undefined;
  const accounts = data.me?.accounts ?? [];
  // The form opens on what the person holds now, so saying it again changes only what is changed.
  useEffect(() => {
    const now = held && held.state === "active" ? wide(held)?.kind : undefined;
    if (now) setKind(now);
  }, [held]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!chosen) return;
    setBusy(true);
    setError(null);
    const r = await api("/api/identity/session-reach", { method: "POST", json: { holder_id: chosen.id, kind, words } });
    setBusy(false);
    if (!r.ok) return setError((r.data as { error?: string }).error ?? "The wheel refused it");
    toast.success("Said, and kept on the wheel");
    setWords("");
    await onSaid();
  }

  if (data.people.length === 0) return <p className="text-sm text-muted-foreground">No other person holds an account on {data.host}: there is nobody to give a relation to here.</p>;
  const option = kindOf(kind);
  return (
    <form onSubmit={submit} className="space-y-3" data-reach-form="">
      <div className="w-full space-y-1.5 sm:w-auto">
        <Label htmlFor="reach-person" className={FIELD_LABEL}>The person</Label>
        <Select value={person} onValueChange={onPerson}>
          <SelectTrigger id="reach-person" className="w-full sm:w-72"><SelectValue placeholder="Choose a person of this host" /></SelectTrigger>
          <SelectContent>{data.people.map((p) => <SelectItem key={p.id} value={p.id}>{p.name} · {p.accounts.join(", ")}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <span id="reach-kind-label" className="text-sm font-medium leading-5">What they hold on your sessions</span>
        <RadioGroup value={kind} onValueChange={(v) => setKind(v as Kind)} aria-labelledby="reach-kind-label" className="grid gap-2 sm:grid-cols-2">
          {KINDS.map((k) => (
            <Label key={k.value} htmlFor={`reach-kind-${k.value}`} className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-[10px] border px-2.5 py-2 font-normal ${kind === k.value ? "border-foreground/60 bg-muted/40" : ""}`}>
              <RadioGroupItem id={`reach-kind-${k.value}`} value={k.value} />
              <k.icon aria-hidden size={16} strokeWidth={1.9} style={ICON} />
              <span className="font-medium">{k.label}</span>
            </Label>
          ))}
        </RadioGroup>
      </div>
      <div className="space-y-1.5"><Label htmlFor="reach-words" className={FIELD_LABEL}>In your own words</Label><Textarea id="reach-words" required rows={2} maxLength={2000} value={words} onChange={(e) => setWords(e.target.value)} /></div>
      {chosen && (
        <ul className="space-y-1.5 border-t pt-3 text-sm" aria-label="What saying it does">
          <Fact icon={option.icon}>{option.gives(chosen.name)}</Fact>
          {kind === "session_full" && <Fact icon={TriangleAlert} warn>Whatever {chosen.name} types there runs in your account.</Fact>}
          <Fact icon={SquareTerminal}>It covers every session of {accounts.length > 0 ? accounts.join(" and ") : `your accounts on ${data.host}`}, the ones you start later too.</Fact>
          {held && <Fact icon={Replace}>It replaces what {held.stated_by?.id === data.me?.id ? "you" : held.stated_by?.name ?? "someone"} said on {day(held.since)}{held.state === "active" && wide(held) ? `, which gives ${kindOf(wide(held)!.kind).label.toLowerCase()}` : ""}. Its words are in the list above.</Fact>}
          <Fact icon={UserRound}>The wheel keeps it under your name.</Fact>
          <Fact icon={DoorClosed}>You end it here, and their next act is refused.</Fact>
        </ul>
      )}
      {error && <p className={`flex items-start gap-2 text-sm ${WARN}`} role="alert"><CircleSlash aria-hidden size={15} strokeWidth={1.9} className="mt-0.5" style={ICON} /><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{error}</span></p>}
      <Button type="submit" size="sm" disabled={busy || !chosen} className="miadi-press">{busy ? <LoaderCircle aria-hidden strokeWidth={1.9} className="motion-safe:animate-spin" style={ICON} /> : <Send aria-hidden strokeWidth={1.9} style={ICON} />}Say it</Button>
    </form>
  );
}

/** The card on /me. Drawn for a person who holds an account on this host or a relation either way. */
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
  if (!data.me) return null;
  const accounts = data.me.accounts;
  if (accounts.length === 0 && data.reached_by.length === 0 && data.reaches.length === 0) return null;

  async function end(line: ReachLine, side: "toward-me" | "from-me") {
    setBusy(`${side}:${line.person.id}`);
    const json = side === "toward-me" ? { holder_id: line.person.id, state: "ended" } : { holder_id: data!.me!.id, target_id: line.person.id, state: "ended" };
    const r = await api("/api/identity/session-reach", { method: "POST", json });
    setBusy(null);
    if (!r.ok) return void toast.error((r.data as { error?: string }).error ?? "The wheel refused it");
    toast.success(side === "toward-me" ? `${line.person.name} reaches no session of yours` : `You left the sessions of ${line.person.name}`);
    await load();
  }
  const offered = new Set(data.people.map((p) => p.id));

  return (
    <Card id="sessions" className="scroll-mt-16">
      <CardHeader>
        <CardTitle>Sessions and trust</CardTitle>
        <CardDescription>Who may see the terminal sessions of your accounts on {data.host}, and whose sessions you may see. The person whose sessions they are gives this, or a person who holds responsibility for them.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <section className="space-y-2" aria-labelledby="reach-toward-me">
          <h3 id="reach-toward-me" className="text-sm font-medium">Who reaches your sessions</h3>
          {accounts.length > 0 ? <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">{accounts.length === 1 ? "your account" : "your accounts"} <span className="font-mono text-foreground">{accounts.join(" · ")}</span></p> : <p className="text-sm text-muted-foreground">No account on {data.host} is recorded as yours, so there is no session of yours to reach here. An admin records an account on a person.</p>}
          {data.reached_by.length === 0 ? (accounts.length > 0 && <p className="text-sm text-muted-foreground">Nobody. You alone see them.</p>) : (
            <ul className="space-y-2">
              {data.reached_by.map((line) => (
                <ReachRow key={line.person.id} line={line} side="toward-me" host={data.host} meId={data.me!.id} busy={busy === `toward-me:${line.person.id}`} onEnd={() => end(line, "toward-me")} onSayAgain={offered.has(line.person.id) ? () => { setPerson(line.person.id); form.current?.scrollIntoView({ block: "nearest" }); form.current?.querySelector<HTMLTextAreaElement>("textarea")?.focus(); } : undefined} />
              ))}
            </ul>
          )}
        </section>
        <section className="space-y-2" aria-labelledby="reach-from-me">
          <h3 id="reach-from-me" className="text-sm font-medium">Whose sessions you reach</h3>
          {data.reaches.length === 0 ? <p className="text-sm text-muted-foreground">Nobody&apos;s. The person whose sessions they are gives it, or a person who holds responsibility for them.</p> : (
            <ul className="space-y-2">
              {data.reaches.map((line) => <ReachRow key={line.person.id} line={line} side="from-me" host={data.host} meId={data.me!.id} busy={busy === `from-me:${line.person.id}`} onEnd={() => end(line, "from-me")} />)}
            </ul>
          )}
          <Button asChild variant="outline" size="sm"><OutsideLink href="/tide" className="miadi-press"><SquareTerminal aria-hidden size={16} strokeWidth={1.9} style={ICON} />The cockpit</OutsideLink></Button>
        </section>
        {accounts.length > 0 && (
          <section className="space-y-2 border-t pt-4" aria-labelledby="reach-give" ref={form}>
            <h3 id="reach-give" className="text-sm font-medium">Give someone a relation toward your sessions</h3>
            <GiveForm data={data} person={person} onPerson={setPerson} onSaid={load} />
          </section>
        )}
      </CardContent>
    </Card>
  );
}
