"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { MoreHorizontal, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useIsMobile } from "@/hooks/use-mobile";
import { PermissionsMailDialog } from "@/components/admin/permissions-mail-dialog";
import { EPISODE_HOLDINGS_PERMISSION, PERMISSION_CATALOG, mayGive, permissionTitle, roleCarries, type PermissionEntry } from "@/lib/community/permissions";
import { TokenDialog } from "@/components/community/token-dialog";
import { api, relTime, ROLE_GLYPH, ROLE_LABELS, ROLES, type Person } from "@/lib/community/client";

/** Additional permissions outside what episodes hold, then the one for all of it, then each kind (jgwill/Miadi#830). */
const OWN_PERMISSIONS = PERMISSION_CATALOG.filter((perm) => perm.group !== "episode");
const ALL_HOLDINGS = PERMISSION_CATALOG.find((perm) => perm.id === EPISODE_HOLDINGS_PERMISSION)!;
const HOLDING_KINDS = PERMISSION_CATALOG.filter((perm) => perm.group === "episode" && perm.id !== EPISODE_HOLDINGS_PERMISSION);

/** Columns by the width of the table's own box, not the window's: see the comment on UsersTable. */
const AT_ROLE = "hidden [@container(min-width:30rem)]:table-cell";
const AT_ACCESS = "hidden [@container(min-width:38rem)]:table-cell";
const AT_SEEN = "hidden [@container(min-width:46rem)]:table-cell";
const UNDER_ROLE = "[@container(min-width:30rem)]:hidden";

function roleBadge(p: Person) {
  return <Badge variant="secondary">{ROLE_GLYPH[p.role]} {ROLE_LABELS[p.role]}</Badge>;
}

function statusBadge(p: Person) {
  return <Badge variant="outline" className={p.status === "active" ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}>{p.status === "active" ? "Active" : "Deactivated"}</Badge>;
}

/**
 * STPB's admin-user-table, on the wheel: search by name or email, filter by
 * role and status, a row per person with role, status, API access (live
 * tokens), last seen and joined, and an actions menu.
 *
 * The table never scrolls sideways (jgwill/Miadi#830). Its box is a size
 * container and each column appears when the box is wide enough for it, so
 * the row menu stays in view whether the table has the whole page or shares it
 * with the side cards. The role rides under the name below 30rem and the
 * status below 38rem, where the access column appears; last seen needs 46rem.
 */
