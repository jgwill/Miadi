"use client";

/**
 * One person, for the admin to manage, not only to read: profile, role,
 * access, status, tokens, circles, and the deletion of someone with no
 * history. Every button lands on a route that writes an audit record.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bot, Copy, KeyRound, Trash2, UserMinus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OutputLanguageSelect } from "@/components/community/output-language-select";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TokenDialog } from "@/components/community/token-dialog";
import { agentKindLabel, api, relTime, ROLE_GLYPH, ROLE_LABELS, ROLES, type AuditRecord, type Circle, type PersonDetail as Detail, type Role } from "@/lib/community/client";
import { EPISODE_HOLDINGS_PERMISSION, PERMISSION_CATALOG, mayGive, permissionTitle, roleCarries, type PermissionEntry } from "@/lib/community/permissions";

type Props = { personId: string | null; meId: string; /** What the one looking holds (`/api/identity/me`). */ myPermissions: readonly string[]; refreshKey?: number; onChanged: () => void; onClosed?: () => void };

/** Additional permissions outside what episodes hold, then the one for all of it, then each kind (jgwill/Miadi#830). */
const OWN_PERMISSIONS = PERMISSION_CATALOG.filter((perm) => perm.group !== "episode");
const ALL_HOLDINGS = PERMISSION_CATALOG.find((perm) => perm.id === EPISODE_HOLDINGS_PERMISSION)!;
const HOLDING_KINDS = PERMISSION_CATALOG.filter((perm) => perm.group === "episode" && perm.id !== EPISODE_HOLDINGS_PERMISSION);

