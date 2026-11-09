"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, LoaderCircle, LogIn, Orbit, UserPlus, UserRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageShell } from "@/components/community/page-shell";
import { TokenDialog } from "@/components/community/token-dialog";
import { api, whoAmI, type Me, type PublicInvitation } from "@/lib/community/client";
import { returnPathFrom } from "@/lib/community/return-path";

const CODE_LENGTH = 8;
const CLOSED: Record<Exclude<PublicInvitation["state"], "open">, string> = {
  expired: "This code has expired.",
  revoked: "This code was revoked.",
  exhausted: "This code has been used.",
};

const listNames = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** The circle a code opens, or every circle when it opens several (jgwill/Miadi#736): "A", "A and B", "A, B and C". */
function CircleNames({ invitation, plain = false }: { invitation: PublicInvitation; plain?: boolean }) {
  const names = invitation.circle_names ?? [invitation.circle_name];
  return (
    <>
      {names.length > 1 ? "the circles " : ""}
      {names.map((n, i) => (
        <span key={`${i}-${n}`}>
          {i > 0 ? (i === names.length - 1 ? " and " : ", ") : ""}
          {plain ? n : <strong>{n}</strong>}
        </span>
      ))}
    </>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", code: "" });
  const [done, setDone] = useState<{ token?: string; circle: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [tokenOpen, setTokenOpen] = useState(false);
  const [preview, setPreview] = useState<{ code: string; invitation: PublicInvitation | null; error?: string } | null>(null);
  // Who this browser is signed in as: an invitation opened by someone already on the wheel seats them, not a copy of them (jgwill/Miadi#705).
  const [me, setMe] = useState<Me["person"] | null>(null);
  const [existing, setExisting] = useState(false);
  const [newcomer, setNewcomer] = useState(false);
  const [tokenInput, setTokenInput] = useState("");
  // Where the person came from: once they are in, it is the first way on (jgwill/Miadi#709).
  const [next, setNext] = useState<string | null>(null);

  useEffect(() => {
    void whoAmI().then((r) => setMe(r.ok && !r.data.system ? r.data.person : null), () => setMe(null));
  }, []);

  // A link or a scanned QR carries ?code=; the code is filled in and the name the inviter gave is offered.
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code")?.trim().toUpperCase();
    if (code) setForm((f) => ({ ...f, code }));
    setNext(returnPathFrom(window.location.search));
  }, []);

  // Once a whole code is there, show what it opens before anyone types a name.
  useEffect(() => {
    const code = form.code.trim();
    if (code.length !== CODE_LENGTH) return setPreview(null);
    let live = true;
    void api<{ invitation: PublicInvitation }>(`/api/identity/invitations/${encodeURIComponent(code)}`).then((r) => {
      if (!live) return;
      if (!r.ok) return setPreview({ code, invitation: null, error: r.data.error ?? "Unknown invitation code" });
      setPreview({ code, invitation: r.data.invitation });
      const named = r.data.invitation.intended_for;
      if (named) setForm((f) => (f.name ? f : { ...f, name: named }));
    }, () => live && setPreview(null));
    return () => { live = false; };
  }, [form.code]);

  const invitation = preview?.invitation ?? null;
  const closed = invitation && invitation.state !== "open" ? CLOSED[invitation.state] : preview?.error ? preview.error.replace(/\.?$/, ".") : null;
  const signInFirst = !me && !newcomer && !invitation?.activates && (existing || Boolean(invitation?.known_address));

  // Take the seat as the person signed in on this browser: their token stays, no second person is made.
  async function accept() {
    setBusy(true);
    const r = await api<{ circle: { name: string }; circles?: { name: string }[]; person: { name: string }; already?: boolean }>(`/api/identity/invitations/${encodeURIComponent(form.code.trim())}`, { method: "POST" });
    setBusy(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not accept the invitation");
    const seatedIn = listNames((r.data.circles ?? [r.data.circle]).map((c) => c.name));
    setDone({ circle: seatedIn, name: r.data.person.name });
    if (r.data.already) toast.info(`You were already seated in ${seatedIn}`);
    window.dispatchEvent(new Event("miadi:identity"));
  }

  async function signInAndAccept(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api<{ person: Me["person"]; system?: string }>("/api/identity/login", { method: "POST", json: { token: tokenInput } });
    setBusy(false);
    if (!r.ok) return toast.error(r.data.error ?? "Sign-in refused");
    setTokenInput("");
    if (r.data.system) return toast.error("A shared token has no seat to take; sign in with your own token");
    setMe(r.data.person);
    window.dispatchEvent(new Event("miadi:identity"));
    if (invitation?.state === "open") await accept();
  }

  async function signOut() {
    await api("/api/identity/login", { method: "DELETE" });
    setMe(null);
    window.dispatchEvent(new Event("miadi:identity"));
  }

  const codeField = (
    <div className="space-y-1.5"><Label htmlFor="reg-code">Invitation code</Label><Input id="reg-code" required autoComplete="off" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="8 letters" className="font-mono uppercase" /></div>
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api<{ token: string; circle: { name: string }; circles?: { name: string }[]; person: { name: string } }>("/api/identity/register", { method: "POST", json: { name: form.name, code: form.code, ...(form.email ? { email: form.email } : {}) } });
    setBusy(false);
    if (r.status === 409 && (r.data as { existing_person?: boolean }).existing_person) {
      setExisting(true);
      setNewcomer(false);
      return toast.error(r.data.error ?? "That address already has a place on the wheel");
    }
    if (!r.ok || !r.data.token) return toast.error(r.data.error ?? "Could not register");
    setDone({ token: r.data.token, circle: listNames((r.data.circles ?? (r.data.circle ? [r.data.circle] : [])).map((c) => c.name)), name: r.data.person?.name ?? form.name });
    setTokenOpen(true);
    window.dispatchEvent(new Event("miadi:identity"));
  }

  return (
    <PageShell width="max-w-2xl" title="Enter the wheel" description="Someone in a circle gave you an invitation code. With it you become a person on the wheel and take your seat in their circle.">
      {done ? (
        <Card>
          <CardHeader><CardTitle>Welcome, {done.name}</CardTitle><CardDescription>You are seated in {done.circle} and signed in on this browser.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            {done.token && <TokenDialog open={tokenOpen} onOpenChange={setTokenOpen} title="Your token" description="Keep it to sign in on another browser or device." secret={done.token} />}
            <div className="flex flex-wrap gap-2">
              {next && <Button asChild className="miadi-press"><a href={next}><ArrowUpRight strokeWidth={1.9} aria-hidden="true" />Continue where you were</a></Button>}
              <Button variant={next ? "outline" : "default"} className="miadi-press" onClick={() => router.push("/me")}><UserRound strokeWidth={1.9} aria-hidden="true" />Go to my profile</Button>
              <Button asChild variant="outline" className="miadi-press"><Link href="/circles"><Orbit strokeWidth={1.9} aria-hidden="true" />See the circles</Link></Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>{me || signInFirst ? <><CardTitle>Accept the invitation</CardTitle><CardDescription>You already have a place on the wheel; you take the seat as yourself.</CardDescription></> : <><CardTitle>Register</CardTitle><CardDescription>Your name is how the circle will know you.</CardDescription></>}</CardHeader>
          <CardContent className="space-y-4">
            {invitation && invitation.state === "open" && (
              <p className="rounded-md border p-3 text-sm" role="status">
                {invitation.invited_by_name ? `${invitation.invited_by_name} invites you` : "You are invited"} to <CircleNames invitation={invitation} />{invitation.role === "facilitator" ? (invitation.circle_names ? " as their facilitator" : " as its facilitator") : ""}.
                {invitation.expires_at && <span className="text-muted-foreground"> The code is open until {new Date(invitation.expires_at).toLocaleString()}.</span>}
              </p>
            )}
            {closed && <p className="rounded-md border border-destructive/50 p-3 text-sm text-destructive" role="alert">{closed} Ask whoever invited you for a fresh one.</p>}
            {me ? (
              <div className="space-y-3">
                <p className="text-sm">You are signed in as <strong>{me.name}</strong>. Accepting seats you in {invitation ? <CircleNames invitation={invitation} plain /> : "the circle"} as yourself.</p>
                {codeField}
                <div className="flex flex-wrap items-center gap-3">
                  <Button onClick={accept} disabled={busy || invitation?.state !== "open"}>{busy ? "Taking your seat…" : `Take my seat as ${me.name}`}</Button>
                  <span className="text-sm text-muted-foreground">Not {me.name}? <button type="button" onClick={signOut} className="underline">Sign out</button> to register.</span>
                </div>
              </div>
            ) : signInFirst ? (
              <form onSubmit={signInAndAccept} className="space-y-4">
                <p className="text-sm">{invitation?.known_address ? "This invitation was sent to an address that already has a place on the wheel. " : ""}Sign in with your token to take your seat as yourself.</p>
                {codeField}
                <div className="space-y-1.5"><Label htmlFor="reg-token">Your token</Label><Input id="reg-token" type="password" autoComplete="current-password" required value={tokenInput} onChange={(e) => setTokenInput(e.target.value)} placeholder="mwt_…" className="font-mono" /></div>
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" disabled={busy || Boolean(closed)} className="miadi-press">{busy ? <LoaderCircle strokeWidth={1.9} aria-hidden="true" className="motion-safe:animate-spin" /> : <LogIn strokeWidth={1.9} aria-hidden="true" />}{busy ? "Signing in…" : "Sign in and take my seat"}</Button>
                  <span className="text-sm text-muted-foreground">Someone else? <button type="button" onClick={() => setNewcomer(true)} className="miadi-press inline-flex min-h-[34px] items-center gap-1 rounded-md px-1 underline"><UserPlus size={15} strokeWidth={1.9} aria-hidden="true" />Register with your own address</button></span>
                </div>
              </form>
            ) : (
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1.5"><Label htmlFor="reg-name">Your name</Label><Input id="reg-name" required autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="reg-email">{invitation?.has_email ? "Email (optional; the address this invitation was sent to is used if you leave it empty)" : "Email (optional)"}</Label><Input id="reg-email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              {codeField}
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={busy || Boolean(closed)} className="miadi-press">{busy ? <LoaderCircle strokeWidth={1.9} aria-hidden="true" className="motion-safe:animate-spin" /> : <UserPlus strokeWidth={1.9} aria-hidden="true" />}{busy ? "Entering…" : "Enter"}</Button>
                <span className="text-sm text-muted-foreground">Already on the wheel? <button type="button" onClick={() => { setExisting(true); setNewcomer(false); }} className="miadi-press inline-flex min-h-[34px] items-center gap-1 rounded-md px-1 underline"><LogIn size={15} strokeWidth={1.9} aria-hidden="true" />Sign in and take your seat</button></span>
              </div>
            </form>
            )}
          </CardContent>
        </Card>
      )}
    </PageShell>
  );
}
