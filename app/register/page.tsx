"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageShell } from "@/components/community/page-shell";
import { TokenDialog } from "@/components/community/token-dialog";
import { api, type PublicInvitation } from "@/lib/community/client";

const CODE_LENGTH = 8;
const CLOSED: Record<Exclude<PublicInvitation["state"], "open">, string> = {
  expired: "This code has expired.",
  revoked: "This code was revoked.",
  exhausted: "This code has been used.",
};

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", code: "" });
  const [done, setDone] = useState<{ token: string; circle: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [tokenOpen, setTokenOpen] = useState(false);
  const [preview, setPreview] = useState<{ code: string; invitation: PublicInvitation | null; error?: string } | null>(null);

  // A link or a scanned QR carries ?code=; the code is filled in and the name the inviter gave is offered.
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code")?.trim().toUpperCase();
    if (code) setForm((f) => ({ ...f, code }));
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

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api<{ token: string; circle: { name: string }; person: { name: string } }>("/api/identity/register", { method: "POST", json: { name: form.name, code: form.code, ...(form.email ? { email: form.email } : {}) } });
    setBusy(false);
    if (!r.ok || !r.data.token) return toast.error(r.data.error ?? "Could not register");
    setDone({ token: r.data.token, circle: r.data.circle?.name ?? "", name: r.data.person?.name ?? form.name });
    setTokenOpen(true);
    window.dispatchEvent(new Event("miadi:identity"));
  }

  return (
    <PageShell width="max-w-2xl" title="Enter the wheel" description="Someone in a circle gave you an invitation code. With it you become a person on the wheel and take your seat in their circle.">
      {done ? (
        <Card>
          <CardHeader><CardTitle>Welcome, {done.name}</CardTitle><CardDescription>You are seated in {done.circle} and signed in on this browser.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <TokenDialog open={tokenOpen} onOpenChange={setTokenOpen} title="Your token" description="Keep it to sign in on another browser or device." secret={done.token} />
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => router.push("/me")}>Go to my profile</Button>
              <Button asChild variant="outline"><Link href="/circles">See the circles</Link></Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader><CardTitle>Register</CardTitle><CardDescription>Your name is how the circle will know you.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            {invitation && invitation.state === "open" && (
              <p className="rounded-md border p-3 text-sm" role="status">
                {invitation.invited_by_name ? `${invitation.invited_by_name} invites you` : "You are invited"} to <strong>{invitation.circle_name}</strong>{invitation.role === "facilitator" ? " as its facilitator" : ""}.
                {invitation.expires_at && <span className="text-muted-foreground"> The code is open until {new Date(invitation.expires_at).toLocaleString()}.</span>}
              </p>
            )}
            {closed && <p className="rounded-md border border-destructive/50 p-3 text-sm text-destructive" role="alert">{closed} Ask whoever invited you for a fresh one.</p>}
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1.5"><Label htmlFor="reg-name">Your name</Label><Input id="reg-name" required autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="reg-email">{invitation?.has_email ? "Email (optional; the address this invitation was sent to is used if you leave it empty)" : "Email (optional)"}</Label><Input id="reg-email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="reg-code">Invitation code</Label><Input id="reg-code" required autoComplete="off" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="8 letters" className="font-mono uppercase" /></div>
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={busy || Boolean(closed)}>{busy ? "Entering…" : "Enter"}</Button>
                <span className="text-sm text-muted-foreground">Already have a token? <Link href="/me" className="underline">Sign in</Link>.</span>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </PageShell>
  );
}
