"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ErrorNote, Loading, PageShell } from "@/components/community/page-shell";
import { TokenDialog } from "@/components/community/token-dialog";
import { OutputLanguageSelect } from "@/components/community/output-language-select";
import { agentAnchor, AgentRelationLines, SeatState, seesLabel, SessionsGlyph, sessionsShort } from "@/components/community/agents";
import { SessionReachCard } from "@/components/community/session-reach";
import { SubscriptionsCard } from "@/components/community/subscriptions";
import { api, can, whoAmI, type Me, type PersonAgent, type Token } from "@/lib/community/client";
import { isPlaceToReturnTo, registerHref, returnPathFrom } from "@/lib/community/return-path";
import { OutsideLink, useOnWritingHost, useRestrictedPlace } from "@/components/writing-host";
import { ArrowLeft, ArrowUpRight, Bot, CircleCheck, Compass, House, LoaderCircle, LogIn, LogOut, PenLine, Share2, ShieldCheck, UserPlus } from "lucide-react";
import { mountedPath } from "@/lib/public-mount";

export default function MePage() {
  const onWritingHost = useOnWritingHost();
  const onExplorerHost = useRestrictedPlace() === "explorer";
  const [me, setMe] = useState<Me | null>(null);
  const [status, setStatus] = useState<"loading" | "anonymous" | "signed-in" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [tokenInput, setTokenInput] = useState("");
  const [tokens, setTokens] = useState<Token[]>([]);
  const [issuing, setIssuing] = useState(false);
  const [profile, setProfile] = useState({ name: "", email: "", github_handle: "", output_language: "" });
  const [busy, setBusy] = useState(false);
  // Where the person was asked to sign in from: they go back there once they are in (jgwill/Miadi#709).
  const [next, setNext] = useState<string | null>(null);
  // How many reports other people shared with this person or their circles (jgwill/Miadi#1005); null until read.
  const [shared, setShared] = useState<number | null>(null);
  // The agents related to this person, and whether they may define one (Episode 580, phase 2); null until read.
  const [agents, setAgents] = useState<{ agents: PersonAgent[]; can: { define: boolean } } | null>(null);

  // A person's own circle opens on their first arrival here (miadisabelle/mightyeagle#48, Q2): asked once per visit.
  const ownCircleAsked = useRef(false);
  const [openingOwn, setOpeningOwn] = useState(false);

  useEffect(() => { setNext(returnPathFrom(window.location.search)); }, []);

  const load = useCallback(async () => {
    const r = await whoAmI();
    if (r.status === 401) { setStatus("anonymous"); setMe(null); return; }
    if (!r.ok) { setStatus("error"); setError(r.data.error ?? `HTTP ${r.status}`); return; }
    if (!r.data.system) {
      const t = await api<{ tokens: Token[] }>("/api/identity/tokens");
      if (t.ok) setTokens(t.data.tokens);
      void api<{ count: number }>("/api/research/shared").then((s) => setShared(s.ok ? s.data.count : null));
      void api<{ agents: PersonAgent[]; can: { define: boolean } }>("/api/identity/agents").then((a) => setAgents(a.ok ? a.data : null));
    }
    if (!r.data.system && r.data.person.being !== "agent" && !r.data.circles_unavailable && !r.data.circles.some((c) => c.own) && !ownCircleAsked.current) {
      ownCircleAsked.current = true;
      setOpeningOwn(true);
      const opened = await api<{ state: string; circle: { name: string } }>(`/api/identity/people/${encodeURIComponent(r.data.person.id)}/circle`, { method: "POST" });
      if (!opened.ok) toast.error(opened.data.error ?? "Your own circle could not be opened");
      else {
        if (opened.data.state === "opened") toast.success(`${opened.data.circle.name} is open`);
        const again = await whoAmI();
        if (again.ok) r.data.circles = again.data.circles;
      }
      setOpeningOwn(false);
    }
    setMe(r.data);
    setProfile({ name: r.data.person.name, email: r.data.person.email ?? "", github_handle: r.data.person.github_handle ?? "", output_language: r.data.person.output_language ?? "" });
    setStatus("signed-in");
  }, []);

  useEffect(() => { void load(); }, [load]);

  // The return path is for signing in. Once the person is signed in the address loses it, so a reload,
  // a restored tab or the browser completing this address from its history never offers it again
  // (2026-11-24: "You came here from /" on a profile opened by its address). Called on History's own
  // method: Next wraps window.history.replaceState and WebKit counts both calls.
  useEffect(() => {
    if (status !== "signed-in") return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("next")) return;
    url.searchParams.delete("next");
    History.prototype.replaceState.call(window.history, window.history.state, "", url.pathname + url.search + url.hash);
  }, [status]);

  async function leave(circleId: string, name: string) {
    if (!me) return;
    const r = await api(`/api/circles/${encodeURIComponent(circleId)}/members?person_id=${encodeURIComponent(me.person.id)}`, { method: "DELETE" });
    if (!r.ok) return toast.error(r.data.error ?? "Could not leave");
    toast.success(`You left ${name}`);
    await load();
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api("/api/identity/login", { method: "POST", json: { token: tokenInput } });
    setBusy(false);
    if (!r.ok) return toast.error(r.data.error ?? "Sign-in refused");
    setTokenInput("");
    toast.success("Signed in");
    window.dispatchEvent(new Event("miadi:identity"));
    // replace, not assign: the sign-in address leaves the history, so Back from the page the person
    // returns to never lands on /me?next=… again.
    if (next) return window.location.replace(mountedPath(next));
    // On the writing host, signing in means going to write (Episode 567, S3).
    if (onWritingHost) return window.location.assign(mountedPath("/"));
    await load();
  }

  async function signOut() {
    await api("/api/identity/login", { method: "DELETE" });
    setTokens([]);
    toast.success("Signed out");
    await load();
    window.location.reload();
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    const r = await api<{ person: Me["person"] }>("/api/identity/me", { method: "PATCH", json: { name: profile.name, email: profile.email || null, github_handle: profile.github_handle.trim() || null, output_language: profile.output_language || null } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not save");
    toast.success("Profile saved");
    await load();
  }

  async function reloadTokens() {
    const t = await api<{ tokens: Token[] }>("/api/identity/tokens");
    if (t.ok) setTokens(t.data.tokens);
  }

  async function revoke(id: string) {
    const r = await api(`/api/identity/tokens?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!r.ok) return toast.error(r.data.error ?? "Could not revoke");
    toast.success("Token revoked");
    setTokens((ts) => ts.map((t) => (t.id === id ? { ...t, revoked_at: new Date().toISOString() } : t)));
  }

  if (status === "loading") return <PageShell title="Me"><div aria-live="polite">{openingOwn ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle size={16} strokeWidth={1.9} aria-hidden="true" className="motion-safe:animate-spin" style={{ flex: "0 0 auto" }} />Opening your own circle…</p> : <Loading />}</div></PageShell>;
  if (status === "error") return <PageShell title="Me"><ErrorNote message={error ?? "unknown"} /></PageShell>;

  if (status === "anonymous") {
    return (
      <PageShell title="Sign in" description={onExplorerHost && onWritingHost ? "This place is only for reading and answering what could become an episode. Sign in with your token." : onWritingHost ? "This place is only for writing. Sign in with your token and you are at your desk." : "A person on the wheel signs in with a token. Newcomers register with an invitation code."}>
        <div className={onWritingHost ? "grid max-w-md gap-6" : "grid gap-6 md:grid-cols-2"}>
          <Card>
            <CardHeader><CardTitle>With your token</CardTitle><CardDescription>Paste the token you were handed or issued yourself.</CardDescription></CardHeader>
            <CardContent>
              <form onSubmit={signIn} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="token">Token</Label>
                  <Input id="token" type="password" autoComplete="current-password" required value={tokenInput} onChange={(e) => setTokenInput(e.target.value)} placeholder="mwt_…" className="font-mono" />
                </div>
                <Button type="submit" disabled={busy} className="miadi-press">{busy ? <LoaderCircle strokeWidth={1.9} aria-hidden="true" className="motion-safe:animate-spin" /> : <LogIn strokeWidth={1.9} aria-hidden="true" />}{busy ? "Signing in…" : "Sign in"}</Button>
              </form>
            </CardContent>
          </Card>
          {!onWritingHost && <Card>
            <CardHeader><CardTitle>New here?</CardTitle><CardDescription>Someone in a circle gives you an invitation code. It makes you a person on the wheel and seats you in their circle.</CardDescription></CardHeader>
            <CardContent><Button asChild variant="outline" className="miadi-press"><Link href={registerHref(next)}><UserPlus strokeWidth={1.9} aria-hidden="true" />Register with a code</Link></Button></CardContent>
          </Card>}
        </div>
      </PageShell>
    );
  }

  const m = me!;
  return (
    <PageShell
      title={m.person.name}
      description={onWritingHost ? <>{m.role_label}{m.system ? ", signed in with the shared token" : ""}.</> : <>{m.role_label}{m.system ? ", signed in with the shared token" : ""}. What you may do: {m.permissions.includes("*") ? "everything" : m.permissions.map((x) => x.replace(/_/g, " ")).join(", ")}.</>}
      actions={<>{onWritingHost && !m.system && <Button asChild><Link href="/" className="miadi-press">{onExplorerHost ? <><Compass aria-hidden size={16} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />The explorations</> : <><PenLine aria-hidden size={16} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />Your desk</>}</Link></Button>}{!m.system && <Button asChild variant="outline"><OutsideLink href="/research#shared" className="miadi-press" aria-label={shared === null ? "What is shared with you" : `Shared with you: ${shared} report${shared === 1 ? "" : "s"}`}><Share2 aria-hidden size={16} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />{shared === null ? "Shared with you" : `Shared with you (${shared})`}</OutsideLink></Button>}{can(m, "manage_people") && <Button asChild variant="outline"><OutsideLink href="/admin" className="miadi-press"><ShieldCheck aria-hidden size={16} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />Admin</OutsideLink></Button>}<Button variant="ghost" onClick={signOut} className="miadi-press"><LogOut aria-hidden size={16} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />Sign out</Button></>}
    >
      {/* A shared token has no desk: on the writing host "Continue there" would come straight back. */}
      {/* Only for a page worth going back to: someone signed in who followed a sign-in door there. */}
      {isPlaceToReturnTo(next) && !(onWritingHost && m.system) && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-md border p-3 text-sm" role="status">
          <CircleCheck aria-hidden size={16} strokeWidth={1.9} className="text-muted-foreground" style={{ flex: "0 0 auto" }} />
          <span className="min-w-[12rem] flex-1">You were already signed in when <code className="font-mono text-xs">{next}</code> sent you here.</span>
          <Button asChild size="sm"><a href={mountedPath(next)} className="miadi-press"><ArrowLeft aria-hidden size={16} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />Go back there</a></Button>
        </div>
      )}
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Profile</CardTitle><CardDescription>Your name is how the circle sees you. Your role is granted by an admin.</CardDescription></CardHeader>
          <CardContent>
            {m.system ? (
              <p className="text-sm text-muted-foreground">A shared token has no profile. Bring yourself in from <OutsideLink href="/admin" className="underline">Admin</OutsideLink>, then sign in as yourself.</p>
            ) : (
              <form onSubmit={saveProfile} className="space-y-3">
                <div className="space-y-1.5"><Label htmlFor="name">Name</Label><Input id="name" required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></div>
                <div className="space-y-1.5"><Label htmlFor="email">Email (optional)</Label><Input id="email" type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} /></div>
                <div className="space-y-1.5"><Label htmlFor="github">GitHub handle (optional)</Label><Input id="github" value={profile.github_handle} onChange={(e) => setProfile({ ...profile, github_handle: e.target.value })} placeholder="your-login" autoComplete="off" spellCheck={false} className="font-mono" /></div>
                <div className="space-y-1.5"><Label htmlFor="output-language">Your circles&apos; memory answers in</Label><OutputLanguageSelect id="output-language" value={profile.output_language} onChange={(v) => setProfile({ ...profile, output_language: v })} /></div>
                <div className="flex flex-wrap items-center gap-3"><Button type="submit" variant="secondary">Save</Button><Badge variant="secondary">{m.role_label}</Badge><Badge variant="outline">{m.person.api_access ? "API access enabled" : "API access off"}</Badge><code className="text-xs text-muted-foreground">{m.person.id}</code></div>
              </form>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Circles</CardTitle><CardDescription>Where you are seated.</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            {m.circles.length === 0 ? (
              <p className="text-sm text-muted-foreground">You are in no circle yet.</p>
            ) : (
              <ul className="divide-y text-sm">
                {/* Leaving a circle is the factory's act: one press, and only its facilitator seats you again (Episode 567, U28). */}
                {[...m.circles].sort((a, b) => Number(Boolean(b.own)) - Number(Boolean(a.own))).map((c) => (
                  <li key={c.circle_id} className="flex items-center justify-between gap-2 py-2">
                    <span className="flex min-w-0 items-center gap-2">
                      {/* The person's own circle: its state is a glyph, the slot kept on every row while one is own, so the names line up. */}
                      {m.circles.some((x) => x.own) && <span className="flex w-4 justify-center" style={{ flex: "0 0 auto" }}>{c.own && <House size={16} strokeWidth={1.9} role="img" aria-label="Your own circle"><title>Your own circle</title></House>}</span>}
                      <OutsideLink href={`/circles/${encodeURIComponent(c.circle_id)}`} className="min-w-0 font-medium underline-offset-4 hover:underline">{c.name}</OutsideLink>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5"><Badge variant={c.role === "facilitator" ? "default" : "secondary"}>{c.role}</Badge><span className="flex w-16 justify-end">{c.role !== "facilitator" && !onWritingHost && <Button size="sm" variant="ghost" onClick={() => leave(c.circle_id, c.name)}>Leave</Button>}</span></span>
                  </li>
                ))}
              </ul>
            )}
            <Button asChild variant="outline" size="sm"><OutsideLink href="/circles">All circles</OutsideLink></Button>
          </CardContent>
        </Card>
      </div>

      {/* An agent reads who it is to its persons, in the words they said. */}
      {m.relations && (
        <Card>
          <CardHeader><CardTitle>Your relations</CardTitle><CardDescription>Whom you come from, who answers for you and whom you serve, as the wheel holds it.</CardDescription></CardHeader>
          <CardContent><AgentRelationLines relations={m.relations} voice="agent" /></CardContent>
        </Card>
      )}

      {/* A person's agents live on their own page; this card names them and leads there. Shown when there is something to see or to do. */}
      {!m.system && !onWritingHost && agents && (agents.agents.length > 0 || agents.can.define) && (
        <Card>
          <CardHeader><CardTitle>Agents</CardTitle><CardDescription>The agents you gave rise to, answer for, or are served by.</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            {agents.agents.length === 0 ? (
              <>
                <p className="text-sm text-muted-foreground">No agent is related to you on the wheel yet.</p>
                <Button asChild variant="outline" size="sm"><Link href="/me/agents#define" className="miadi-press"><Bot aria-hidden size={16} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />Define an agent<ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ flex: "0 0 auto" }} /></Link></Button>
              </>
            ) : (
              <ul className="space-y-2 text-sm">
                {/* Each row leads to the agent's words, relations and tokens on /me/agents. */}
                {agents.agents.map((a) => (
                  <li key={a.id}>
                    <Link href={`/me/agents#${agentAnchor(a.id)}`} className="miadi-press flex min-h-10 flex-wrap items-center gap-x-2 gap-y-0.5 rounded-[10px] border bg-muted/40 px-2.5 py-1" title={`${a.name}: its words, relations and tokens`}>
                      <SeatState status={a.status} />
                      <span className="min-w-0 flex-1 truncate font-medium underline underline-offset-4 sm:flex-none">{a.name}</span>
                      <span className="miadi-facts order-last flex min-w-0 basis-full flex-wrap pb-1 font-mono text-xs text-muted-foreground sm:order-none sm:flex-1 sm:basis-0 sm:pb-0">
                        {a.gave_rise_to && <span className="whitespace-nowrap">comes from you</span>}
                        {a.answers_for && <span className="whitespace-nowrap">you answer for it</span>}
                        {a.served_by && <span>serves you, {seesLabel(a.served_by.sees_circles, "your")}</span>}
                        {a.served_by && <span className="whitespace-nowrap"><SessionsGlyph sessions={a.served_by.sessions} className="mr-1" />{sessionsShort(a.served_by.sessions)}</span>}
                      </span>
                      <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} className="text-muted-foreground" style={{ flex: "0 0 auto" }} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      {/* What the accounts this person reaches work with, how much is used and when it resets (jgwill/Miadi#850). */}
      {!m.system && !onWritingHost && <SubscriptionsCard holdsAccounts={Boolean(m.person.local_accounts?.length)} />}

      {/* Who may see the sessions of this person's accounts, and whose they may see (jgwill/Miadi#1165). */}
      {!m.system && !onWritingHost && <SessionReachCard />}

      {!m.system && (
        <Card>
          <CardHeader><CardTitle>My tokens</CardTitle><CardDescription>Each token is a door in your name. Issue one per device; revoke what you lose.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            {m.person.api_access ? (
              <>
                <Button onClick={() => setIssuing(true)}>Issue a token</Button>
                <TokenDialog open={issuing} onOpenChange={setIssuing} title="New token" description="Name it after the device or tool that will hold it, so you know what to revoke." endpoint="/api/identity/tokens" onIssued={() => void reloadTokens()} />
              </>
            ) : (
              <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground" role="status">API access is not enabled for you: you cannot issue your own tokens yet. An admin enables it, or hands you a token.</p>
            )}
            <Separator />
            <ul className="divide-y text-sm">
              {tokens.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span className="font-medium">{t.label}</span>
                  <span className="text-xs text-muted-foreground">{t.revoked_at ? "revoked" : t.last_used_at ? `last used ${new Date(t.last_used_at).toLocaleString()}` : "never used"} · issued {new Date(t.created_at).toLocaleDateString()}</span>
                  {!t.revoked_at && <Button size="sm" variant="ghost" onClick={() => revoke(t.id)}>Revoke</Button>}
                </li>
              ))}
              {tokens.length === 0 && <li className="py-2 text-muted-foreground">No tokens yet.</li>}
            </ul>
          </CardContent>
        </Card>
      )}
    </PageShell>
  );
}
