"use client";

/**
 * The agent subscriptions of the accounts a person reaches (jgwill/Miadi#850, lib/subscriptions.ts): each
 * once, with the accounts that share its limit, how much of each window is used and when it resets.
 */

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { CircleDashed, CircleDot, CircleSlash, Copy, Gauge, LoaderCircle, LogIn, RefreshCw, Server, Terminal, TriangleAlert, Unplug, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { api } from "@/lib/community/client";
import type { AccountNote, Subscription, SubscriptionsAnswer, UsageWindow } from "@/lib/subscriptions";
import { WARN } from "./agents";

const ICON = { flex: "0 0 auto" } as const;
/** A limit that is all used, in the signature's gold as each theme's ground lets it be read. */
const SPENT = "text-amber-700 dark:text-amber-400";
const clock = (at: Date) => at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** "19:20" today, "26 Dec, 20:00" on another day: short enough to stay on its window's line at 400 px. */
function when(iso: string): string {
  const at = new Date(iso);
  return at.toDateString() === new Date().toDateString() ? clock(at) : `${at.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}, ${clock(at)}`;
}

/** The window's length in words: "5h" is "5 hours", "720h" is "30 days". */
function lengthOf(name: string): string {
  const hours = /^(\d+)h$/.exec(name)?.[1];
  if (!hours) return name.replace(/^week/, "Week");
  return Number(hours) >= 48 ? `${Math.round(Number(hours) / 24)} days` : `${hours} hours`;
}

/** "max_5x" is "Max 5x". */
const planName = (plan: string) => plan.charAt(0).toUpperCase() + plan.slice(1).replace(/_/g, " ");

/** The window has reset since it was read: what it held then says nothing of now. */
const resetSince = (window: UsageWindow) => Boolean(window.resets_at) && Date.parse(window.resets_at!) <= Date.now();
const isSpent = (window: UsageWindow) => window.used_percent >= 100 && !resetSince(window);

/** A state glyph: the word is read out and shown on hover. */
function Glyph({ icon: Icon, says, className = "", size = 16 }: { icon: LucideIcon; says: string; className?: string; size?: number }) {
  return <Icon size={size} strokeWidth={1.9} role="img" aria-label={says} className={className} style={ICON}><title>{says}</title></Icon>;
}

function WindowLine({ window, of }: { window: UsageWindow; of: string }) {
  const spent = isSpent(window);
  const label = lengthOf(window.name);
  const used = Math.min(100, Math.round(window.used_percent));
  if (resetSince(window)) {
    return (
      <li className="flex flex-wrap items-center gap-x-3 gap-y-1" data-usage-window={window.name} data-usage="unknown">
        <span className="sm:w-16">{label}</span>
        <span className="inline-flex items-start gap-1.5 text-muted-foreground"><CircleDashed aria-hidden size={15} strokeWidth={1.9} className="mt-0.5" style={ICON} />Reset at {when(window.resets_at!)}, use not read since</span>
      </li>
    );
  }
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5" data-usage-window={window.name}>
      <span className="sm:w-16">{label}</span>
      {/* The bar takes its own line on a phone, and stands between the length and the figure on a wide page. */}
      <Progress value={used} aria-label={`${of}, ${label}`} aria-valuenow={used} aria-valuetext={`${used}% used`} className={`order-last h-2 w-auto basis-full border border-muted-foreground bg-transparent sm:order-none sm:flex-1 sm:basis-0 ${spent ? "[&>div]:bg-amber-700 dark:[&>div]:bg-amber-400" : ""}`} />
      <span className={`inline-flex items-center gap-1.5 whitespace-nowrap font-medium sm:w-20 ${spent ? SPENT : ""}`}>{spent && <Gauge aria-hidden size={15} strokeWidth={1.9} style={ICON} />}{spent ? "All used" : `${used}% used`}</span>
      <span className="ml-auto whitespace-nowrap font-mono text-xs text-muted-foreground sm:ml-0 sm:w-48">{window.resets_at ? `resets ${when(window.resets_at)}` : "starts at the next request"}</span>
    </li>
  );
}

/** Asks each account's programs now. In the header, and in each row that has something to read again. */
function ReadAgain({ busy, onPress, className = "" }: { busy: boolean; onPress: () => void; className?: string }) {
  return <Button type="button" variant="ghost" size="icon" disabled={busy} className={`miadi-press h-[34px] w-[34px] shrink-0 ${className}`} aria-label="Read the subscriptions again" title="Read again: asks each account now" onClick={onPress}><RefreshCw aria-hidden size={16} strokeWidth={1.9} className={busy ? "motion-safe:animate-spin" : ""} style={ICON} /></Button>;
}

