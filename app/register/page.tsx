"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageShell } from "@/components/community/page-shell";
import { TokenDialog } from "@/components/community/token-dialog";
import { api } from "@/lib/community/client";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", email: "", code: "" });
  const [done, setDone] = useState<{ token: string; circle: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [tokenOpen, setTokenOpen] = useState(false);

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
          <CardContent>
            <form onSubmit={submit} className="space-y-4">
              <div className="space-y-1.5"><Label htmlFor="reg-name">Your name</Label><Input id="reg-name" required autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="reg-email">Email (optional)</Label><Input id="reg-email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="reg-code">Invitation code</Label><Input id="reg-code" required autoComplete="off" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="8 letters" className="font-mono uppercase" /></div>
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" disabled={busy}>{busy ? "Entering…" : "Enter"}</Button>
                <span className="text-sm text-muted-foreground">Already have a token? <Link href="/me" className="underline">Sign in</Link>.</span>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </PageShell>
  );
}
