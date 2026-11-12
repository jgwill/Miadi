"use client";

/**
 * Research Participant seats and their grants (jgwill/Miadi#976,
 * rispecs/research-participant/participant-seat.spec.md, "Screens").
 *
 * On /me: the seats a person answers for, each grant on its row, and Revoke,
 * which unfolds what it will do under the row before it does it. In
 * /admin → Seats (`admin`): the same rows, plus bringing a seat in and issuing
 * a grant, whose secret is shown once in the token dialog.
 */

import { useState } from "react";
import { toast } from "sonner";
import { Bot, CircleDashed, CircleDot, CircleSlash, KeyRound, LoaderCircle, Plus, ShieldAlert, UserPlus, X, Ban, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TokenDialog } from "@/components/community/token-dialog";
import { api, type GrantView, type Person, type SeatView } from "@/lib/community/client";

const ICON = { strokeWidth: 1.9, style: { flex: "0 0 auto" } as const };
const LIVE = "#6cc28a";

function day(iso?: string) {
  return iso ? new Date(iso).toLocaleDateString() : "—";
}

function GrantState({ state }: { state: GrantView["state"] }) {
  if (state === "live") return <span className="inline-flex items-center gap-1" style={{ color: LIVE }}><CircleDot aria-hidden size={15} {...ICON} />live</span>;
  if (state === "revoked") return <span className="inline-flex items-center gap-1 text-muted-foreground"><Ban aria-hidden size={15} {...ICON} />revoked</span>;
  return <span className="inline-flex items-center gap-1 text-muted-foreground"><CircleCheck aria-hidden size={15} {...ICON} />expired</span>;
}

function GrantRow({ seatId, grant, onChanged }: { seatId: string; grant: GrantView; onChanged: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const audience = grant.audience.map((a) => a.ref);
  async function revoke() {
    setBusy(true);
    const r = await api(`/api/identity/seats/${encodeURIComponent(seatId)}/grants/${encodeURIComponent(grant.id)}`, { method: "DELETE" });
    setBusy(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not revoke");
    toast.success("Grant revoked");
    setConfirming(false);
    onChanged();
  }
  return (
    <li className={`rounded-md border ${confirming ? "border-[#d4a843]" : ""}`}>
      <div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1 py-1 pl-2.5 pr-1 text-sm">
        <GrantState state={grant.state} />
        <span className="font-medium">{grant.client_profile.label}</span>
        <span className="text-xs text-muted-foreground">{grant.environment}</span>
        <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground" title={audience.join("\n")}>
          {audience[0]}{audience.length > 1 ? ` +${audience.length - 1}` : ""}
        </span>
        <span className="text-xs text-muted-foreground">{grant.state === "live" ? `until ${day(grant.expires_at)}` : day(grant.revoked_at ?? grant.expires_at)} · {grant.last_used_at ? `used ${day(grant.last_used_at)}` : "never used"}</span>
        {grant.state === "live" && (
          <Button
            size="icon"
            variant="ghost"
            className="miadi-press h-[34px] w-[34px]"
            aria-expanded={confirming}
            aria-label={confirming ? "Close the revoke plan" : `Revoke the ${grant.client_profile.label} grant`}
            title={confirming ? "Close the revoke plan" : "Revoke this grant"}
            onClick={() => setConfirming((v) => !v)}
          >
            {confirming ? <X aria-hidden size={16} {...ICON} /> : <CircleSlash aria-hidden size={16} {...ICON} />}
          </Button>
        )}
      </div>
      {confirming && (
        <div className="space-y-2 border-t px-2.5 py-2 text-sm">
          <p className="flex items-start gap-2"><KeyRound aria-hidden size={15} {...ICON} className="mt-0.5" />Its credential stops opening anything. The connector notices within 5 minutes.</p>
          <p className="flex items-start gap-2"><CircleDot aria-hidden size={15} {...ICON} className="mt-0.5" />The seat's other grants, and everything it recorded, stay.</p>
          <p className="flex items-start gap-2" style={{ color: "#ff7b72" }}><ShieldAlert aria-hidden size={15} {...ICON} className="mt-0.5" />This cannot be undone: a new grant gives a new credential.</p>
          <Button onClick={revoke} disabled={busy} className="miadi-press gap-1.5" style={{ background: "#d4a843", color: "#151515" }} aria-label="Revoke this grant now">
            {busy ? <LoaderCircle aria-hidden size={15} {...ICON} className="animate-spin" /> : <CircleSlash aria-hidden size={15} {...ICON} />}Revoke
          </Button>
        </div>
      )}
    </li>
  );
}

function IssueGrant({ seat, onIssued }: { seat: SeatView; onIssued: () => void }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ environment: "production", audience: "", days: "90" });
  const [busy, setBusy] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  async function issue(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const audience = form.audience.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
    const r = await api<{ token: string }>(`/api/identity/seats/${encodeURIComponent(seat.seat.id)}/grants`, {
      method: "POST",
      json: { client_profile: "perplexity-research", environment: form.environment, audience, expires_in_days: Number(form.days) },
    });
    setBusy(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not issue the grant");
    setSecret(r.data.token);
    setOpen(false);
    setForm({ ...form, audience: "" });
    onIssued();
  }
  return (
    <>
      <Button
        size="icon"
        variant="ghost"
        className="miadi-press h-[34px] w-[34px]"
        aria-expanded={open}
        aria-label={open ? "Close the new grant" : `Issue a grant to ${seat.seat.name}`}
        title={open ? "Close the new grant" : "Issue a grant: one credential for one connection"}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X aria-hidden size={16} {...ICON} /> : <Plus aria-hidden size={16} {...ICON} />}
      </Button>
      {open && (
        <form onSubmit={issue} className="basis-full space-y-2 rounded-md border border-[#d4a843] p-2.5">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1"><Label htmlFor={`env-${seat.seat.id}`}>Environment</Label><Input id={`env-${seat.seat.id}`} value={form.environment} onChange={(e) => setForm({ ...form, environment: e.target.value })} /></div>
            <div className="space-y-1"><Label htmlFor={`days-${seat.seat.id}`}>Days until it expires (1 to 90)</Label><Input id={`days-${seat.seat.id}`} type="number" min={1} max={90} value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} /></div>
          </div>
          <div className="space-y-1">
            <Label htmlFor={`aud-${seat.seat.id}`}>What it may read, one reference per line</Label>
            <Textarea id={`aud-${seat.seat.id}`} required rows={3} className="font-mono text-xs" placeholder={"miadi-chronicle://563\nmiadi-review:<uuid>"} value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value })} />
          </div>
          <p className="text-xs text-muted-foreground">Client profile: Perplexity research. The secret is shown once; paste it on the connector's sign-in page.</p>
          <Button type="submit" disabled={busy} className="miadi-press gap-1.5" style={{ background: "#d4a843", color: "#151515" }} aria-label="Issue the grant">
            {busy ? <LoaderCircle aria-hidden size={15} {...ICON} className="animate-spin" /> : <KeyRound aria-hidden size={15} {...ICON} />}Issue
          </Button>
        </form>
      )}
      <TokenDialog open={secret !== null} onOpenChange={(o) => { if (!o) setSecret(null); }} title={`A credential for ${seat.seat.name}`} description="Shown once. It reaches Miadi only through the connector." secret={secret} />
    </>
  );
}

