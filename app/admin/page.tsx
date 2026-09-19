"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Activity, BarChart3, Circle as CircleIcon, FileText, Flame, MessageSquare, Settings, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErrorNote, Loading, PageShell, ShownOnce, SignInPrompt } from "@/components/community/page-shell";
import { UsersTable } from "@/components/admin/users-table";
import { CircleManager } from "@/components/admin/circle-manager";
import { AuditTable } from "@/components/admin/audit-table";
import { ConfigPanel } from "@/components/admin/config-panel";
import { AdminAnalytics } from "@/components/admin/analytics";
import { api, can, relTime, ROLE_GLYPH, ROLE_LABELS, ROLES, type Me, type Person, type Role, type Stats, type Token } from "@/lib/community/client";

type PersonDetail = { person: Person; tokens: Token[]; circles: { circle_id: string; name: string; role: string }[] };

function StatTile({ label, value, sub, icon: Icon }: { label: string; value: number; sub: string; icon: typeof Users }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-1">
        <CardDescription>{label}</CardDescription>
        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
      </CardHeader>
      <CardContent><div className="text-2xl font-semibold tabular-nums">{value}</div><p className="text-xs text-muted-foreground">{sub}</p></CardContent>
    </Card>
  );
}

export default function AdminPage() {
  const [status, setStatus] = useState<"loading" | "anonymous" | "forbidden" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [selected, setSelected] = useState<PersonDetail | null>(null);
  const [shownOnce, setShownOnce] = useState<{ name: string; token: string } | null>(null);
  const [newPerson, setNewPerson] = useState({ name: "", role: "participant", email: "" });

  const loadStats = useCallback(async () => {
    const r = await api<Stats>("/api/identity/stats");
    if (r.ok) setStats(r.data);
  }, []);

  const load = useCallback(async () => {
    const m = await api<Me>("/api/identity/me");
    if (m.status === 401) return setStatus("anonymous");
    if (!m.ok) { setStatus("error"); setError(m.data.error ?? `HTTP ${m.status}`); return; }
    if (!can(m.data, "manage_people")) return setStatus("forbidden");
    setMe(m.data);
    await loadStats();
    setStatus("ready");
  }, [loadStats]);

  useEffect(() => { void load(); }, [load]);

  const changed = useCallback(() => { setRefreshKey((k) => k + 1); void loadStats(); }, [loadStats]);

  async function openPerson(p: Person) {
    const r = await api<PersonDetail>(`/api/identity/people/${encodeURIComponent(p.id)}`);
    if (!r.ok) return toast.error(r.data.error ?? "Could not read");
    setSelected(r.data);
  }
  async function bringIn(e: React.FormEvent) {
    e.preventDefault();
    const r = await api<{ person: Person; token: string }>("/api/identity/people", { method: "POST", json: { name: newPerson.name, role: newPerson.role, ...(newPerson.email ? { email: newPerson.email } : {}) } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not create");
    setShownOnce({ name: r.data.person.name, token: r.data.token });
    setNewPerson({ name: "", role: "participant", email: "" });
    changed();
  }
  async function revokeFor(pid: string, tokenId: string) {
    const r = await api(`/api/identity/people/${encodeURIComponent(pid)}/tokens?id=${encodeURIComponent(tokenId)}`, { method: "DELETE" });
    if (!r.ok) return toast.error(r.data.error ?? "Could not revoke");
    toast.success("Token revoked");
    if (selected) await openPerson(selected.person);
    changed();
  }

  const shell = (children: React.ReactNode) => (
    <PageShell crumbs={[{ label: "Home", href: "/" }, { label: "Admin" }]} title={<span className="flex items-center gap-2"><ShieldCheck className="h-6 w-6 text-muted-foreground" aria-hidden="true" />Admin</span>} description="Platform governance and community oversight. People and their roles, the circles, the codes that open them, what changed and when. Every change here is a record." width="max-w-6xl">{children}</PageShell>
  );
  if (status === "loading") return shell(<Loading />);
  if (status === "anonymous") return shell(<SignInPrompt what="Administration needs an admin." />);
  if (status === "forbidden") return shell(<ErrorNote message="Your role does not carry manage_people." />);
  if (status === "error") return shell(<ErrorNote message={error ?? "unknown"} />);

  const roleRows = stats ? (ROLES as Role[]).map((r) => ({ role: r, ...stats.people.by_role[r] })).filter((x) => x.total > 0) : [];

  return shell(
    <>
      {shownOnce && <ShownOnce title={`Token for ${shownOnce.name}, shown once. Hand it over.`} secret={shownOnce.token} onDone={() => setShownOnce(null)} />}

      {stats && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile label="Total people" value={stats.people.total} sub={`${stats.people.new_this_week} new this week${stats.people.deactivated ? ` · ${stats.people.deactivated} deactivated` : ""}`} icon={Users} />
            <StatTile label="Active circles" value={stats.circles.active} sub={`${stats.circles.total} total`} icon={CircleIcon} />
            <StatTile label="Ceremonies" value={stats.ceremonies.total} sub={`${stats.ceremonies.completed} closed · ${stats.ceremonies.last_30_days} last 30 days`} icon={Flame} />
            <StatTile label="Turns spoken" value={stats.turns.total} sub={`${stats.turns.last_30_days} last 30 days`} icon={MessageSquare} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="h-4 w-4 text-muted-foreground" aria-hidden="true" />People by role</CardTitle><CardDescription>Active means a live token used in the last 30 days.</CardDescription></CardHeader>
              <CardContent>
                <ul className="divide-y text-sm">
                  {roleRows.map((r) => <li key={r.role} className="flex items-center justify-between py-1.5"><span>{ROLE_GLYPH[r.role]} {ROLE_LABELS[r.role]}</span><span className="tabular-nums text-muted-foreground">{r.active} active / {r.total} total</span></li>)}
                  {roleRows.length === 0 && <li className="py-1.5 text-muted-foreground">Nobody yet.</li>}
                </ul>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Activity className="h-4 w-4 text-muted-foreground" aria-hidden="true" />Last 7 days</CardTitle><CardDescription>From the wheel and the audit log.</CardDescription></CardHeader>
              <CardContent>
                <ul className="divide-y text-sm">
                  {[["New people", stats.last_7_days.new_people], ["Sign-ins", stats.last_7_days.sign_ins], ["Turns spoken", stats.last_7_days.turns_spoken], ["Ceremonies opened", stats.last_7_days.ceremonies_opened], ["Ceremonies closed", stats.last_7_days.ceremonies_closed], ["Diary entries", stats.last_7_days.diary_entries], ["Invitations accepted", stats.last_7_days.invitations_accepted]].map(([k, v]) => (
                    <li key={String(k)} className="flex items-center justify-between py-1.5"><span>{k}</span><span className="tabular-nums">{v}</span></li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </>
      )}

      <Tabs defaultValue="users">
        <TabsList aria-label="Admin sections" className="grid w-full grid-cols-5">
          <TabsTrigger value="users" className="gap-1.5"><Users className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Users</span></TabsTrigger>
          <TabsTrigger value="circles" className="gap-1.5"><CircleIcon className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Circles</span></TabsTrigger>
          <TabsTrigger value="audit" className="gap-1.5"><FileText className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Audit</span></TabsTrigger>
          <TabsTrigger value="config" className="gap-1.5"><Settings className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Config</span></TabsTrigger>
          <TabsTrigger value="analytics" className="gap-1.5"><BarChart3 className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Analytics</span></TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-4 space-y-4">
          <div className="grid gap-4 lg:grid-cols-[1fr_minmax(18rem,22rem)]">
            <div className="min-w-0"><UsersTable meId={me!.person.id} onPick={openPerson} onToken={(name, token) => setShownOnce({ name, token })} refreshKey={refreshKey} /></div>
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Bring a person in</CardTitle><CardDescription>They get a first token, shown once.</CardDescription></CardHeader>
                <CardContent>
                  <form onSubmit={bringIn} className="space-y-3">
                    <div className="space-y-1.5"><Label htmlFor="adm-name">Name</Label><Input id="adm-name" required value={newPerson.name} onChange={(e) => setNewPerson({ ...newPerson, name: e.target.value })} /></div>
                    <div className="space-y-1.5"><Label htmlFor="adm-role">Role</Label>
                      <Select value={newPerson.role} onValueChange={(v) => setNewPerson({ ...newPerson, role: v })}><SelectTrigger id="adm-role"><SelectValue /></SelectTrigger><SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_GLYPH[r]} {ROLE_LABELS[r]}</SelectItem>)}</SelectContent></Select>
                    </div>
                    <div className="space-y-1.5"><Label htmlFor="adm-email">Email (optional)</Label><Input id="adm-email" type="email" value={newPerson.email} onChange={(e) => setNewPerson({ ...newPerson, email: e.target.value })} /></div>
                    <Button type="submit" className="w-full">Bring in</Button>
                  </form>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">{selected ? selected.person.name : "Pick a person"}</CardTitle>
                  <CardDescription>{selected ? <>{ROLE_LABELS[selected.person.role]} · {selected.person.status}{selected.person.email ? ` · ${selected.person.email}` : ""} · since {new Date(selected.person.created_at).toLocaleDateString()}</> : "Their tokens and circles appear here."}</CardDescription>
                </CardHeader>
                {selected && (
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-xs"><code className="text-muted-foreground">{selected.person.id}</code></p>
                    <div>
                      <h3 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Circles</h3>
                      {selected.circles.length === 0 ? <p className="text-muted-foreground">None.</p> : <ul className="space-y-1">{selected.circles.map((c) => <li key={c.circle_id}><Link href={`/circles/${encodeURIComponent(c.circle_id)}`} className="underline">{c.name}</Link> <Badge variant="secondary">{c.role}</Badge></li>)}</ul>}
                    </div>
                    <div>
                      <h3 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Tokens</h3>
                      <ul className="divide-y">
                        {selected.tokens.map((t) => (
                          <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                            <span className="truncate">{t.label}</span>
                            <span className="text-xs text-muted-foreground">{t.revoked_at ? "revoked" : `used ${relTime(t.last_used_at)}`}</span>
                            {!t.revoked_at && <Button size="sm" variant="ghost" onClick={() => revokeFor(selected.person.id, t.id)}>Revoke</Button>}
                          </li>
                        ))}
                        {selected.tokens.length === 0 && <li className="py-1.5 text-muted-foreground">No tokens.</li>}
                      </ul>
                    </div>
                  </CardContent>
                )}
              </Card>
            </div>
          </div>
        </TabsContent>
        <TabsContent value="circles" className="mt-4"><CircleManager meId={me!.person.id} refreshKey={refreshKey} onChanged={changed} /></TabsContent>
        <TabsContent value="audit" className="mt-4"><AuditTable refreshKey={refreshKey} /></TabsContent>
        <TabsContent value="config" className="mt-4"><ConfigPanel onSaved={changed} /></TabsContent>
        <TabsContent value="analytics" className="mt-4"><AdminAnalytics /></TabsContent>
      </Tabs>
    </>,
  );
}
