"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ErrorNote, Loading, PageShell, ShownOnce, SignInPrompt } from "@/components/community/page-shell";
import { api, can, ROLE_LABELS, ROLES, type Circle, type Invitation, type Me, type Person, type Token } from "@/lib/community/client";

export default function AdminPage() {
  const [status, setStatus] = useState<"loading" | "anonymous" | "forbidden" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [circles, setCircles] = useState<Circle[]>([]);
  const [invites, setInvites] = useState<Invitation[]>([]);
  const [selected, setSelected] = useState<{ person: Person; tokens: Token[]; circles: { circle_id: string; name: string; role: string }[] } | null>(null);
  const [selecting, setSelecting] = useState<string | null>(null);
  const [shownOnce, setShownOnce] = useState<{ name: string; token: string } | null>(null);
  const [newPerson, setNewPerson] = useState({ name: "", role: "participant", email: "" });

  const load = useCallback(async () => {
    const me = await api<Me>("/api/identity/me");
    if (me.status === 401) return setStatus("anonymous");
    if (!me.ok) { setStatus("error"); setError(me.data.error ?? `HTTP ${me.status}`); return; }
    if (!can(me.data, "manage_people")) return setStatus("forbidden");
    const [p, c, i] = await Promise.all([api<{ people: Person[] }>("/api/identity/people"), api<{ circles: Circle[] }>("/api/circles"), api<{ invitations: Invitation[] }>("/api/identity/invitations")]);
    if (p.ok) setPeople(p.data.people);
    if (c.ok) setCircles(c.data.circles);
    if (i.ok) setInvites(i.data.invitations);
    setStatus("ready");
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function openPerson(id: string) {
    setSelecting(id);
    const r = await api<{ person: Person; tokens: Token[]; circles: { circle_id: string; name: string; role: string }[] }>(`/api/identity/people/${encodeURIComponent(id)}`);
    setSelecting(null);
    if (!r.ok) return toast.error(r.data.error ?? "Could not read");
    setSelected(r.data);
  }
  async function changeRole(id: string, role: string) {
    const r = await api(`/api/identity/people/${encodeURIComponent(id)}/role`, { method: "POST", json: { role } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not change role");
    toast.success(`Role: ${ROLE_LABELS[role as keyof typeof ROLE_LABELS] ?? role}`);
    setPeople((ps) => ps.map((p) => (p.id === id ? { ...p, role: role as Person["role"] } : p)));
    if (selected?.person.id === id) setSelected({ ...selected, person: { ...selected.person, role: role as Person["role"] } });
  }
  async function issueFor(p: Person) {
    const r = await api<{ token: string }>(`/api/identity/people/${encodeURIComponent(p.id)}/tokens`, { method: "POST", json: { label: "issued by admin" } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not issue");
    setShownOnce({ name: p.name, token: r.data.token });
    await openPerson(p.id);
  }
  async function revokeFor(pid: string, tokenId: string) {
    const r = await api(`/api/identity/people/${encodeURIComponent(pid)}/tokens?id=${encodeURIComponent(tokenId)}`, { method: "DELETE" });
    if (!r.ok) return toast.error(r.data.error ?? "Could not revoke");
    toast.success("Token revoked");
    await openPerson(pid);
  }
  async function bringIn(e: React.FormEvent) {
    e.preventDefault();
    const r = await api<{ person: Person; token: string }>("/api/identity/people", { method: "POST", json: { name: newPerson.name, role: newPerson.role, ...(newPerson.email ? { email: newPerson.email } : {}) } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not create");
    setShownOnce({ name: r.data.person.name, token: r.data.token });
    setNewPerson({ name: "", role: "participant", email: "" });
    await load();
  }
  async function revokeInvite(code: string) {
    const r = await api(`/api/identity/invitations?code=${encodeURIComponent(code)}`, { method: "DELETE" });
    if (!r.ok) return toast.error(r.data.error ?? "Could not revoke");
    toast.success("Invitation revoked");
    await load();
  }

  const shell = (children: React.ReactNode) => (
    <PageShell crumbs={[{ label: "Home", href: "/" }, { label: "Admin" }]} title="Admin" description="People and their roles, the circles, and the codes that open them. Every change here is a record on the wheel." width="max-w-5xl">{children}</PageShell>
  );
  if (status === "loading") return shell(<Loading />);
  if (status === "anonymous") return shell(<SignInPrompt what="Administration needs an admin." />);
  if (status === "forbidden") return shell(<ErrorNote message="Your role does not carry manage_people." />);
  if (status === "error") return shell(<ErrorNote message={error ?? "unknown"} />);

  const roleSelect = (value: string, onChange: (v: string) => void, id: string) => (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-48" aria-label="Role"><SelectValue /></SelectTrigger>
      <SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>)}</SelectContent>
    </Select>
  );
  const open = invites.filter((i) => i.state === "open");

  return shell(
    <>
      {shownOnce && <ShownOnce title={`Token for ${shownOnce.name}, shown once. Hand it over.`} secret={shownOnce.token} onDone={() => setShownOnce(null)} />}
      <Tabs defaultValue="people">
        <TabsList aria-label="Admin sections">
          <TabsTrigger value="people">People ({people.length})</TabsTrigger>
          <TabsTrigger value="circles">Circles ({circles.length})</TabsTrigger>
          <TabsTrigger value="invitations">Invitations ({open.length} open)</TabsTrigger>
        </TabsList>

        <TabsContent value="people" className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Bring a person in</CardTitle><CardDescription>They get a first token to sign in with, shown once.</CardDescription></CardHeader>
              <CardContent>
                <form onSubmit={bringIn} className="space-y-3">
                  <div className="space-y-1.5"><Label htmlFor="adm-name">Name</Label><Input id="adm-name" required value={newPerson.name} onChange={(e) => setNewPerson({ ...newPerson, name: e.target.value })} /></div>
                  <div className="flex flex-wrap items-end gap-3">
                    <div className="space-y-1.5"><Label htmlFor="adm-role">Role</Label>{roleSelect(newPerson.role, (v) => setNewPerson({ ...newPerson, role: v }), "adm-role")}</div>
                    <div className="min-w-[12rem] flex-1 space-y-1.5"><Label htmlFor="adm-email">Email (optional)</Label><Input id="adm-email" type="email" value={newPerson.email} onChange={(e) => setNewPerson({ ...newPerson, email: e.target.value })} /></div>
                  </div>
                  <Button type="submit">Bring in</Button>
                </form>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">People</CardTitle></CardHeader>
              <CardContent>
                <ul className="divide-y text-sm">
                  {people.map((p) => (
                    <li key={p.id} className={`flex flex-wrap items-center justify-between gap-2 py-2 ${selected?.person.id === p.id ? "font-medium" : ""}`}>
                      <button type="button" onClick={() => openPerson(p.id)} className="text-left underline-offset-4 hover:underline" aria-pressed={selected?.person.id === p.id}>{p.name}</button>
                      {roleSelect(p.role, (v) => changeRole(p.id, v), `role-${p.id}`)}
                    </li>
                  ))}
                  {people.length === 0 && <li className="py-2 text-muted-foreground">Nobody yet.</li>}
                </ul>
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{selected ? selected.person.name : selecting ? "Asking the wheel…" : "Pick a person"}</CardTitle>
              <CardDescription>{selected ? <>{ROLE_LABELS[selected.person.role]}{selected.person.email ? ` · ${selected.person.email}` : ""} · since {new Date(selected.person.created_at).toLocaleDateString()}</> : "Their tokens and circles appear here."}</CardDescription>
            </CardHeader>
            {selecting && !selected && <CardContent><Loading lines={3} /></CardContent>}
            {selected && (
              <CardContent className="space-y-4 text-sm">
                <p className="text-xs"><code className="text-muted-foreground">{selected.person.id}</code></p>
                <div>
                  <h3 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Circles</h3>
                  {selected.circles.length === 0 ? <p className="text-muted-foreground">None.</p> : <ul className="space-y-1">{selected.circles.map((c) => <li key={c.circle_id}><Link href={`/circles/${encodeURIComponent(c.circle_id)}`} className="underline">{c.name}</Link> <Badge variant="secondary">{c.role}</Badge></li>)}</ul>}
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between"><h3 className="text-xs font-medium uppercase text-muted-foreground">Tokens</h3><Button size="sm" variant="outline" onClick={() => issueFor(selected.person)}>Issue a token</Button></div>
                  <ul className="divide-y">
                    {selected.tokens.map((t) => (
                      <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                        <span>{t.label}</span>
                        <span className="text-xs text-muted-foreground">{t.revoked_at ? "revoked" : t.last_used_at ? `used ${new Date(t.last_used_at).toLocaleString()}` : "never used"}</span>
                        {!t.revoked_at && <Button size="sm" variant="ghost" onClick={() => revokeFor(selected.person.id, t.id)}>Revoke</Button>}
                      </li>
                    ))}
                    {selected.tokens.length === 0 && <li className="py-1.5 text-muted-foreground">No tokens.</li>}
                  </ul>
                </div>
              </CardContent>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="circles" className="mt-4">
          <Card>
            <CardContent className="pt-6">
              <ul className="divide-y text-sm">
                {circles.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span><Link href={`/circles/${encodeURIComponent(c.id)}`} className="font-medium underline-offset-4 hover:underline">{c.name}</Link> <span className="text-xs text-muted-foreground">{c.intention}</span></span>
                    <span className="text-xs text-muted-foreground">{c.members} member{c.members === 1 ? "" : "s"} · facilitator {people.find((p) => p.id === c.facilitator_id)?.name ?? c.facilitator_id}</span>
                  </li>
                ))}
                {circles.length === 0 && <li className="py-2 text-muted-foreground">No circle yet.</li>}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invitations" className="mt-4">
          <Card>
            <CardContent className="pt-6">
              <ul className="divide-y text-sm">
                {invites.map((i) => (
                  <li key={i.code} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span><code className="font-mono">{i.code}</code> → {i.circle_name ?? i.circle_id} <Badge variant="secondary">{i.role}</Badge>{i.intended_for ? <span className="text-xs text-muted-foreground"> for {i.intended_for}</span> : null}</span>
                    <span className="flex items-center gap-2 text-xs text-muted-foreground"><Badge variant={i.state === "open" ? "default" : "outline"}>{i.state}</Badge>{i.accepted_by.length}/{i.max_uses} used · by {people.find((p) => p.id === i.invited_by)?.name ?? i.invited_by}{i.state === "open" && <Button size="sm" variant="ghost" onClick={() => revokeInvite(i.code)}>Revoke</Button>}</span>
                  </li>
                ))}
                {invites.length === 0 && <li className="py-2 text-muted-foreground">No invitation yet.</li>}
              </ul>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>,
  );
}
