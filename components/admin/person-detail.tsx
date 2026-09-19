"use client";

/**
 * One person, for the admin to manage, not only to read: profile, role,
 * access, status, tokens, circles, and the deletion of someone with no
 * history. Every button lands on a route that writes an audit record.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Copy, KeyRound, Trash2, UserMinus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, relTime, ROLE_GLYPH, ROLE_LABELS, ROLES, type AuditRecord, type Circle, type PersonDetail as Detail, type Role } from "@/lib/community/client";

type Props = { personId: string | null; meId: string; refreshKey?: number; onToken: (name: string, token: string) => void; onChanged: () => void; onClosed?: () => void };

export function PersonDetail({ personId, meId, refreshKey, onToken, onChanged, onClosed }: Props) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState({ name: "", email: "" });
  const [label, setLabel] = useState("");
  const [seatIn, setSeatIn] = useState("");
  const [circles, setCircles] = useState<Circle[]>([]);
  const [activity, setActivity] = useState<AuditRecord[]>([]);
  const [armed, setArmed] = useState(false);

  const path = personId ? `/api/identity/people/${encodeURIComponent(personId)}` : null;

  const load = useCallback(async () => {
    if (!path) return setDetail(null);
    setLoading(true);
    const [r, a] = await Promise.all([api<Detail>(path), api<{ records: AuditRecord[] }>(`/api/identity/audit?actor=${encodeURIComponent(personId!)}&limit=6`)]);
    setLoading(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not read the person");
    setDetail(r.data);
    setProfile({ name: r.data.person.name, email: r.data.person.email ?? "" });
    setActivity(a.ok ? a.data.records : []);
    setArmed(false);
  }, [path, personId]);

  useEffect(() => { void load(); }, [load, refreshKey]);
  useEffect(() => {
    api<{ circles: Circle[] }>("/api/circles?all=1").then((r) => { if (r.ok) setCircles(r.data.circles); });
  }, [refreshKey]);

  async function patch(json: Record<string, unknown>, done: string) {
    if (!path) return;
    const r = await api(path, { method: "PATCH", json });
    if (!r.ok) return toast.error(r.data.error ?? "Could not change");
    toast.success(done);
    await load();
    onChanged();
  }
  async function issue(e: React.FormEvent) {
    e.preventDefault();
    if (!path || !detail) return;
    const r = await api<{ token: string }>(`${path}/tokens`, { method: "POST", json: { label: label.trim() || "issued by admin" } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not issue");
    onToken(detail.person.name, r.data.token);
    setLabel("");
    await load();
    onChanged();
  }
  async function revoke(tokenId?: string) {
    if (!path) return;
    const r = await api<{ count?: number }>(`${path}/tokens?${tokenId ? `id=${encodeURIComponent(tokenId)}` : "all=1"}`, { method: "DELETE" });
    if (!r.ok) return toast.error(r.data.error ?? "Could not revoke");
    toast.success(tokenId ? "Token revoked" : `${r.data.count ?? 0} token${r.data.count === 1 ? "" : "s"} revoked`);
    await load();
    onChanged();
  }
  async function seat() {
    if (!path || !seatIn) return;
    const r = await api(`${path}/circles`, { method: "POST", json: { circle_id: seatIn } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not seat");
    toast.success("Seated");
    setSeatIn("");
    await load();
    onChanged();
  }
  async function unseat(circleId: string) {
    if (!path) return;
    const r = await api(`${path}/circles?circle_id=${encodeURIComponent(circleId)}`, { method: "DELETE" });
    if (!r.ok) return toast.error(r.data.error ?? "Could not remove");
    toast.success("Removed from the circle");
    await load();
    onChanged();
  }
  async function remove() {
    if (!path || !detail) return;
    if (!armed) return setArmed(true);
    const r = await api(path, { method: "DELETE" });
    if (!r.ok) { setArmed(false); return toast.error(r.data.error ?? "Could not delete"); }
    toast.success(`${detail.person.name} is no longer on the wheel`);
    setDetail(null);
    onChanged();
    onClosed?.();
  }

  if (!personId) {
    return (
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Pick a person</CardTitle><CardDescription>Their profile, role, access, tokens and circles are managed here.</CardDescription></CardHeader>
      </Card>
    );
  }
  if (!detail) {
    return <Card><CardHeader className="pb-2"><CardTitle className="text-base">{loading ? "Asking the wheel…" : "Nobody selected"}</CardTitle></CardHeader></Card>;
  }

  const { person, tokens, circles: seated } = detail;
  const self = person.id === meId;
  const seatedIds = new Set(seated.map((c) => c.circle_id));
  const live = tokens.filter((t) => !t.revoked_at);
  const openCircles = circles.filter((c) => c.active && !seatedIds.has(c.id));

  return (
    <Card data-person-detail={person.id}>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base">{person.name}{self && <span className="ml-1 text-xs font-normal text-muted-foreground">(you)</span>}</CardTitle>
            <CardDescription className="flex flex-wrap items-center gap-1.5 pt-1">
              <Badge variant="secondary">{ROLE_GLYPH[person.role]} {ROLE_LABELS[person.role]}</Badge>
              <Badge variant="outline" className={person.status === "active" ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}>{person.status === "active" ? "Active" : "Deactivated"}</Badge>
              <Badge variant="outline" className={person.api_access ? "text-sky-700 dark:text-sky-400" : "text-muted-foreground"}>{person.api_access ? "API access" : "No API access"}</Badge>
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigator.clipboard?.writeText(person.id).then(() => toast.success("Id copied"), () => undefined)} aria-label="Copy person id"><Copy className="h-4 w-4" /></Button>
        </div>
        <p className="text-xs"><code className="text-muted-foreground">{person.id}</code> · since {new Date(person.created_at).toLocaleDateString()}</p>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <form onSubmit={(e) => { e.preventDefault(); void patch({ name: profile.name, email: profile.email }, "Profile saved"); }} className="space-y-2">
          <div className="space-y-1.5"><Label htmlFor="pd-name">Name</Label><Input id="pd-name" required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="pd-email">Email</Label><Input id="pd-email" type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} placeholder="none" /></div>
          <Button type="submit" size="sm" variant="secondary" disabled={profile.name === person.name && profile.email === (person.email ?? "")}>Save profile</Button>
        </form>

        <div className="space-y-1.5">
          <Label htmlFor="pd-role">Role</Label>
          <Select value={person.role} onValueChange={(v) => patch({ role: v }, `${person.name} is now ${ROLE_LABELS[v as Role]}`)} disabled={self}>
            <SelectTrigger id="pd-role"><SelectValue /></SelectTrigger>
            <SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_GLYPH[r]} {ROLE_LABELS[r]}</SelectItem>)}</SelectContent>
          </Select>
          {self && <p className="text-xs text-muted-foreground">Your own role is changed by another admin.</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
          <div className="flex items-center gap-2"><Switch id="pd-api" checked={person.api_access} onCheckedChange={(v) => patch({ api_access: v }, v ? `${person.name} may issue their own tokens` : `${person.name} can no longer issue tokens`)} /><Label htmlFor="pd-api">May issue their own tokens</Label></div>
          {person.status === "active" ? (
            <Button variant="outline" size="sm" className="text-red-700 dark:text-red-400" disabled={self} onClick={() => patch({ status: "deactivated" }, `${person.name} deactivated; their tokens are revoked`)}>Deactivate</Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => patch({ status: "active" }, `${person.name} reactivated`)}>Reactivate</Button>
          )}
        </div>

        <section>
          <h3 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Tokens ({live.length} live)</h3>
          <ul className="divide-y">
            {tokens.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                <span className={`truncate ${t.revoked_at ? "text-muted-foreground line-through" : ""}`}>{t.label}</span>
                <span className="text-xs text-muted-foreground">{t.revoked_at ? "revoked" : `used ${relTime(t.last_used_at)}`}</span>
                {!t.revoked_at && <Button size="sm" variant="ghost" onClick={() => revoke(t.id)}>Revoke</Button>}
              </li>
            ))}
            {tokens.length === 0 && <li className="py-1.5 text-muted-foreground">No tokens.</li>}
          </ul>
          <form onSubmit={issue} className="mt-2 flex flex-wrap items-end gap-2">
            <div className="min-w-[10rem] flex-1 space-y-1.5"><Label htmlFor="pd-label">Issue a token</Label><Input id="pd-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="label, e.g. laptop" disabled={person.status !== "active"} /></div>
            <Button type="submit" size="sm" disabled={person.status !== "active"}><KeyRound className="mr-1.5 h-4 w-4" aria-hidden="true" />Issue</Button>
            {live.length > 0 && <Button type="button" size="sm" variant="outline" onClick={() => revoke()}>Revoke all</Button>}
          </form>
        </section>

        <section>
          <h3 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Circles</h3>
          <ul className="divide-y">
            {seated.map((c) => (
              <li key={c.circle_id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                <span><Link href={`/circles/${encodeURIComponent(c.circle_id)}`} className="underline-offset-4 hover:underline">{c.name}</Link> <Badge variant={c.role === "facilitator" ? "default" : "secondary"}>{c.role}</Badge></span>
                {c.role !== "facilitator" && <Button size="sm" variant="ghost" onClick={() => unseat(c.circle_id)} aria-label={`Remove from ${c.name}`}><UserMinus className="h-4 w-4 text-red-700 dark:text-red-400" /></Button>}
              </li>
            ))}
            {seated.length === 0 && <li className="py-1.5 text-muted-foreground">In no circle.</li>}
          </ul>
          {person.status === "active" && (
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <div className="min-w-[10rem] flex-1 space-y-1.5"><Label htmlFor="pd-seat">Seat in a circle</Label>
                <Select value={seatIn} onValueChange={setSeatIn}><SelectTrigger id="pd-seat"><SelectValue placeholder="Pick a circle" /></SelectTrigger><SelectContent>{openCircles.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}{openCircles.length === 0 && <SelectItem value="__none" disabled>No other active circle</SelectItem>}</SelectContent></Select>
              </div>
              <Button size="sm" onClick={seat} disabled={!seatIn}><UserPlus className="mr-1.5 h-4 w-4" aria-hidden="true" />Seat</Button>
            </div>
          )}
        </section>

        {activity.length > 0 && (
          <section>
            <h3 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Recent activity</h3>
            <ul className="space-y-0.5 text-xs text-muted-foreground">{activity.map((a) => <li key={a.id}><code>{a.action}</code> · {relTime(a.at)}</li>)}</ul>
          </section>
        )}

        {!self && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <p className="text-xs text-muted-foreground">{seated.length > 0 ? "Remove them from their circles before deleting. Anyone who took part in ceremony is deactivated instead." : "Deleting removes a person who never took part. Their record, if any, keeps its author, so the wheel refuses when there is one."}</p>
            <Button variant={armed ? "destructive" : "outline"} size="sm" disabled={seated.length > 0} onClick={remove}><Trash2 className="mr-1.5 h-4 w-4" aria-hidden="true" />{armed ? "Really delete" : "Delete person"}</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