/** One bordered row of the card: a state, what it is, and its lines. */
function Row({ glyph, title, right, children, ...data }: { glyph: ReactNode; title: ReactNode; right?: ReactNode; children?: ReactNode; "data-subscription"?: string; "data-account-note"?: string }) {
  return (
    <li className="space-y-2.5 rounded-[10px] border bg-muted/40 px-3 py-2.5 text-sm" {...data}>
      <div className="flex items-start gap-2"><span className="mt-0.5 flex" style={ICON}>{glyph}</span><div className="min-w-0 flex-1 space-y-1">{title}</div>{right}</div>
      {children}
    </li>
  );
}

function Account({ address, owner, own }: { address: string; owner?: string; own: boolean }) {
  return (
    <span className="inline-flex items-start gap-1.5 text-xs leading-5">
      <Server aria-hidden size={15} strokeWidth={1.9} className="mt-0.5 shrink-0 text-muted-foreground" style={ICON} />
      {/* Text flow: the line breaks at the space before the holder, only when the holder does not fit. */}
      <span className="min-w-0">
        <span className="font-mono [overflow-wrap:anywhere]">{address}</span>
        {!own && owner && <> <span className="whitespace-nowrap text-muted-foreground">held by {owner}</span></>}
      </span>
    </span>
  );
}

function SubscriptionRow({ item, again }: { item: Subscription; again: ReactNode }) {
  const spent = item.windows.some(isSpent);
  const plans = [...new Set(item.accounts.flatMap((a) => a.plan ?? []))];
  return (
    <Row
      data-subscription={item.program}
      glyph={item.stale ? <Glyph icon={TriangleAlert} says="The last look got no answer" className={WARN} /> : spent ? <Glyph icon={Gauge} says="Limit reached" className={SPENT} /> : <Glyph icon={CircleDot} says="Signed in" />}
      title={
        <>
          {/* The time stands in the title's line, so the accounts below have the row's whole width. */}
          <p className="flex flex-wrap items-baseline gap-x-2"><span className="font-medium">{item.title}</span>{plans.length === 1 && <span className="text-muted-foreground">{planName(plans[0]!)}</span>}{item.observed_at && <span className={`ml-auto whitespace-nowrap font-mono text-xs leading-5 ${item.stale ? WARN : "text-muted-foreground"}`}>read {when(item.observed_at)}</span>}</p>
          <ul className="flex flex-wrap gap-x-4 gap-y-0.5" aria-label={item.accounts.length > 1 ? "The accounts that share this limit" : "The account signed in with it"}>
            {item.accounts.map((a) => <li key={a.address}><Account {...a} /></li>)}
          </ul>
        </>
      }
    >
      {item.windows.length > 0
        ? <ul className="space-y-2.5 sm:space-y-1.5" aria-label={`Use of ${item.title}`}>{item.windows.map((w) => <WindowLine key={w.name} window={w} of={item.title} />)}</ul>
        : <p className="flex items-center gap-2 text-muted-foreground"><TriangleAlert aria-hidden size={15} strokeWidth={1.9} style={ICON} />How much is used was not told.</p>}
      {item.stale && <div className="flex items-center gap-2"><p className={`min-w-0 flex-1 ${WARN}`}>The last look got no answer, so this is what was read before. It is asked again every quarter hour.</p>{again}</div>}
      {item.accounts.length > 1 && <p className="text-xs text-muted-foreground">These accounts share one limit.{plans.length > 1 && ` Their logins name different plans, each as it was when that account signed in: ${item.accounts.filter((a) => a.plan).map((a) => `${planName(a.plan!)} on ${a.address}`).join(", ")}.`}</p>}
    </Row>
  );
}

function Command({ command }: { command: string }) {
  async function copy() {
    try { await navigator.clipboard.writeText(command); toast.success("Command copied"); } catch { toast.error("It could not be copied"); }
  }
  return (
    <div className="flex items-center gap-2 rounded-md border bg-background pl-2.5">
      <Terminal aria-hidden size={15} strokeWidth={1.9} className="text-muted-foreground" style={ICON} />
      <code className="min-w-0 flex-1 font-mono text-xs [overflow-wrap:anywhere]">{command}</code>
      <Button type="button" variant="ghost" size="icon" className="miadi-press h-[34px] w-[34px] shrink-0" aria-label={`Copy ${command}`} title="Copy the command" onClick={() => void copy()}><Copy aria-hidden size={16} strokeWidth={1.9} style={ICON} /></Button>
    </div>
  );
}

