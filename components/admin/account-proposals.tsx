"use client";

import { useCallback, useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { api, ROLE_LABELS, type Role } from "@/lib/community/client";

interface Check { what: string; result: "ok" | "problem" | "not_checked"; detail: string }
interface Proposal {
  id: string;
  state: "waiting" | "approved" | "declined";
  name: string;
  email: string;
  github_handle?: string;
  local_account?: { host: string; user: string; create: boolean };
  role: Role;
  circle_ids: string[];
  relation?: { kind: "second_person"; to: string; note: string };
  note?: string;
  proposed_by: { id: string; name: string };
  created_at: string;
  checks: Check[];
  checked_at: string;
  decided?: { by: { name: string }; at: string; note?: string };
  outcome?: { invitation_code: string; delivery: { sent: boolean; to: string; reason?: string } | null; local_account?: string };
}

const RESULT: Record<Check["result"], { label: string; variant: "secondary" | "destructive" | "outline" }> = {
  ok: { label: "Checked", variant: "secondary" },
  problem: { label: "Problem", variant: "destructive" },
  not_checked: { label: "Not checked", variant: "outline" },
};

/**
 * Account proposals waiting for one decision (jgwill/Miadi#887). Each card
 * lists what was checked and what was not, so approving is a judgment on the
 * evidence: the review this step comes from (miadi-review:d04556fd) names the
 * risk of a person missing what the agent did not flag.
 */
export function AccountProposals({ onDecided }: { onDecided: () => void }) {
  const [list, setList] = useState<Proposal[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await api<{ proposals: Proposal[] }>("/api/identity/proposals");
    if (r.ok) setList(r.data.proposals);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function decide(p: Proposal, action: "approve" | "decline" | "recheck") {
    setBusy(`${p.id}:${action}`);
    const r = await api<{ proposal: Proposal }>(`/api/identity/proposals/${encodeURIComponent(p.id)}`, { method: "POST", json: { action } });
    setBusy(null);
    if (!r.ok) {
      toast.error(r.data.error ?? "Could not decide");
      await load();
      return;
    }
    const d = r.data.proposal;
    if (action === "approve") toast.success(d.outcome?.delivery?.sent ? `Invitation mailed to ${d.email}` : `Invitation minted; the mail did not leave (${d.outcome?.delivery?.reason ?? "unknown"})`);
    if (action === "decline") toast.success(`${p.name}'s proposal declined`);
    await load();
    if (action !== "recheck") onDecided();
  }

  if (!list) return null;
  const waiting = list.filter((p) => p.state === "waiting");
  const decided = list.filter((p) => p.state !== "waiting").slice(0, 5);
  if (!waiting.length && !decided.length) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base"><UserPlus className="h-4 w-4 text-muted-foreground" aria-hidden="true" />Account proposals</CardTitle>
        <CardDescription>Nothing is mailed or created until you approve. Each line says what was checked, and what was not.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {waiting.length === 0 && <p className="text-sm text-muted-foreground">No proposal waits.</p>}
        {waiting.map((p) => {
          const problems = p.checks.filter((c) => c.result === "problem").length;
          return (
            <article key={p.id} className="rounded-md border p-3 text-sm" aria-label={`Proposal for ${p.name}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-medium">{p.name} <span className="font-normal text-muted-foreground">· {ROLE_LABELS[p.role] ?? p.role}</span></h3>
                <span className="text-xs text-muted-foreground">proposed by {p.proposed_by.name} · {new Date(p.created_at).toLocaleString()}</span>
              </div>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
                <dt className="text-muted-foreground">Email</dt><dd className="font-mono">{p.email}</dd>
                <dt className="text-muted-foreground">GitHub</dt><dd className="font-mono">{p.github_handle ? `@${p.github_handle}` : "none"}</dd>
                <dt className="text-muted-foreground">Local account</dt><dd className="font-mono">{p.local_account ? `${p.local_account.user}@${p.local_account.host}${p.local_account.create ? " (create)" : ""}` : "none"}</dd>
                {p.relation && <><dt className="text-muted-foreground">Decision</dt><dd>{p.relation.note}</dd></>}
                {p.note && <><dt className="text-muted-foreground">Note</dt><dd>{p.note}</dd></>}
              </dl>
              <ul className="mt-3 space-y-1" aria-label="Checks">
                {p.checks.map((c, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Badge variant={RESULT[c.result].variant} className="shrink-0">{RESULT[c.result].label}</Badge>
                    <span><span className="text-muted-foreground">{c.what}:</span> {c.detail}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={() => decide(p, "approve")} disabled={busy !== null || problems > 0}>{busy === `${p.id}:approve` ? "Approving…" : "Approve: create the person and mail the activation"}</Button>
                <Button size="sm" variant="outline" onClick={() => decide(p, "decline")} disabled={busy !== null}>Decline</Button>
                <Button size="sm" variant="ghost" onClick={() => decide(p, "recheck")} disabled={busy !== null}>{busy === `${p.id}:recheck` ? "Checking…" : "Check again"}</Button>
                <span className="text-xs text-muted-foreground">checked {new Date(p.checked_at).toLocaleString()}{problems ? ` · ${problems} problem${problems > 1 ? "s" : ""} block approval` : ""}</span>
              </div>
            </article>
          );
        })}
        {decided.length > 0 && (
          <ul className="divide-y text-xs" aria-label="Decided proposals">
            {decided.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2 py-1.5">
                <span>{p.name} · {p.state} by {p.decided?.by.name}</span>
                <span className="text-muted-foreground">{p.outcome ? `code ${p.outcome.invitation_code}${p.outcome.delivery?.sent ? `, mailed to ${p.outcome.delivery.to}` : ", not mailed"}${p.outcome.local_account ? `, ${p.outcome.local_account}` : ""}` : p.decided?.note ?? ""}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