export function SeatsCard({ seats, onChanged, admin = false, people = [], unavailable = false }: { seats: SeatView[]; onChanged: () => void; admin?: boolean; people?: Person[]; unavailable?: boolean }) {
  const [bringing, setBringing] = useState(false);
  const [draft, setDraft] = useState({ name: "Research Participant", accountable: "" });
  const [busy, setBusy] = useState(false);
  const humans = people.filter((p) => p.being !== "agent" && p.status === "active");
  async function bringIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await api("/api/identity/seats", { method: "POST", json: { name: draft.name, accountable_person_id: draft.accountable } });
    setBusy(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not bring the seat in");
    toast.success(`${draft.name} is on the wheel. Issue it a grant to connect it.`);
    setBringing(false);
    onChanged();
  }
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
        <div>
          <CardTitle>{admin ? "Seats" : "Seats I answer for"}</CardTitle>
          <CardDescription>An assistant from outside Miadi works under a seat of its own, never under your name. Each connection has its own grant.</CardDescription>
        </div>
        {admin && (
          <Button size="icon" variant="ghost" className="miadi-press h-[34px] w-[34px]" aria-expanded={bringing} aria-label={bringing ? "Close bringing a seat in" : "Bring a seat in"} title={bringing ? "Close" : "Bring a seat in"} onClick={() => setBringing((v) => !v)}>
            {bringing ? <X aria-hidden size={16} {...ICON} /> : <UserPlus aria-hidden size={16} {...ICON} />}
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {admin && bringing && (
          <form onSubmit={bringIn} className="space-y-2 rounded-md border border-[#d4a843] p-2.5">
            <div className="space-y-1"><Label htmlFor="seat-name">Name, for what it offers</Label><Input id="seat-name" required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
            <div className="space-y-1">
              <Label htmlFor="seat-accountable">Who answers for it</Label>
              <Select value={draft.accountable} onValueChange={(v) => setDraft({ ...draft, accountable: v })}>
                <SelectTrigger id="seat-accountable"><SelectValue placeholder="Choose a person" /></SelectTrigger>
                <SelectContent>{humans.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">Profile: external research contributor. It holds no token until you issue a grant.</p>
            <Button type="submit" disabled={busy || !draft.accountable} className="miadi-press gap-1.5" style={{ background: "#d4a843", color: "#151515" }} aria-label="Bring the seat in">
              {busy ? <LoaderCircle aria-hidden size={15} {...ICON} className="animate-spin" /> : <Bot aria-hidden size={15} {...ICON} />}Bring in
            </Button>
          </form>
        )}
        {unavailable && <p className="text-sm text-muted-foreground" role="status">The wheel did not answer, so your seats cannot be listed now.</p>}
        {!unavailable && seats.length === 0 && <p className="text-sm text-muted-foreground">{admin ? "No seat yet." : "You answer for no seat."}</p>}
        <ul className="space-y-3">
          {seats.map((s) => {
            const live = s.grants.some((g) => g.state === "live");
            return (
              <li key={s.seat.id} className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  {live ? <CircleDot aria-hidden size={15} {...ICON} style={{ ...ICON.style, color: LIVE }} /> : <CircleDashed aria-hidden size={15} {...ICON} className="text-muted-foreground" />}
                  <span className="font-medium">{s.seat.name}</span>
                  <span className="text-xs text-muted-foreground">{s.profile.label ?? s.profile.id}{s.accountable_person?.name ? ` · answered for by ${s.accountable_person.name}` : ""}</span>
                  <code className="ml-auto font-mono text-xs text-muted-foreground" title={s.seat.id}>{s.seat.id.slice(-8)}</code>
                  {admin && <IssueGrant seat={s} onIssued={onChanged} />}
                </div>
                {s.grants.length > 0 ? (
                  <ul className="space-y-1.5">{s.grants.map((g) => <GrantRow key={g.id} seatId={s.seat.id} grant={g} onChanged={onChanged} />)}</ul>
                ) : (
                  <p className="pl-6 text-xs text-muted-foreground">No grant: it cannot connect.</p>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