export function PersonDetail({ personId, meId, myPermissions, refreshKey, onChanged, onClosed }: Props) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState({ name: "", email: "", github_handle: "", output_language: "" });
  const [issuing, setIssuing] = useState(false);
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
    setProfile({ name: r.data.person.name, email: r.data.person.email ?? "", github_handle: r.data.person.github_handle ?? "", output_language: r.data.person.output_language ?? "" });
    setActivity(a.ok ? a.data.records : []);
    setArmed(false);
  }, [path, personId]);

  useEffect(() => { void load(); }, [load, refreshKey]);
  useEffect(() => {
    api<{ circles: Circle[] }>("/api/circles?all=1").then((r) => { if (r.ok) setCircles(r.data.circles); });
  }, [refreshKey]);

  async function patch(json: Record<string, unknown>, done: string) {
    if (!path) return;
    const r = await api<{ answers_for_agents?: { id: string; name: string }[] }>(path, { method: "PATCH", json });
    if (!r.ok) return toast.error(r.data.error ?? "Could not change");
    toast.success(done);
    // A deactivated person's agents keep their own tokens; the answer names those the person answers for (Episode 580, phase 2).
    // The panel keeps the list under the person's status, each agent a link, so the notice may go.
    const agents = r.data.answers_for_agents ?? [];
    if (agents.length) toast.warning(`${detail?.person.name ?? "This person"} answers for ${agents.map((a) => a.name).join(", ")}`, { description: `${agents.length === 1 ? "It keeps" : "Each keeps"} its own token and no longer sees this person's circles. ${agents.length === 1 ? "It stays" : "They stay"} listed under this person's status.`, duration: 20000 });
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

  const { person, kind, tokens, circles: seated } = detail;
  const self = person.id === meId;
  const seatedIds = new Set(seated.map((c) => c.circle_id));
  const live = tokens.filter((t) => !t.revoked_at);
  const grants = person.grants ?? [];
  const rolePerms = person.role_permissions ?? [];
  const openCircles = circles.filter((c) => c.active && !seatedIds.has(c.id));

  /** One permission's switch. Held through the role, or through `coveredBy` when that is given, it is on and cannot be turned off here. */
  function grantRow(perm: PermissionEntry, coveredBy?: PermissionEntry) {
    const byRole = roleCarries(rolePerms, perm.id);
    const given = grants.includes(perm.id);
    const covered = !byRole && !given && coveredBy !== undefined && grants.includes(coveredBy.id);
    const locked = !mayGive(myPermissions, perm.id);
    const next = given ? grants.filter((g) => g !== perm.id) : [...grants, perm.id];
    return (
      <li key={perm.id} className="flex items-start gap-2">
        <Switch id={`pd-grant-${perm.id}`} checked={byRole || given || covered} disabled={byRole || covered || locked} onCheckedChange={() => patch({ grants: next }, given ? `${person.name} no longer has "${permissionTitle(perm)}"` : `${person.name} may now: ${permissionTitle(perm)}`)} />
        <div className="leading-tight">
          <Label htmlFor={`pd-grant-${perm.id}`}>{perm.label}{byRole && <span className="ml-1 text-xs font-normal text-muted-foreground">({perm.named ? "first holder" : "from role"})</span>}{!byRole && locked && <span className="ml-1 text-xs font-normal text-muted-foreground">(set by a skills admin)</span>}{covered && <span className="ml-1 text-xs font-normal text-muted-foreground">(with full management)</span>}{perm.reserved && <span className="ml-1 text-xs font-normal text-muted-foreground">(feature not built yet)</span>}</Label>
          <p className="text-xs text-muted-foreground">{perm.description}</p>
        </div>
      </li>
    );
  }

  return (
    <Card data-person-detail={person.id}>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="text-base">{person.name}{self && <span className="ml-1 text-xs font-normal text-muted-foreground">(you)</span>}</CardTitle>
            {kind && <p className="miadi-facts break-words font-mono text-xs text-muted-foreground">{agentKindLabel(kind)}</p>}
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
        <form onSubmit={(e) => { e.preventDefault(); void patch({ name: profile.name, email: profile.email, github_handle: profile.github_handle.trim(), output_language: profile.output_language || null }, "Profile saved"); }} className="space-y-2">
          <div className="space-y-1.5"><Label htmlFor="pd-name">Name</Label><Input id="pd-name" required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="pd-email">Email</Label><Input id="pd-email" type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} placeholder="none" /></div>
          <div className="space-y-1.5"><Label htmlFor="pd-github">GitHub handle</Label><Input id="pd-github" value={profile.github_handle} onChange={(e) => setProfile({ ...profile, github_handle: e.target.value })} placeholder="none" autoComplete="off" spellCheck={false} className="font-mono" /></div>
          <div className="space-y-1.5"><Label htmlFor="pd-language">The circles&apos; memory answers {person.being === "agent" ? "this agent" : "them"} in</Label><OutputLanguageSelect id="pd-language" value={profile.output_language} onChange={(v) => setProfile({ ...profile, output_language: v })} /></div>
          <p className="text-xs"><span className="text-muted-foreground">Local accounts:</span> <span className="font-mono">{person.local_accounts?.length ? person.local_accounts.map((a) => `${a.user}@${a.host}`).join(", ") : "none"}</span></p>
          <Button type="submit" size="sm" variant="secondary" disabled={profile.name === person.name && profile.email === (person.email ?? "") && profile.github_handle.trim() === (person.github_handle ?? "") && profile.output_language === (person.output_language ?? "")}>Save profile</Button>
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

        {/* The agents this person answers for: what to weigh before deactivating them, and what is left to decide after (Episode 580, phase 2). */}
        {(detail.answers_for_agents?.length ?? 0) > 0 && (
          <div className="space-y-1.5 rounded-md border p-3 text-sm">
            <p className="font-medium">Answers for</p>
            <ul className="flex flex-col">
              {detail.answers_for_agents!.map((a) => (
                <li key={a.id}><Link href={`/people/${encodeURIComponent(a.id)}`} className="miadi-press -mx-1 inline-flex min-h-[34px] items-center gap-2 rounded-md px-1 underline underline-offset-4" title={`${a.name}: its page`}><Bot aria-hidden size={16} strokeWidth={1.9} className="text-muted-foreground" style={{ flex: "0 0 auto" }} />{a.name}</Link></li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">{person.status === "deactivated" ? `${person.name} is deactivated: ${detail.answers_for_agents!.length === 1 ? "it keeps" : "each of these keeps"} its own token and no longer sees their circles.` : "Whoever answers for an agent generates its tokens."}</p>
          </div>
        )}

        {/* Additional permissions: given to this person alone, on top of their role (lib/community/permissions.ts). */}
        <details className="rounded-md border p-3" data-additional-permissions>
          <summary className="cursor-pointer text-sm font-medium">Additional permissions{grants.length > 0 && <span className="ml-1 text-xs font-normal text-muted-foreground">({grants.length} given)</span>}</summary>
          <p className="pt-1 text-xs text-muted-foreground">On top of the {ROLE_LABELS[person.role]} role, for {person.name} only. Managing people stays with admins.</p>
          <ul className="mt-2 space-y-2">
            {grantRow(ALL_HOLDINGS)}
            <li>
              <p className="text-xs font-medium text-muted-foreground">What episodes hold, one kind at a time</p>
              <ul className="mt-1.5 space-y-2 border-l pl-3">{HOLDING_KINDS.map((perm) => grantRow(perm, ALL_HOLDINGS))}</ul>
            </li>
            {OWN_PERMISSIONS.map((perm) => grantRow(perm))}
          </ul>
        </details>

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
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" onClick={() => setIssuing(true)} disabled={person.status !== "active"}><KeyRound className="mr-1.5 h-4 w-4" aria-hidden="true" />Issue a token</Button>
            {live.length > 0 && <Button type="button" size="sm" variant="outline" onClick={() => revoke()}>Revoke all</Button>}
          </div>
          <TokenDialog
            open={issuing}
            onOpenChange={setIssuing}
            title={`Token for ${person.name}`}
            description="Name it after where they will use it. Hand the token over; the record says you issued it."
            endpoint={`${path}/tokens`}
            onIssued={() => { void load(); onChanged(); }}
          />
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
