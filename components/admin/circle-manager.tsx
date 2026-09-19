"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Copy, LogIn, Plus, Power, RefreshCw, Trash2, Users } from "lucide-react";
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
import { CircleEditForm, CircleInvitations, CircleMembers } from "@/components/community/circle-admin";
import { api, CIRCLE_TYPES, episodeNumberOf, type Circle, type CircleView, type Person } from "@/lib/community/client";

/** STPB's admin-circle-manager on the wheel: the list, a new-circle form, and one circle's overview, members, invitations and ceremonies. */
export function CircleManager({ meId, refreshKey, onChanged }: { meId: string; refreshKey?: number; onChanged?: () => void }) {
  const [circles, setCircles] = useState<Circle[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CircleView | null>(null);
  const [loading, setLoading] = useState(false);
  const [people, setPeople] = useState<Person[]>([]);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState({ name: "", intention: "", circle_type: "ongoing", capacity: "", is_public: false, facilitator_id: meId });
  const [busy, setBusy] = useState(false);

  const loadList = useCallback(async () => {
    const r = await api<{ circles: Circle[] }>("/api/circles?all=1");
    if (r.ok) setCircles(r.data.circles);
  }, []);
  const loadDetail = useCallback(async (id: string) => {
    setLoading(true);
    const r = await api<CircleView>(`/api/circles/${encodeURIComponent(id)}`);
    setLoading(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not read the circle");
    setDetail(r.data);
  }, []);

  useEffect(() => { void loadList(); }, [loadList, refreshKey]);
  useEffect(() => { if (selectedId) void loadDetail(selectedId); }, [selectedId, loadDetail]);
  useEffect(() => {
    api<{ people: Person[] }>("/api/identity/people?status=active&limit=1000").then((r) => { if (r.ok) setPeople(r.data.people); });
  }, [refreshKey]);

  async function refreshAll() { await loadList(); if (selectedId) await loadDetail(selectedId); onChanged?.(); }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const json: Record<string, unknown> = { name: draft.name, intention: draft.intention, circle_type: draft.circle_type, is_public: draft.is_public, facilitator_id: draft.facilitator_id };
    if (draft.capacity) json.capacity = Number(draft.capacity);
    const r = await api<{ circle: { id: string } }>("/api/circles", { method: "POST", json });
    setBusy(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not open the circle");
    toast.success("Circle opened");
    setDraft({ name: "", intention: "", circle_type: "ongoing", capacity: "", is_public: false, facilitator_id: meId });
    setCreating(false);
    setSelectedId(r.data.circle.id);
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

  const openInvites = detail && Array.isArray(detail.invitations) ? detail.invitations : [];
  const isMember = detail?.members.some((m) => m.person_id === meId) ?? false;
  const held = detail?.ceremonies.filter((c) => c.type !== "closing") ?? [];

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(16rem,20rem)_1fr]">
      <div className="space-y-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-base">Circles ({circles.length})</CardTitle>
            <span className="flex gap-1">
              <Button variant="ghost" size="icon" onClick={() => loadList()} aria-label="Refresh circles"><RefreshCw className="h-4 w-4" /></Button>
              <Button variant={creating ? "secondary" : "ghost"} size="icon" onClick={() => setCreating((v) => !v)} aria-label="New circle" aria-pressed={creating}><Plus className="h-4 w-4" /></Button>
            </span>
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
        {creating && (
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">New circle</CardTitle><CardDescription>Opened for its facilitator, who takes the first seat.</CardDescription></CardHeader>
            <CardContent>
              <form onSubmit={create} className="space-y-3">
                <div className="space-y-1.5"><Label htmlFor="nc-name">Name</Label><Input id="nc-name" required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
                <div className="space-y-1.5"><Label htmlFor="nc-intention">Intention</Label><Textarea id="nc-intention" required rows={2} value={draft.intention} onChange={(e) => setDraft({ ...draft, intention: e.target.value })} /></div>
                <div className="space-y-1.5"><Label htmlFor="nc-facilitator">Facilitator</Label>
                  <Select value={draft.facilitator_id} onValueChange={(v) => setDraft({ ...draft, facilitator_id: v })}><SelectTrigger id="nc-facilitator"><SelectValue placeholder="Pick a person" /></SelectTrigger><SelectContent>{people.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}{p.id === meId ? " (you)" : ""}</SelectItem>)}</SelectContent></Select>
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <div className="space-y-1.5"><Label htmlFor="nc-type">Kind</Label>
                    <Select value={draft.circle_type} onValueChange={(v) => setDraft({ ...draft, circle_type: v })}><SelectTrigger id="nc-type" className="w-32"><SelectValue /></SelectTrigger><SelectContent>{CIRCLE_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent></Select>
                  </div>
                  <div className="space-y-1.5"><Label htmlFor="nc-capacity">Capacity</Label><Input id="nc-capacity" type="number" min={1} className="w-24" value={draft.capacity} onChange={(e) => setDraft({ ...draft, capacity: e.target.value })} placeholder="none" /></div>
                  <div className="flex items-center gap-2 pb-2"><Switch id="nc-public" checked={draft.is_public} onCheckedChange={(v) => setDraft({ ...draft, is_public: v })} /><Label htmlFor="nc-public">Public</Label></div>
                </div>
                <Button type="submit" className="w-full" disabled={busy || !draft.facilitator_id}>{busy ? "Opening…" : "Open the circle"}</Button>
              </form>
            </CardContent>
          </Card>
        )}
      </div>

      <Card>
        {!detail ? (
          <CardHeader><CardTitle className="text-base">{loading ? "Asking the wheel…" : "Pick a circle"}</CardTitle><CardDescription>Its overview, members, invitations and ceremonies are managed here.</CardDescription></CardHeader>
        ) : (
          <>
            <CardHeader className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base"><Link href={`/circles/${encodeURIComponent(detail.circle.id)}`} className="underline-offset-4 hover:underline">{detail.circle.name}</Link></CardTitle>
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
                  {detail.can.manage && <CircleEditForm key={detail.circle.updated_at ?? detail.circle.id} circle={detail.circle} onSaved={refreshAll} idPrefix="cm" />}
                </TabsContent>

                <TabsContent value="members" className="mt-4">
                  <CircleMembers view={detail} meId={meId} people={people} onChanged={refreshAll} idPrefix="cm" />
                </TabsContent>

                <TabsContent value="invitations" className="mt-4">
                  <CircleInvitations view={detail} onChanged={refreshAll} idPrefix="cm" />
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
