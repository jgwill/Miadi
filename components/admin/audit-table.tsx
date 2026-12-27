"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, CircleDashed, RefreshCw } from "lucide-react";
import { AuditRecords } from "@miadi/admin-ui";
import { readAuditPage, type AuditPage } from "@miadi/admin-ui/audit";
import { ErrorNote, Loading } from "@/components/community/page-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, relTime } from "@/lib/community/client";

const ENTITY_TYPES = ["person", "token", "circle", "invitation", "ceremony", "beat", "diary", "config"];
const limit = 50;

/** Who did what to whom, newest first, filtered by action, entity and actor. */
export function AuditTable({ refreshKey }: { refreshKey?: number }) {
  const [page, setPage] = useState<AuditPage>({ records: [], actions: [], total: 0 });
  const [action, setAction] = useState("all");
  const [entity, setEntity] = useState("all");
  const [actor, setActor] = useState("");
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const refresh = () => setRevision((r) => r + 1);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError(null);
    void readAuditPage(api<AuditPage>, {
      limit,
      offset,
      actor,
      action: action === "all" ? undefined : action,
      entityType: entity === "all" ? undefined : entity,
    }, signal).then((result) => {
      if (signal.aborted) return;
      if (result.ok) setPage(result.data);
      else setError(result.data.error ?? "Try loading the audit log again.");
    }, () => {
      if (!signal.aborted) setError("Try loading the audit log again.");
    }).finally(() => {
      if (!signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [action, entity, actor, offset, revision, refreshKey]);

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
        <CardTitle>Audit log</CardTitle>
        <Button variant="outline" size="icon" className="miadi-press shrink-0" onClick={refresh} aria-label="Refresh audit log" title="Refresh audit log">
          <RefreshCw size={16} strokeWidth={1.9} aria-hidden="true" className={loading ? "motion-safe:animate-spin" : ""} />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-3">
          <Select value={action} onValueChange={(v) => { setOffset(0); setAction(v); }}>
            <SelectTrigger className="min-w-0" aria-label="Filter by action"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">All actions</SelectItem>{page.actions.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={entity} onValueChange={(v) => { setOffset(0); setEntity(v); }}>
            <SelectTrigger className="min-w-0" aria-label="Filter by entity"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="all">Any entity</SelectItem>{ENTITY_TYPES.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent>
          </Select>
          <Input value={actor} onChange={(e) => { setOffset(0); setActor(e.target.value); }} placeholder="Actor ID" className="min-w-0 font-mono text-xs" aria-label="Filter by actor id" />
        </div>
        {!error && page.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
            <span aria-live="polite">{loading ? "Updating results…" : page.records.length ? `${offset + 1}–${offset + page.records.length} of ${page.total}` : `${page.total} records`}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="miadi-press min-h-9" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>
                <ChevronLeft strokeWidth={1.9} aria-hidden="true" />Newer
              </Button>
              <Button variant="outline" size="sm" className="miadi-press min-h-9" disabled={offset + limit >= page.total} onClick={() => setOffset(offset + limit)}>
                <ChevronRight strokeWidth={1.9} aria-hidden="true" />Older
              </Button>
            </div>
          </div>
        )}
        {error ? (
          <ErrorNote title="Could not read the audit log" message={error} onAgain={refresh} />
        ) : loading ? (
          <Loading />
        ) : page.records.length ? (
          <AuditRecords records={page.records} formatTime={(at) => <time dateTime={at} title={at}>{relTime(at)}<br />{new Date(at).toLocaleString()}</time>} />
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <CircleDashed size={16} strokeWidth={1.9} aria-hidden="true" className="shrink-0" />No matching audit records.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
