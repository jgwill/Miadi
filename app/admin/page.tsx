"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, BarChart3, Bot, Circle as CircleIcon, FileText, Flame, MessageSquare, Settings, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ErrorNote, Loading, PageShell, SignInPrompt } from "@/components/community/page-shell";
import { TokenDialog } from "@/components/community/token-dialog";
import { UsersTable } from "@/components/admin/users-table";
import { CircleManager } from "@/components/admin/circle-manager";
import { AuditTable } from "@/components/admin/audit-table";
import { ConfigPanel } from "@/components/admin/config-panel";
import { AdminAnalytics } from "@/components/admin/analytics";
import { PersonDetail } from "@/components/admin/person-detail";
import { AccountProposals } from "@/components/admin/account-proposals";
import { AdminSeats } from "@/components/admin/seats";
import { DeliveryChoice, MintedInvitation } from "@/components/community/invitation-delivery";
import { api, can, whoAmI, ROLE_GLYPH, ROLE_LABELS, ROLES, type Circle, type Me, type Minted, type Person, type Role, type Stats } from "@/lib/community/client";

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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [broughtIn, setBroughtIn] = useState<{ name: string; token: string } | null>(null);
  const [broughtInOpen, setBroughtInOpen] = useState(false);
  const [newPerson, setNewPerson] = useState({ name: "", role: "participant", email: "", circle_ids: [] as string[], mode: "email" });
  const [circles, setCircles] = useState<Circle[]>([]);
  const [invited, setInvited] = useState<{ minted: Minted; qr: boolean } | null>(null);
  const [bringing, setBringing] = useState(false);

  const loadCircles = useCallback(async () => {
    const r = await api<{ circles: Circle[] }>("/api/circles?all=1");
    if (r.ok) setCircles(r.data.circles.filter((c) => c.active));
  }, []);

  const loadStats = useCallback(async () => {
    const r = await api<Stats>("/api/identity/stats");
    if (r.ok) setStats(r.data);
  }, []);

  const load = useCallback(async () => {
    const m = await whoAmI();
    if (m.status === 401) return setStatus("anonymous");
    if (!m.ok) { setStatus("error"); setError(m.data.error ?? `HTTP ${m.status}`); return; }
    if (!can(m.data, "manage_people")) return setStatus("forbidden");
    setMe(m.data);
    await Promise.all([loadStats(), loadCircles()]);
    setStatus("ready");
  }, [loadStats, loadCircles]);

  useEffect(() => { void load(); }, [load]);

  const changed = useCallback(() => { setRefreshKey((k) => k + 1); void loadStats(); void loadCircles(); }, [loadStats, loadCircles]);

  const openPerson = (p: Person) => setSelectedId(p.id);
  /**
   * Bring a person in: by default an invitation code for one or more circles,
   * sent to their address or shown as a QR to scan; they register themselves,
   * take a seat in every circle checked (jgwill/Miadi#736) and keep their own token. "Create now" makes the person directly and shows the
   * admin a first token to hand over.
   */
  async function bringIn(e: React.FormEvent) {
    e.preventDefault();
    setBringing(true);
    const reset = { ...newPerson, name: "", email: "" };
    if (newPerson.mode === "token") {
      const r = await api<{ person: Person; token: string }>("/api/identity/people", { method: "POST", json: { name: newPerson.name, role: newPerson.role, ...(newPerson.email ? { email: newPerson.email } : {}) } });
      setBringing(false);
      if (!r.ok) return toast.error(r.data.error ?? "Could not create");
      setBroughtIn({ name: r.data.person.name, token: r.data.token });
      setBroughtInOpen(true);
      setNewPerson(reset);
      return changed();
    }
    const [first, ...further] = newPerson.circle_ids;
    if (!first) { setBringing(false); return toast.error("Check the circles the code opens"); }
    const r = await api<Minted>(`/api/circles/${encodeURIComponent(first)}/invite`, { method: "POST", json: { intended_for: newPerson.name, ...(further.length ? { circle_ids: further } : {}), ...(newPerson.mode === "email" ? { send_to: newPerson.email } : {}) } });
    setBringing(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not invite");
    setInvited({ minted: r.data, qr: newPerson.mode === "qr" });
    setNewPerson(reset);
    changed();
  }

  const shell = (children: React.ReactNode) => (
    <PageShell crumbs={[{ label: "Home", href: "/" }, { label: "Admin" }]} title={<span className="flex items-center gap-2"><ShieldCheck className="h-6 w-6 text-muted-foreground" aria-hidden="true" />Admin</span>} description="Platform governance and community oversight. People and their roles, the circles, the codes that open them, what changed and when. Every change here is a record." width="max-w-6xl">{children}</PageShell>
  );
  if (status === "loading") return shell(<Loading />);
  if (status === "anonymous") return shell(<SignInPrompt what="Administration needs an admin." register={false} />);
  if (status === "forbidden") return shell(<ErrorNote message="Your role does not carry manage_people." />);
  if (status === "error") return shell(<ErrorNote message={error ?? "unknown"} />);

  const roleRows = stats ? (ROLES as Role[]).map((r) => ({ role: r, ...stats.people.by_role[r] })).filter((x) => x.total > 0) : [];

  return shell(
    <>
      {broughtIn && <TokenDialog open={broughtInOpen} onOpenChange={setBroughtInOpen} title={`First token for ${broughtIn.name}`} description="They are on the wheel. Hand this token over so they can sign in." secret={broughtIn.token} />}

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
        <TabsList aria-label="Admin sections" className="grid w-full grid-cols-6">
          <TabsTrigger value="users" className="gap-1.5"><Users className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Users</span></TabsTrigger>
          <TabsTrigger value="circles" className="gap-1.5"><CircleIcon className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Circles</span></TabsTrigger>
          <TabsTrigger value="seats" className="gap-1.5" aria-label="Seats"><Bot className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Seats</span></TabsTrigger>
          <TabsTrigger value="audit" className="gap-1.5"><FileText className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Audit</span></TabsTrigger>
          <TabsTrigger value="config" className="gap-1.5"><Settings className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Config</span></TabsTrigger>
          <TabsTrigger value="analytics" className="gap-1.5"><BarChart3 className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">Analytics</span></TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-4 space-y-4">
          <AccountProposals onDecided={() => setRefreshKey((k) => k + 1)} />
          <div className="grid gap-4 lg:grid-cols-[1fr_minmax(18rem,22rem)]">
            <div className="min-w-0"><UsersTable meId={me!.person.id} onPick={openPerson} refreshKey={refreshKey} /></div>
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Bring a person in</CardTitle><CardDescription>{newPerson.mode === "token" ? "They get a first token, shown once." : "They get one invitation code for the circles you check, open 96 hours, and register themselves."}</CardDescription></CardHeader>
                <CardContent className="space-y-3">
                  <form onSubmit={bringIn} className="space-y-3">
                    <DeliveryChoice value={newPerson.mode} onChange={(v) => setNewPerson({ ...newPerson, mode: v })} idPrefix="adm" extra={[{ value: "token", label: "Create them now with a token" }]} />
                    <div className="space-y-1.5"><Label htmlFor="adm-name">Name</Label><Input id="adm-name" required value={newPerson.name} onChange={(e) => setNewPerson({ ...newPerson, name: e.target.value })} /></div>
                    {newPerson.mode !== "qr" && <div className="space-y-1.5"><Label htmlFor="adm-email">{newPerson.mode === "email" ? "Email" : "Email (optional)"}</Label><Input id="adm-email" type="email" required={newPerson.mode === "email"} value={newPerson.email} onChange={(e) => setNewPerson({ ...newPerson, email: e.target.value })} /></div>}
                    {newPerson.mode === "token" ? (
                      <div className="space-y-1.5"><Label htmlFor="adm-role">Role</Label>
                        <Select value={newPerson.role} onValueChange={(v) => setNewPerson({ ...newPerson, role: v })}><SelectTrigger id="adm-role"><SelectValue /></SelectTrigger><SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_GLYPH[r]} {ROLE_LABELS[r]}</SelectItem>)}</SelectContent></Select>
                      </div>
                    ) : (
                      <fieldset className="space-y-1.5">
                        <legend className="flex w-full items-baseline justify-between text-sm font-medium leading-none"><span>Circles the code opens</span><span className="text-xs font-normal text-muted-foreground">{newPerson.circle_ids.length} checked</span></legend>
                        {circles.length ? (
                          <ul className="max-h-56 space-y-0.5 overflow-y-auto rounded-md border p-1.5">
                            {circles.map((c) => {
                              const checked = newPerson.circle_ids.includes(c.id);
                              return (
                                <li key={c.id}>
                                  <label htmlFor={`adm-circle-${c.id}`} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-muted">
                                    <Checkbox id={`adm-circle-${c.id}`} checked={checked} onCheckedChange={(v) => setNewPerson((p) => ({ ...p, circle_ids: v === true ? [...p.circle_ids, c.id] : p.circle_ids.filter((x) => x !== c.id) }))} />
                                    <span className="min-w-0 break-words">{c.name}</span>
                                  </label>
                                </li>
                              );
                            })}
                          </ul>
                        ) : <p className="text-sm text-muted-foreground">No active circle.</p>}
                      </fieldset>
                    )}
                    <Button type="submit" className="w-full" disabled={bringing}>{bringing ? "Working…" : newPerson.mode === "email" ? "Send the invitation" : newPerson.mode === "qr" ? "Show the QR code" : "Bring in"}</Button>
                  </form>
                  {invited && <MintedInvitation minted={invited.minted} showQr={invited.qr} />}
                </CardContent>
              </Card>
              <PersonDetail personId={selectedId} meId={me!.person.id} refreshKey={refreshKey} onChanged={changed} onClosed={() => setSelectedId(null)} />
            </div>
          </div>
        </TabsContent>
        <TabsContent value="circles" className="mt-4"><CircleManager meId={me!.person.id} refreshKey={refreshKey} onChanged={changed} /></TabsContent>
        <TabsContent value="seats" className="mt-4"><AdminSeats refreshKey={refreshKey} /></TabsContent>
        <TabsContent value="audit" className="mt-4"><AuditTable refreshKey={refreshKey} /></TabsContent>
        <TabsContent value="config" className="mt-4"><ConfigPanel onSaved={changed} /></TabsContent>
        <TabsContent value="analytics" className="mt-4"><AdminAnalytics /></TabsContent>
      </Tabs>
    </>,
  );
}
