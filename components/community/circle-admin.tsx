"use client";

/**
 * The pieces that manage one circle, shared by the circle's own page (its
 * facilitator) and the admin's circle manager: the edit form, the members
 * (seat, remove, hand over, leave), and the invitation codes (mint, revoke).
 * Each one calls the circle routes and reports through `onChanged`.
 */

import Link from "next/link";
import { useState } from "react";
import { Copy, Crown, LogOut, QrCode, Save, Send, UserMinus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DeliveryChoice, MintedInvitation } from "@/components/community/invitation-delivery";
import { api, CIRCLE_TYPES, type CircleView, type Minted, type Person } from "@/lib/community/client";

type Changed = () => void | Promise<void>;
const circlePath = (id: string) => `/api/circles/${encodeURIComponent(id)}`;

/** Name, intention, kind, capacity, visibility. PATCHes the circle. */
export function CircleEditForm({ circle, onSaved, idPrefix = "c" }: { circle: CircleView["circle"]; onSaved: Changed; idPrefix?: string }) {
  const [edit, setEdit] = useState({ name: circle.name, intention: circle.intention, capacity: circle.capacity?.toString() ?? "", circle_type: circle.circle_type, is_public: circle.is_public });
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api(circlePath(circle.id), { method: "PATCH", json: { name: edit.name, intention: edit.intention, circle_type: edit.circle_type, is_public: edit.is_public, capacity: edit.capacity ? Number(edit.capacity) : null } });
    setBusy(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not save");
    toast.success("Circle saved");
    await onSaved();
  }
  return (
    <form onSubmit={save} className="space-y-3 rounded-md border p-3">
      <h4 className="text-sm font-medium">Edit the circle</h4>
      <div className="space-y-1.5"><Label htmlFor={`${idPrefix}-name`}>Name</Label><Input id={`${idPrefix}-name`} required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
      <div className="space-y-1.5"><Label htmlFor={`${idPrefix}-intention`}>Intention</Label><Textarea id={`${idPrefix}-intention`} required rows={2} value={edit.intention} onChange={(e) => setEdit({ ...edit, intention: e.target.value })} /></div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5"><Label htmlFor={`${idPrefix}-type`}>Kind</Label>
          <Select value={edit.circle_type} onValueChange={(v) => setEdit({ ...edit, circle_type: v as typeof edit.circle_type })}><SelectTrigger id={`${idPrefix}-type`} className="w-36"><SelectValue /></SelectTrigger><SelectContent>{CIRCLE_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent></Select>
        </div>
        <div className="space-y-1.5"><Label htmlFor={`${idPrefix}-capacity`}>Capacity</Label><Input id={`${idPrefix}-capacity`} type="number" min={1} className="w-28" value={edit.capacity} onChange={(e) => setEdit({ ...edit, capacity: e.target.value })} placeholder="none" /></div>
        <div className="flex items-center gap-2 pb-2"><Switch id={`${idPrefix}-public`} checked={edit.is_public} onCheckedChange={(v) => setEdit({ ...edit, is_public: v })} /><Label htmlFor={`${idPrefix}-public`}>Public</Label></div>
        <Button type="submit" size="sm" disabled={busy}><Save aria-hidden className="mr-1.5 h-4 w-4" />{busy ? "Saving…" : "Save"}</Button>
      </div>
    </form>
  );
}

/**
 * The members. A manager removes, seats (when given a people directory) and
 * hands the circle over; a member who is not the facilitator may leave.
 */
export function CircleMembers({ view, meId, people, onChanged, idPrefix = "c" }: { view: CircleView; meId: string; people?: Person[]; onChanged: Changed; idPrefix?: string }) {
  const { circle, members, can } = view;
  const [addId, setAddId] = useState("");
  const [handTo, setHandTo] = useState("");
  const memberIds = new Set(members.map((m) => m.person_id));
  const candidates = (people ?? []).filter((p) => !memberIds.has(p.id) && p.status === "active");
  const heirs = members.filter((m) => m.person_id !== circle.facilitator_id);

  async function remove(pid: string, self: boolean) {
    const r = await api(`${circlePath(circle.id)}/members?person_id=${encodeURIComponent(pid)}`, { method: "DELETE" });
    if (!r.ok) return toast.error(r.data.error ?? "Could not remove");
    toast.success(self ? "You left the circle" : "Removed from the circle");
    await onChanged();
  }
  async function seat() {
    if (!addId) return;
    const r = await api(`${circlePath(circle.id)}/members`, { method: "POST", json: { person_id: addId } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not seat");
    toast.success("Seated");
    setAddId("");
    await onChanged();
  }
  async function handOver() {
    if (!handTo) return;
    const r = await api(circlePath(circle.id), { method: "PATCH", json: { facilitator_id: handTo } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not hand over");
    toast.success("The circle has a new facilitator");
    setHandTo("");
    await onChanged();
  }

  return (
    <div className="space-y-3">
      <ul className="divide-y text-sm">
        {members.map((m) => {
          const facilitator = m.person_id === circle.facilitator_id || m.role === "facilitator";
          return (
            <li key={m.person_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><Link href={`/people/${encodeURIComponent(m.person_id)}`} className="underline underline-offset-4" title={`${m.person?.name ?? m.person_id}: their page`}>{m.person?.name ?? m.person_id}</Link>{m.person_id === meId && <span className="text-xs text-muted-foreground"> (you)</span>}{can.manage && m.person?.email && <span className="text-xs text-muted-foreground"> · {m.person.email}</span>}</span>
              <span className="flex items-center gap-2 text-xs text-muted-foreground">
                <Badge variant={facilitator ? "default" : "secondary"}>{facilitator ? "facilitator" : "member"}</Badge>
                since {new Date(m.since).toLocaleDateString()}
                {can.manage && !facilitator && <Button variant="ghost" size="icon" onClick={() => remove(m.person_id, m.person_id === meId)} aria-label={`Remove ${m.person?.name ?? m.person_id}`}><UserMinus className="h-4 w-4 text-red-700 dark:text-red-400" /></Button>}
              </span>
            </li>
          );
        })}
        {members.length === 0 && <li className="py-2 text-muted-foreground">Nobody is seated.</li>}
      </ul>
      {can.manage && people && (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[14rem] space-y-1.5"><Label htmlFor={`${idPrefix}-add`}>Seat a person</Label>
            <Select value={addId} onValueChange={setAddId}><SelectTrigger id={`${idPrefix}-add`}><SelectValue placeholder="Pick a person" /></SelectTrigger><SelectContent>{candidates.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}{candidates.length === 0 && <SelectItem value="__none" disabled>Everyone active is already seated</SelectItem>}</SelectContent></Select>
          </div>
          <Button onClick={seat} disabled={!addId}><UserPlus className="mr-1.5 h-4 w-4" aria-hidden="true" />Seat</Button>
        </div>
      )}
      {can.manage && heirs.length > 0 && (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-[14rem] space-y-1.5"><Label htmlFor={`${idPrefix}-hand`}>Hand the circle to</Label>
            <Select value={handTo} onValueChange={setHandTo}><SelectTrigger id={`${idPrefix}-hand`}><SelectValue placeholder="Pick a member" /></SelectTrigger><SelectContent>{heirs.map((m) => <SelectItem key={m.person_id} value={m.person_id}>{m.person?.name ?? m.person_id}</SelectItem>)}</SelectContent></Select>
          </div>
          <Button variant="secondary" onClick={handOver} disabled={!handTo}><Crown className="mr-1.5 h-4 w-4" aria-hidden="true" />Hand over</Button>
        </div>
      )}
      {can.leave && (
        <Button variant="outline" size="sm" onClick={() => remove(meId, true)}><LogOut className="mr-1.5 h-4 w-4" aria-hidden="true" />Leave the circle</Button>
      )}
    </div>
  );
}

/**
 * The open codes (facilitator view) with revoke, and a mint form with role,
 * uses, expiry, who it is for, and how it reaches them: by email (default) or
 * a QR code scanned on this screen. A code lives 96 hours unless told otherwise.
 */
export function CircleInvitations({ view, onChanged, idPrefix = "c" }: { view: CircleView; onChanged: Changed; idPrefix?: string }) {
  const { circle, can, invitations } = view;
  const open = Array.isArray(invitations) ? invitations : null;
  const [minted, setMinted] = useState<{ minted: Minted; qr: boolean } | null>(null);
  const [form, setForm] = useState({ role: "member", max_uses: "1", hours: "96", intended_for: "", email: "", delivery: "email" });
  const [busy, setBusy] = useState(false);

  async function mint(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const json: Record<string, unknown> = { role: form.role };
    if (form.max_uses && Number(form.max_uses) > 0) json.max_uses = Number(form.max_uses);
    if (form.hours && Number(form.hours) > 0) json.expires_at = new Date(Date.now() + Number(form.hours) * 3600000).toISOString();
    if (form.intended_for.trim()) json.intended_for = form.intended_for.trim();
    if (form.delivery === "email") json.send_to = form.email.trim();
    const r = await api<Minted>(`${circlePath(circle.id)}/invite`, { method: "POST", json });
    setBusy(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not mint");
    setMinted({ minted: r.data, qr: form.delivery === "qr" });
    setForm({ ...form, intended_for: "", email: "" });
    await onChanged();
  }
  async function revoke(code: string) {
    const r = await api(`${circlePath(circle.id)}/invite?code=${encodeURIComponent(code)}`, { method: "DELETE" });
    if (!r.ok) return toast.error(r.data.error ?? "Could not revoke");
    toast.success(`${code} revoked`);
    if (minted?.minted.invitation.code === code) setMinted(null);
    await onChanged();
  }
  const copy = (code: string) => navigator.clipboard?.writeText(code).then(() => toast.success("Copied"), () => undefined);

  return (
    <div className="space-y-3">
      {minted && <MintedInvitation minted={minted.minted} showQr={minted.qr} />}
      {open ? (
        <ul className="divide-y text-sm">
          {open.map((i) => (
            <li key={i.code} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><code className="font-mono tracking-wider">{i.code}</code> <Badge variant="secondary">{i.role}</Badge>{(i.intended_for || i.intended_email) && <span className="text-xs text-muted-foreground"> for {[i.intended_for, i.intended_email].filter(Boolean).join(" · ")}</span>}{i.expires_at && <span className="text-xs text-muted-foreground"> · until {new Date(i.expires_at).toLocaleDateString()}</span>}</span>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">{i.accepted_by.length}/{i.max_uses} used<Button variant="ghost" size="sm" onClick={() => copy(i.code)} aria-label={`Copy ${i.code}`}><Copy className="h-3.5 w-3.5" /></Button>{can.manage && <Button variant="ghost" size="sm" onClick={() => revoke(i.code)}>Revoke</Button>}</span>
            </li>
          ))}
          {open.length === 0 && <li className="py-2 text-muted-foreground">No open invitation.</li>}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">{(invitations as { open: number }).open} open invitation{(invitations as { open: number }).open === 1 ? "" : "s"}.</p>
      )}
      {can.invite && (
        <form onSubmit={mint} className="space-y-3">
          <DeliveryChoice value={form.delivery} onChange={(v) => setForm({ ...form, delivery: v })} idPrefix={idPrefix} />
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1.5"><Label htmlFor={`${idPrefix}-inv-role`}>Seat as</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}><SelectTrigger id={`${idPrefix}-inv-role`} className="w-36"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="member">Member</SelectItem>{can.manage && <SelectItem value="facilitator">Facilitator</SelectItem>}</SelectContent></Select>
            </div>
            <div className="space-y-1.5"><Label htmlFor={`${idPrefix}-inv-uses`}>Uses</Label><Input id={`${idPrefix}-inv-uses`} type="number" min={1} className="w-20" value={form.max_uses} onChange={(e) => setForm({ ...form, max_uses: e.target.value })} /></div>
            <div className="space-y-1.5"><Label htmlFor={`${idPrefix}-inv-hours`}>Expires in hours</Label><Input id={`${idPrefix}-inv-hours`} type="number" min={1} className="w-28" value={form.hours} onChange={(e) => setForm({ ...form, hours: e.target.value })} placeholder="96" /></div>
            <div className="space-y-1.5"><Label htmlFor={`${idPrefix}-inv-for`}>Name (optional)</Label><Input id={`${idPrefix}-inv-for`} value={form.intended_for} onChange={(e) => setForm({ ...form, intended_for: e.target.value })} className="w-44" /></div>
            {form.delivery === "email" && <div className="space-y-1.5"><Label htmlFor={`${idPrefix}-inv-email`}>Email</Label><Input id={`${idPrefix}-inv-email`} type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-56" /></div>}
            <Button type="submit" variant="secondary" disabled={busy}>{form.delivery === "email" ? <Send aria-hidden className="mr-1.5 h-4 w-4" /> : <QrCode aria-hidden className="mr-1.5 h-4 w-4" />}{busy ? "Minting…" : form.delivery === "email" ? "Mint and send" : "Mint and show"}</Button>
          </div>
        </form>
      )}
    </div>
  );
}