function NoteRows({ note, again }: { note: AccountNote; again: ReactNode }) {
  const account = <Account address={note.address} owner={note.owner} own={note.own} />;
  if (note.connect) {
    return note.connect.map((c) => (
      <Row key={c.command} data-account-note="connect" glyph={<Glyph icon={LogIn} says="Not signed in" />} title={<><p><span className="font-medium">{c.title}</span> <span className="text-muted-foreground">is not signed in</span></p>{account}</>}>
        <Command command={c.command} />
        <div className="flex items-center gap-2"><p className="min-w-0 flex-1">{note.own ? "Run this in that account, then read it again here." : `${note.owner ?? "Its holder"} runs this in that account. Then it can be read again here.`}</p>{again}</div>
      </Row>
    ));
  }
  if (note.none) return <Row data-account-note="none" glyph={<Glyph icon={Unplug} says="No agent program" className="text-muted-foreground" />} title={<><p className="text-muted-foreground">No Claude Code and no Codex</p>{account}</>} />;
  if (note.older) return <Row data-account-note="older" glyph={<Glyph icon={CircleDashed} says="Not known" className="text-muted-foreground" />} title={<><p className="text-muted-foreground">Not known: its tide is older than this</p>{account}</>}><p className="text-muted-foreground">It is listed here once miadi-tide is updated on {note.address.split("@")[1]}.</p></Row>;
  return <Row data-account-note="unread" glyph={<Glyph icon={TriangleAlert} says="Not read" className={WARN} />} title={<><p className={WARN}>{note.unread_programs ? `${note.unread_programs.join(" and ")} did not answer` : "This account's tide did not answer"}</p>{account}</>}><div className="flex items-center gap-2"><p className="min-w-0 flex-1 text-muted-foreground">It is asked again every quarter hour.</p>{again}</div></Row>;
}

export function SubscriptionsCard() {
  const [data, setData] = useState<SubscriptionsAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const load = useCallback(async (now = false) => {
    setBusy(true);
    const r = await api<SubscriptionsAnswer>(`/api/identity/subscriptions${now ? "?now=1" : ""}`);
    if (r.ok) setData(r.data);
    setError(r.ok ? null : r.data.error ?? `HTTP ${r.status}`);
    setBusy(false);
  }, []);
  // Read when the page opens, then every five minutes while it is looked at.
  useEffect(() => {
    void load();
    const every = setInterval(() => { if (document.visibilityState === "visible") void load(); }, 5 * 60_000);
    return () => clearInterval(every);
  }, [load]);

  const empty = data && data.subscriptions.length === 0 && data.notes.length === 0;
  const again = (className?: string) => <ReadAgain busy={busy} onPress={() => void load(true)} className={className} />;
  return (
    <Card id="subscriptions">
      <CardHeader className="flex-row items-start gap-3 space-y-0">
        <div className="min-w-0 flex-1 space-y-1.5"><CardTitle>Subscriptions</CardTitle><CardDescription>Claude Code and Codex on the accounts you reach: what is used and when it resets.</CardDescription></div>
        {again()}
      </CardHeader>
      <CardContent className="space-y-3">
        {!data && !error && <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><LoaderCircle aria-hidden size={16} strokeWidth={1.9} className="motion-safe:animate-spin" style={ICON} />Asking each account…</p>}
        {error && <p className={`flex items-center gap-2 text-sm ${WARN}`} role="alert"><CircleSlash aria-hidden size={16} strokeWidth={1.9} style={ICON} /><span className="min-w-0 flex-1">{error}</span></p>}
        {empty && (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <CircleDashed size={16} strokeWidth={1.9} aria-hidden="true" className="mt-0.5 shrink-0" />
            No subscriptions are available for the accounts you can reach.
          </p>
        )}
        {data && !empty && (
          <ul className="space-y-2">
            {data.subscriptions.map((s) => <SubscriptionRow key={`${s.program}|${s.accounts[0]!.address}`} item={s} again={again("-mr-1.5")} />)}
            {data.notes.map((n, i) => <NoteRows key={`${n.address}|${i}`} note={n} again={again("-mr-1.5")} />)}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
