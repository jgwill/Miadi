"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, ROLE_LABELS, ROLES, type CommunityConfig, type Role } from "@/lib/community/client";

type ApiTier = "write" | "read" | null;
type ApiTiers = { by_map: Record<Role, ApiTier>; effective: Record<Role, ApiTier> };

/** STPB's Config tab for a wheel community: who may register, as what, what a participant may do beyond the map, and a notice. */
export function ConfigPanel({ onSaved }: { onSaved?: () => void }) {
  const [config, setConfig] = useState<CommunityConfig | null>(null);
  const [tiers, setTiers] = useState<ApiTiers | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<{ config: CommunityConfig; api_tiers?: ApiTiers }>("/api/identity/config").then((r) => { if (r.ok) { setConfig(r.data.config); setTiers(r.data.api_tiers ?? null); } });
  }, []);

  if (!config) return <p className="text-sm text-muted-foreground">Reading…</p>;
  const participantWitness = (config.role_grants.participant ?? []).includes("witness");
  const readsApi = (role: Role) => (config.role_grants[role] ?? []).includes("read_public_api");
  const setReadsApi = (role: Role, on: boolean) => {
    const current = config.role_grants[role] ?? [];
    setConfig({ ...config, role_grants: { ...config.role_grants, [role]: on ? [...new Set([...current, "read_public_api"])] : current.filter((p) => p !== "read_public_api") } });
  };

  async function save() {
    if (!config) return;
    setSaving(true);
    const r = await api<{ config: CommunityConfig }>("/api/identity/config", { method: "PUT", json: { registration: config.registration, default_role: config.default_role, default_api_access: config.default_api_access, role_grants: config.role_grants, site_notice: config.site_notice ?? "" } });
    setSaving(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not save");
    setConfig(r.data.config);
    toast.success("Configuration saved");
    onSaved?.();
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader><CardTitle className="text-base">Registration</CardTitle><CardDescription>Who may enter the wheel, and as what.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cfg-registration">Mode</Label>
            <Select value={config.registration} onValueChange={(v) => setConfig({ ...config, registration: v as CommunityConfig["registration"] })}>
              <SelectTrigger id="cfg-registration" className="w-64"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="invite_only">Invitation code required</SelectItem><SelectItem value="open">Open: anyone may register</SelectItem><SelectItem value="closed">Closed: nobody registers</SelectItem></SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cfg-role">Newcomers become</Label>
            <Select value={config.default_role} onValueChange={(v) => setConfig({ ...config, default_role: v as CommunityConfig["default_role"] })}>
              <SelectTrigger id="cfg-role" className="w-64"><SelectValue /></SelectTrigger>
              <SelectContent>{ROLES.filter((r) => !r.endsWith("_ai") && r !== "admin").map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Permissions beyond the map</CardTitle><CardDescription>STPB's map lets participants speak and join; witnessing starts at emerging guide. A community may grant more.</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="cfg-api" className="leading-snug">Newcomers may issue their own tokens (API access on from the start)</Label>
            <Switch id="cfg-api" checked={config.default_api_access} onCheckedChange={(v) => setConfig({ ...config, default_api_access: v })} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="cfg-witness" className="leading-snug">Participants may witness a turn</Label>
            <Switch id="cfg-witness" checked={participantWitness} onCheckedChange={(v) => setConfig({ ...config, role_grants: { ...config.role_grants, participant: v ? [...new Set([...(config.role_grants.participant ?? []), "witness"])] : (config.role_grants.participant ?? []).filter((p) => p !== "witness") } })} />
          </div>
        </CardContent>
      </Card>
      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">Reads the API</CardTitle>
          <CardDescription>What a person&apos;s own token opens across /api beyond their profile and circles. An admin writes everywhere, as the writer token does. A role that reads the API reaches what the reader token reaches, the working state of this host&apos;s agents included. Other roles reach their profile and circles only.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-x-8 sm:grid-cols-2">
            <li className="flex items-center justify-between gap-3 border-b py-2 text-sm"><span>{ROLE_LABELS.admin}</span><span className="text-xs text-muted-foreground">writes, always</span></li>
            {ROLES.filter((r) => r !== "admin").map((r) => {
              const byMap = tiers?.by_map[r] ?? null;
              return (
                <li key={r} className="flex items-center justify-between gap-3 border-b py-2">
                  <Label htmlFor={`cfg-read-${r}`} className="text-sm font-normal">{ROLE_LABELS[r]}{byMap && <span className="ml-2 text-xs text-muted-foreground">by the map</span>}</Label>
                  <Switch id={`cfg-read-${r}`} checked={byMap !== null || readsApi(r)} disabled={byMap !== null} onCheckedChange={(v) => setReadsApi(r, v)} />
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
      <Card className="md:col-span-2">
        <CardHeader><CardTitle className="text-base">Notice</CardTitle><CardDescription>Shown to everyone signed in, when set.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <Textarea id="cfg-notice" rows={2} value={config.site_notice ?? ""} onChange={(e) => setConfig({ ...config, site_notice: e.target.value })} placeholder="e.g. The circle meets Thursday at 19:00." />
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save configuration"}</Button>
            {config.updated_at && <span className="text-xs text-muted-foreground">last saved {new Date(config.updated_at).toLocaleString()}</span>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