export function UsersTable({ meId, myPermissions, onPick, refreshKey }: { meId: string; /** What the one looking holds (`/api/identity/me`). */ myPermissions: readonly string[]; onPick: (p: Person) => void; refreshKey?: number }) {
  const [people, setPeople] = useState<Person[]>([]);
  const compact = useIsMobile();
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [tokenFor, setTokenFor] = useState<Person | null>(null);
  const [tokenOpen, setTokenOpen] = useState(false);
  const [explainFor, setExplainFor] = useState<{ id: string; name: string } | null>(null);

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
  /** One permission's checkbox. Held through the role, or through `coveredBy` when that is given, it shows checked and cannot be unticked here. */
  function grantItem(p: Person, perm: PermissionEntry, coveredBy?: PermissionEntry) {
    const byRole = roleCarries(p.role_permissions ?? [], perm.id);
    const grants = p.grants ?? [];
    const given = grants.includes(perm.id);
    const covered = !byRole && !given && coveredBy !== undefined && grants.includes(coveredBy.id);
    const locked = !mayGive(myPermissions, perm.id);
    return (
      <DropdownMenuCheckboxItem
        key={perm.id}
        checked={byRole || given || covered}
        disabled={byRole || covered || locked}
        title={perm.description}
        onSelect={(e) => e.preventDefault()}
        onCheckedChange={() => setGrants(p, given ? grants.filter((g) => g !== perm.id) : [...grants, perm.id], permissionTitle(perm), !given)}
      >
        {perm.label}{byRole && <span className="ml-1 text-xs text-muted-foreground">({perm.named ? "first holder" : "from role"})</span>}{!byRole && locked && <span className="ml-1 text-xs text-muted-foreground">(set by a skills admin)</span>}{covered && <span className="ml-1 text-xs text-muted-foreground">(with full management)</span>}{perm.reserved && <span className="ml-1 text-xs text-muted-foreground">(feature not built yet)</span>}
      </DropdownMenuCheckboxItem>
    );
  }
  /** How many kinds this person was given one at a time. */
  function heldKinds(p: Person): number {
    return HOLDING_KINDS.filter((perm) => p.grants?.includes(perm.id)).length;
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
      <div className="rounded-lg border [container-type:inline-size]" data-people-table>
        <Table className="[&_td]:px-3 [&_th]:px-3">
          <TableHeader>
            <TableRow>
              <TableHead>Person</TableHead>
              <TableHead className={AT_ROLE}>Role</TableHead>
              <TableHead className={AT_ACCESS}>Access</TableHead>
              <TableHead className={AT_SEEN}>Last seen</TableHead>
              <TableHead className="w-12 text-right"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.map((p) => (
              <TableRow key={p.id} className={p.status === "deactivated" ? "opacity-60" : ""}>
                <TableCell>
                  <button type="button" onClick={() => onPick(p)} className="text-left font-medium underline-offset-4 hover:underline">{p.name}</button>
                  {p.being === "agent" && <Badge variant="outline" className="ml-1.5 align-middle text-xs" title="Software holds this seat">🤖 Agent</Badge>}
                  {p.email && <div className="break-all text-xs text-muted-foreground">{p.email}</div>}
                  <div className="mt-1 flex flex-wrap gap-1 [@container(min-width:38rem)]:hidden">
                    <span className={UNDER_ROLE}>{roleBadge(p)}</span>
                    {statusBadge(p)}
                  </div>
                </TableCell>
                <TableCell className={AT_ROLE}>{roleBadge(p)}</TableCell>
                <TableCell className={AT_ACCESS}>
                  <div className="flex flex-col items-start gap-1">
                    {statusBadge(p)}
                    <span className="text-xs text-muted-foreground">API {p.api_access ? "enabled" : "disabled"}{(p.live_tokens ?? 0) > 0 ? ` · ${p.live_tokens} live token${p.live_tokens === 1 ? "" : "s"}` : ""}</span>
                  </div>
                </TableCell>
                <TableCell className={`${AT_SEEN} text-sm text-muted-foreground`}>
                  {relTime(p.last_seen)}
                  <div className="text-xs">joined {new Date(p.created_at).toLocaleDateString()}</div>
                </TableCell>
                <TableCell className="text-right">
                  <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Actions for ${p.name}`}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                    {/* On a phone the side-opening submenus run off the screen, so they unfold inline in one scrolling menu instead. */}
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuLabel>{p.name}</DropdownMenuLabel>
                      <DropdownMenuItem onSelect={() => onPick(p)}>View details</DropdownMenuItem>
                      <MenuGroup inline={compact} label="Change role">
                        {ROLES.map((r) => <DropdownMenuItem key={r} disabled={r === p.role} onSelect={() => changeRole(p, r)}>{ROLE_GLYPH[r]} {ROLE_LABELS[r]}</DropdownMenuItem>)}
                      </MenuGroup>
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
                      <MenuGroup inline={compact} label={`Additional permissions${(p.grants?.length ?? 0) > 0 ? ` (${p.grants!.length})` : ""}`}>
                        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">On top of {ROLE_LABELS[p.role]}, for {p.name} only</DropdownMenuLabel>
                        {grantItem(p, ALL_HOLDINGS)}
                        <MenuGroup inline={compact} label={`What episodes hold${heldKinds(p) > 0 ? ` (${heldKinds(p)})` : ""}`}>
                          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">One kind at a time, in every episode</DropdownMenuLabel>
                          {HOLDING_KINDS.map((perm) => grantItem(p, perm, ALL_HOLDINGS))}
                        </MenuGroup>
                        <DropdownMenuSeparator />
                        {OWN_PERMISSIONS.map((perm) => grantItem(p, perm))}
                      </MenuGroup>
                      <DropdownMenuItem onSelect={() => setExplainFor({ id: p.id, name: p.name })}>Explain permissions by email…</DropdownMenuItem>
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
            {people.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-sm text-muted-foreground">{loading ? "Asking the wheel…" : "Nobody matches."}</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">{people.length} of {total} shown.</p>
      <PermissionsMailDialog person={explainFor} onClose={() => setExplainFor(null)} />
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

/** A submenu on wide screens; on a phone, the same items inline under a heading so nothing opens past the screen edge. */
function MenuGroup({ inline, label, children }: { inline: boolean; label: string; children: ReactNode }) {
  if (inline) {
    return (
      <>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs uppercase tracking-wide text-muted-foreground">{label}</DropdownMenuLabel>
        <div className="pl-2">{children}</div>
        <DropdownMenuSeparator />
      </>
    );
  }
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>{label}</DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="max-h-80 w-64">{children}</DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}
