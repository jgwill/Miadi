"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Copy, LogIn, Power, RefreshCw, Trash2, UserMinus, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, episodeNumberOf, type Ceremony, type Circle, type Invitation, type Membership, type Person } from "@/lib/community/client";

type Detail = {
  circle: Circle & { facilitator_name?: string };
  members: Membership[];
  me: { role: string } | null;
  can: { invite: boolean; open_ceremony: boolean; manage: boolean; delete: boolean };
  invitations: Invitation[] | { open: number };
  ceremonies: Ceremony[];
};

/** STPB's admin-circle-manager on the wheel: a list, and one circle's overview, members, invitations and ceremonies. */
export function CircleManager({ meId, refreshKey, onChanged }: { meId: string; refreshKey?: number; onChanged?: () => void }) {
  const [circles, setCircles] = useState<Circle[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(false);
  const [edit, setEdit] = useState<{ name: string; intention: string; capacity: string; circle_type: string; is_public: boolean } | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [addId, setAddId] = useState("");
  const [inviteFor, setInviteFor] = useState("");
  const [minted, setMinted] = useState<Invitation | null>(null);

  const loadList = useCallback(async () => {
    const r = await api<{ circles: Circle[] }>("/api/circles?all=1");
    if (r.ok) setCircles(r.data.circles);
  }, []);
  const loadDetail = useCallback(async (id: string) => {
    setLoading(true);
    const r = await api<Detail>(`/api/circles/${encodeURIComponent(id)}`);
    setLoading(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not read the circle");
    setDetail(r.data);
    setEdit({ name: r.data.circle.name, intention: r.data.circle.intention, capacity: r.data.circle.capacity?.toString() ?? "", circle_type: r.data.circle.circle_type, is_public: r.data.circle.is_public });
  }, []);

  useEffect(() => { void loadList(); }, [loadList, refreshKey]);
  useEffect(() => { if (selectedId) void loadDetail(selectedId); }, [selectedId, loadDetail]);
  useEffect(() => {
    api<{ people: Person[] }>("/api/identity/people?status=active&limit=1000").then((r) => { if (r.ok) setPeople(r.data.people); });
  }, [refreshKey]);

  async function refreshAll() { await loadList(); if (selectedId) await loadDetail(selectedId); onChanged?.(); }

  async function save() {
    if (!detail || !edit) return;
    const json: Record<string, unknown> = { name: edit.name, intention: edit.intention, circle_type: edit.circle_type, is_public: edit.is_public, capacity: edit.capacity ? Number(edit.capacity) : null };
    const r = await api(`/api/circles/${encodeURIComponent(detail.circle.id)}`, { method: "PATCH", json });
    if (!r.ok) return toast.error(r.data.error ?? "Could not save");
    toast.success("Circle saved");
    await refreshAll();
  }
  async function setActive(active: boolean) {
    if (!detail) return;
    const r = await api(`/api/circles/${encodeURIComponent(detail.circle.id)}`, { method: "PATCH", json: { active } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not change");
    toast.success(active ? "Circle active" : "Circle deactivated");
    await refreshAll();
  }
  async function remove() {
    if (!detail) return;
    if (!window.confirm(`Delete "${detail.circle.name}"? Its memberships go with it. A circle that held ceremony cannot be deleted.`)) return;
    const r = await api(`/api/circles/${encodeURIComponent(detail.circle.id)}`, { method: "DELETE" });
    if (!r.ok) return toast.error(r.data.error ?? "Could not delete");
    toast.success("Circle deleted");
    setSelectedId(null); setDetail(null);
    await refreshAll();
  }
  async function joinAsAdmin() {
    if (!detail) return;
    const r = await api(`/api/circles/${encodeURIComponent(detail.circle.id)}/join`, { method: "POST", json: {} });
    if (!r.ok) return toast.error(r.data.error ?? "Could not join");
    toast.success("You are in the circle");
    await refreshAll();
  }
  async function addMember() {
    if (!detail || !addId) return;
    const r = await api(`/api/circles/${encodeURIComponent(detail.circle.id)}/members`, { method: "POST", json: { person_id: addId } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not seat");
    toast.success("Seated");
    setAddId("");
    await refreshAll();
  }
  async function removeMember(pid: string) {
    if (!detail) return;
    const r = await api(`/api/circles/${encodeURIComponent(detail.circle.id)}/members?person_id=${encodeURIComponent(pid)}`, { method: "DELETE" });
    if (!r.ok) return toast.error(r.data.error ?? "Could not remove");
    toast.success("Removed from the circle");
    await refreshAll();
  }
  async function mint() {
    if (!detail) return;
    const r = await api<{ invitation: Invitation }>(`/api/circles/${encodeURIComponent(detail.circle.id)}/invite`, { method: "POST", json: inviteFor.trim() ? { intended_for: inviteFor.trim() } : {} });
    if (!r.ok) return toast.error(r.data.error ?? "Could not invite");
    setMinted(r.data.invitation);
    setInviteFor("");
    await loadDetail(detail.circle.id);
  }
  async function revokeInvite(code: string) {
    const r = await api(`/api/identity/invitations?code=${encodeURIComponent(code)}`, { method: "DELETE" });
    if (!r.ok) return toast.error(r.data.error ?? "Could not revoke");
    if (detail) await loadDetail(detail.circle.id);
  }

  const openInvites = detail && Array.isArray(detail.invitations) ? detail.invitations : [];
  const memberIds = new Set(detail?.members.map((m) => m.person_id) ?? []);
  const isMember = detail?.members.some((m) => m.person_id === meId) ?? false;
  const held = detail?.ceremonies.filter((c) => c.type !== "closing") ?? [];

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(16rem,20rem)_1fr]">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <CardTitle className="text-base">Circles ({circles.length})</CardTitle>
          <Button variant="ghost" size="icon" onClick={() => loadList()} aria-label="Refresh circles"><RefreshCw className="h-4 w-4" /></Button>
        </CardHeader>
        <CardContent>
          <ul className="max-h-[32rem] space-y-1.5 overflow-y-auto pr-1">
            {circles.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => setSelectedId(c.id)} aria-pressed={selectedId === c.id} className={`w-full rounded-md border px-3 py-2 text-left text-sm transition-colors hover:bg-secondary ${selectedId === c.id ? "border-ring bg-secondary" : ""} ${c.active ? "" : "opacity-60"}`}>
                  <div className="truncate font-medium">{c.name}</div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><Users className="h-3 w-3" aria-hidden="true" />{c.members}{c.capacity ? `/${c.capacity}` : ""}{!c.active && <Badge variant="outline" className="ml-1">inactive</Badge>}</div>
                </button>
              </li>
            ))}
            {circles.length === 0 && <li className="text-sm text-muted-foreground">No circle yet.</li>}
          </ul>
        </CardContent>
      </Card>

      <Card>
        {!detail ? (
          <CardHeader><CardTitle className="text-base">{loading ? "Asking the wheel…" : "Pick a circle"}</CardTitle><CardDescription>Its overview, members, invitations and ceremonies appear here.</CardDescription></CardHeader>
        ) : (
          <>
            <CardHeader className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base">{detail.circle.name}</CardTitle>
                  <CardDescription>facilitator {detail.circle.facilitator_name ?? detail.circle.facilitator_id} · since {new Date(detail.circle.created_at).toLocaleDateString()}</CardDescription>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={() => navigator.clipboard?.writeText(detail.circle.id).then(() => toast.success("Id copied"), () => undefined)} aria-label="Copy circle id"><Copy className="h-4 w-4" /></Button>
                  {detail.can.manage && <Button variant="outline" size="sm" onClick={() => setActive(!detail.circle.active)}><Power className="mr-1.5 h-4 w-4" aria-hidden="true" />{detail.circle.active ? "Deactivate" : "Activate"}</Button>}
                  {detail.can.delete && <Button variant="destructive" size="sm" onClick={remove} aria-label="Delete circle"><Trash2 className="h-4 w-4" /></Button>}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="overview">
                <TabsList aria-label="Circle sections"><TabsTrigger value="overview">Overview</TabsTrigger><TabsTrigger value="members">Members ({detail.members.length})</TabsTrigger><TabsTrigger value="invitations">Invitations ({openInvites.length})</TabsTrigger><TabsTrigger value="ceremonies">Ceremonies ({held.length})</TabsTrigger></TabsList>

                <TabsContent value="overview" className="mt-4 space-y-4">
                  <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[["Kind", detail.circle.circle_type.replace("_", " ")], ["Capacity", `${detail.members.length}${detail.circle.capacity ? `/${detail.circle.capacity}` : ""}`], ["Visibility", detail.circle.is_public ? "Public" : "Private"], ["Status", detail.circle.active ? "Active" : "Inactive"]].map(([k, v]) => (
                      <div key={k} className="rounded-md bg-secondary/60 p-3"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-medium capitalize">{v}</dd></div>
                    ))}
                  </dl>
                  <p className="text-sm">{detail.circle.intention}</p>
                  {!isMember && <Button variant="secondary" onClick={joinAsAdmin}><LogIn className="mr-1.5 h-4 w-4" aria-hidden="true" />Join this circle (admin)</Button>}
                  {detail.can.manage && edit && (
                    <form onSubmit={(e) => { e.preventDefault(); void save(); }} className="space-y-3 rounded-md border p-3">
                      <h4 className="text-sm font-medium">Edit</h4>
                      <div className="space-y-1.5"><Label htmlFor="c-name">Name</Label><Input id="c-name" value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
                      <div className="space-y-1.5"><Label htmlFor="c-intention">Intention</Label><Textarea id="c-intention" rows={2} value={edit.intention} onChange={(e) => setEdit({ ...edit, intention: e.target.value })} /></div>
                      <div className="flex flex-wrap items-end gap-3">
                        <div className="space-y-1.5"><Label htmlFor="c-type">Kind</Label>
                          <Select value={edit.circle_type} onValueChange={(v) => setEdit({ ...edit, circle_type: v })}><SelectTrigger id="c-type" className="w-36"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ongoing">Ongoing</SelectItem><SelectItem value="seasonal">Seasonal</SelectItem><SelectItem value="one_time">One time</SelectItem></SelectContent></Select>
                        </div>
                        <div className="space-y-1.5"><Label htmlFor="c-capacity">Capacity</Label><Input id="c-capacity" type="number" min={1} className="w-28" value={edit.capacity} onChange={(e) => setEdit({ ...edit, capacity: e.target.value })} placeholder="none" /></div>
                        <div className="flex items-center gap-2 pb-2"><Switch id="c-public" checked={edit.is_public} onCheckedChange={(v) => setEdit({ ...edit, is_public: v })} /><Label htmlFor="c-public">Public</Label></div>
                        <Button type="submit" size="sm">Save</Button>
                      </div>
                    </form>
                  )}
                </TabsContent>

                <TabsContent value="members" className="mt-4 space-y-3">
                  <ul className="divide-y text-sm">
                    {detail.members.map((m) => (
                      <li key={m.person_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <span>{m.person?.name ?? m.person_id}{m.person?.email && <span className="text-xs text-muted-foreground"> · {m.person.email}</span>}</span>
                        <span className="flex items-center gap-2"><Badge variant={m.role === "facilitator" ? "default" : "secondary"}>{m.role}</Badge>{detail.can.manage && m.person_id !== detail.circle.facilitator_id && <Button variant="ghost" size="icon" onClick={() => removeMember(m.person_id)} aria-label={`Remove ${m.person?.name ?? m.person_id}`}><UserMinus className="h-4 w-4 text-red-700 dark:text-red-400" /></Button>}</span>
                      </li>
                    ))}
                  </ul>
                  {detail.can.manage && (
                    <div className="flex flex-wrap items-end gap-2">
                      <div className="min-w-[14rem] space-y-1.5"><Label htmlFor="c-add">Seat a person</Label>
                        <Select value={addId} onValueChange={setAddId}><SelectTrigger id="c-add"><SelectValue placeholder="Pick a person" /></SelectTrigger><SelectContent>{people.filter((p) => !memberIds.has(p.id)).map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
                      </div>
                      <Button onClick={addMember} disabled={!addId}><UserPlus className="mr-1.5 h-4 w-4" aria-hidden="true" />Seat</Button>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="invitations" className="mt-4 space-y-3">
                  {minted && <p className="rounded-md border border-amber-400/70 bg-amber-50 p-3 text-sm dark:bg-amber-950/30">New code, one use: <code className="font-mono text-base tracking-widest">{minted.code}</code></p>}
                  <ul className="divide-y text-sm">
                    {openInvites.map((i) => (
                      <li key={i.code} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <span><code className="font-mono tracking-wider">{i.code}</code> <Badge variant="secondary">{i.role}</Badge>{i.intended_for && <span className="text-xs text-muted-foreground"> for {i.intended_for}</span>}</span>
                        <span className="flex items-center gap-2 text-xs text-muted-foreground">{i.accepted_by.length}/{i.max_uses} used<Button variant="ghost" size="sm" onClick={() => revokeInvite(i.code)}>Revoke</Button></span>
                      </li>
                    ))}
                    {openInvites.length === 0 && <li className="py-2 text-muted-foreground">No open invitation.</li>}
                  </ul>
                  {detail.can.invite && (
                    <div className="flex flex-wrap items-end gap-2">
                      <div className="space-y-1.5"><Label htmlFor="c-invite-for">For (optional)</Label><Input id="c-invite-for" value={inviteFor} onChange={(e) => setInviteFor(e.target.value)} placeholder="a name or email" className="w-56" /></div>
                      <Button onClick={mint} variant="secondary">Mint a code</Button>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="ceremonies" className="mt-4">
                  <ul className="divide-y text-sm">
                    {held.map((c) => {
                      const closed = detail.ceremonies.some((x) => x.closes === c.id);
                      const ep = episodeNumberOf(c.episode_path);
                      return (
                        <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                          <Link href={`/ceremony/${encodeURIComponent(c.id)}`} className="capitalize underline-offset-4 hover:underline">{c.type.replace("_", " ")} · {c.direction}</Link>
                          <span className="flex items-center gap-2 text-xs text-muted-foreground">{new Date(c.timestamp).toLocaleDateString()}{ep && <Badge variant="outline">ep {ep}</Badge>}<Badge variant={closed ? "secondary" : "default"}>{closed ? "closed" : "open"}</Badge></span>
                        </li>
                      );
                    })}
                    {held.length === 0 && <li className="py-2 text-muted-foreground">No ceremony held yet.</li>}
                  </ul>
                </TabsContent>
              </Tabs>
            </CardContent>
          </>
        )}
      </Card>
    </div>
  );
}
