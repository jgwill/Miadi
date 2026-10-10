"use client";

import { useCallback, useEffect, useState } from "react";
import { MoreHorizontal, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PERMISSION_CATALOG } from "@/lib/community/permissions";
import { TokenDialog } from "@/components/community/token-dialog";
import { api, relTime, ROLE_GLYPH, ROLE_LABELS, ROLES, type Person } from "@/lib/community/client";

/**
 * STPB's admin-user-table, on the wheel: search by name or email, filter by
 * role and status, a row per person with role, status, API access (live
 * tokens), joined, last seen, and an actions menu.
 */
export function UsersTable({ meId, onPick, refreshKey }: { meId: string; onPick: (p: Person) => void; refreshKey?: number }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [tokenFor, setTokenFor] = useState<Person | null>(null);
  const [tokenOpen, setTokenOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const q = new URLSearchParams();
    if (search.trim()) q.set("search", search.trim());
    if (role !== "all") q.set("role", role);
    if (status !== "all") q.set("status", status);
    const r = await api<{ people: Person[]; total: number }>(`/api/identity/people?${q}`);
    setLoading(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not list people");
    setPeople(r.data.people);
    setTotal(r.data.total);
  }, [search, role, status]);

  useEffect(() => {
    const t = setTimeout(() => { void load(); }, search ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, refreshKey]);

  async function changeRole(p: Person, next: string) {
    const r = await api(`/api/identity/people/${encodeURIComponent(p.id)}/role`, { method: "POST", json: { role: next } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not change role");
    toast.success(`${p.name} is now ${ROLE_LABELS[next as keyof typeof ROLE_LABELS] ?? next}`);
    await load();
  }
  async function setActive(p: Person, active: boolean) {
    const r = await api(`/api/identity/people/${encodeURIComponent(p.id)}`, { method: "PATCH", json: { status: active ? "active" : "deactivated" } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not change status");
    toast.success(active ? `${p.name} reactivated` : `${p.name} deactivated; their tokens are revoked`);
    await load();
  }
  async function setAgent(p: Person, agent: boolean) {
    const r = await api(`/api/identity/people/${encodeURIComponent(p.id)}`, { method: "PATCH", json: { agent } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not change what holds the seat");
    toast.success(agent ? `${p.name}'s seat is held by an agent` : `${p.name}'s seat is held by a person`);
    await load();
  }
  async function setApiAccess(p: Person, enabled: boolean) {
    const r = await api(`/api/identity/people/${encodeURIComponent(p.id)}`, { method: "PATCH", json: { api_access: enabled } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not change API access");
    toast.success(enabled ? `${p.name} may issue their own tokens` : `${p.name} can no longer issue tokens`);
    await load();
  }
  /** Additional permissions: the whole set for this person, on top of their role (lib/community/permissions.ts). */
  async function setGrants(p: Person, grants: string[], label: string, on: boolean) {
    const r = await api(`/api/identity/people/${encodeURIComponent(p.id)}`, { method: "PATCH", json: { grants } });
    if (!r.ok) return toast.error(r.data.error ?? "Could not change permissions");
    toast.success(on ? `${p.name} may now: ${label}` : `${p.name} no longer has "${label}"`);
    await load();
  }
  async function revokeAll(p: Person) {
    const r = await api<{ count: number }>(`/api/identity/people/${encodeURIComponent(p.id)}/tokens?all=1`, { method: "DELETE" });
    if (!r.ok) return toast.error(r.data.error ?? "Could not revoke");
    toast.success(`${r.data.count} token${r.data.count === 1 ? "" : "s"} revoked for ${p.name}`);
    await load();
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[16rem] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <Input id="people-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name or email…" className="pl-8" aria-label="Search people" />
        </div>
        <Select value={role} onValueChange={setRole}>
          <SelectTrigger className="w-48" aria-label="Filter by role"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All roles</SelectItem>{ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_GLYPH[r]} {ROLE_LABELS[r]}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="w-40" aria-label="Filter by status"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">Any status</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="deactivated">Deactivated</SelectItem></SelectContent>
        </Select>
        <Button variant="outline" size="icon" onClick={() => load()} aria-label="Refresh"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></Button>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Person</TableHead><TableHead>Role</TableHead><TableHead>Status</TableHead><TableHead>API access</TableHead><TableHead>Joined</TableHead><TableHead>Last seen</TableHead><TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.map((p) => (
              <TableRow key={p.id} className={p.status === "deactivated" ? "opacity-60" : ""}>
                <TableCell>
                  <button type="button" onClick={() => onPick(p)} className="text-left font-medium underline-offset-4 hover:underline">{p.name}</button>
                  {p.being === "agent" && <Badge variant="outline" className="ml-1.5 align-middle text-xs" title="Software holds this seat">🤖 Agent</Badge>}
                  {p.email && <div className="text-xs text-muted-foreground">{p.email}</div>}
                </TableCell>
                <TableCell><Badge variant="secondary">{ROLE_GLYPH[p.role]} {ROLE_LABELS[p.role]}</Badge></TableCell>
                <TableCell><Badge variant="outline" className={p.status === "active" ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}>{p.status === "active" ? "Active" : "Deactivated"}</Badge></TableCell>
                <TableCell>
                  {p.api_access ? <Badge variant="outline" className="text-sky-700 dark:text-sky-400">Enabled</Badge> : <Badge variant="outline" className="text-muted-foreground">Disabled</Badge>}
                  {(p.live_tokens ?? 0) > 0 && <span className="ml-1.5 text-xs text-muted-foreground">{p.live_tokens} live token{p.live_tokens === 1 ? "" : "s"}</span>}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{new Date(p.created_at).toLocaleDateString()}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{relTime(p.last_seen)}</TableCell>
                <TableCell className="text-right">
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Actions for ${p.name}`}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuLabel>{p.name}</DropdownMenuLabel>
                      <DropdownMenuItem onSelect={() => onPick(p)}>View details</DropdownMenuItem>
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger>Change role</DropdownMenuSubTrigger>
                        <DropdownMenuSubContent>{ROLES.map((r) => <DropdownMenuItem key={r} disabled={r === p.role} onSelect={() => changeRole(p, r)}>{ROLE_GLYPH[r]} {ROLE_LABELS[r]}</DropdownMenuItem>)}</DropdownMenuSubContent>
                      </DropdownMenuSub>
                      <DropdownMenuCheckboxItem
                        checked={p.being === "agent"}
                        title="Software holds this seat. Its words are marked as an agent's in memory answers; its role still says what it may do."
                        onSelect={(e) => e.preventDefault()}
                        onCheckedChange={(v) => setAgent(p, v === true)}
                      >
                        Held by an agent
                      </DropdownMenuCheckboxItem>
                      <DropdownMenuSeparator />
                      {p.api_access ? (
                        <DropdownMenuItem onSelect={() => setApiAccess(p, false)}>Disable API access</DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem onSelect={() => setApiAccess(p, true)}>Enable API access</DropdownMenuItem>
                      )}
                      <DropdownMenuSub>
                        <DropdownMenuSubTrigger>Additional permissions{(p.grants?.length ?? 0) > 0 ? ` (${p.grants!.length})` : ""}</DropdownMenuSubTrigger>
                        <DropdownMenuSubContent className="max-h-80 w-64 overflow-y-auto">
                          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">On top of {ROLE_LABELS[p.role]}, for {p.name} only</DropdownMenuLabel>
                          {PERMISSION_CATALOG.map((perm) => {
                            const byRole = (p.role_permissions ?? []).some((x) => x === "*" || x === perm.id);
                            const grants = p.grants ?? [];
                            const given = grants.includes(perm.id);
                            return (
                              <DropdownMenuCheckboxItem
                                key={perm.id}
                                checked={byRole || given}
                                disabled={byRole}
                                title={perm.description}
                                onSelect={(e) => e.preventDefault()}
                                onCheckedChange={() => setGrants(p, given ? grants.filter((g) => g !== perm.id) : [...grants, perm.id], perm.label, !given)}
                              >
                                {perm.label}{byRole && <span className="ml-1 text-xs text-muted-foreground">(from role)</span>}{perm.reserved && <span className="ml-1 text-xs text-muted-foreground">(feature not built yet)</span>}
                              </DropdownMenuCheckboxItem>
                            );
                          })}
                        </DropdownMenuSubContent>
                      </DropdownMenuSub>
                      <DropdownMenuItem onSelect={() => { setTokenFor(p); setTokenOpen(true); }}>Issue a token…</DropdownMenuItem>
                      <DropdownMenuItem disabled={(p.live_tokens ?? 0) === 0} onSelect={() => revokeAll(p)}>Revoke all tokens</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      {p.status === "active" ? (
                        <DropdownMenuItem disabled={p.id === meId} className="text-red-700 dark:text-red-400" onSelect={() => setActive(p, false)}>Deactivate</DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem onSelect={() => setActive(p, true)}>Reactivate</DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            ))}
            {people.length === 0 && <TableRow><TableCell colSpan={7} className="text-center text-sm text-muted-foreground">{loading ? "Asking the wheel…" : "Nobody matches."}</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">{people.length} of {total} shown.</p>
      {tokenFor && (
        <TokenDialog
          open={tokenOpen}
          onOpenChange={setTokenOpen}
          title={`Token for ${tokenFor.name}`}
          description="Name it after where they will use it. Hand the token over; the record says you issued it."
          endpoint={`/api/identity/people/${encodeURIComponent(tokenFor.id)}/tokens`}
          onIssued={() => void load()}
        />
      )}
    </div>
  );
}
