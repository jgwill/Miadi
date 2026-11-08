"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, relTime, type AuditRecord } from "@/lib/community/client";

const ENTITY_TYPES = ["person", "token", "circle", "invitation", "ceremony", "beat", "diary", "config"];

/** STPB's Audit tab: who did what to whom, newest first, filtered by action, entity and actor. */
export function AuditTable({ refreshKey }: { refreshKey?: number }) {
  const [records, setRecords] = useState<AuditRecord[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [action, setAction] = useState("all");
  const [entity, setEntity] = useState("all");
  const [actor, setActor] = useState("");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const limit = 50;

  const load = useCallback(async () => {
    setLoading(true);
    const q = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (action !== "all") q.append("action", action);
    if (entity !== "all") q.set("entity_type", entity);
    if (actor.trim()) q.set("actor", actor.trim());
    const r = await api<{ records: AuditRecord[]; total: number; actions: string[] }>(`/api/identity/audit?${q}`);
    setLoading(false);
    if (!r.ok) return toast.error(r.data.error ?? "Could not read the audit log");
    setRecords(r.data.records);
    setTotal(r.data.total);
    setActions(r.data.actions);
  }, [action, entity, actor, offset]);

  useEffect(() => { void load(); }, [load, refreshKey]);

  const describe = (r: AuditRecord) => {
    const m = r.metadata ?? {};
    const parts: string[] = [];
    if (typeof m.name === "string") parts.push(m.name);
    if (typeof m.from === "string" && typeof m.to === "string") parts.push(`${m.from} → ${m.to}`);
    if (typeof m.role === "string") parts.push(m.role);
    if (typeof m.label === "string") parts.push(m.label);
    if (typeof m.count === "number") parts.push(`${m.count}`);
    if (Array.isArray(m.changed)) parts.push(`changed ${m.changed.join(", ")}`);
    if (typeof m.via === "string") parts.push(`via ${m.via}`);
    if (typeof m.type === "string" && typeof m.direction === "string") parts.push(`${m.type} · ${m.direction}`);
    return parts.join(" · ");
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={action} onValueChange={(v) => { setOffset(0); setAction(v); }}>
          <SelectTrigger className="w-56" aria-label="Filter by action"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">All actions</SelectItem>{actions.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={entity} onValueChange={(v) => { setOffset(0); setEntity(v); }}>
          <SelectTrigger className="w-44" aria-label="Filter by entity"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="all">Any entity</SelectItem>{ENTITY_TYPES.map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent>
        </Select>
        <Input value={actor} onChange={(e) => { setOffset(0); setActor(e.target.value); }} placeholder="actor id (node:human:…)" className="w-64 font-mono text-xs" aria-label="Filter by actor id" />
        <Button variant="outline" size="icon" onClick={() => load()} aria-label="Refresh"><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /></Button>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader><TableRow><TableHead>When</TableHead><TableHead>Actor</TableHead><TableHead>Action</TableHead><TableHead>Entity</TableHead><TableHead>Details</TableHead></TableRow></TableHeader>
          <TableBody>
            {records.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground" title={r.at}>{relTime(r.at)}<div>{new Date(r.at).toLocaleString()}</div></TableCell>
                <TableCell className="text-sm">{r.actor_name ?? r.actor_id}</TableCell>
                <TableCell><Badge variant="secondary" className="font-mono text-xs">{r.action}</Badge></TableCell>
                <TableCell className="text-xs text-muted-foreground">{r.entity_type}{r.entity_id ? <div className="max-w-[14rem] truncate font-mono" title={r.entity_id}>{r.entity_id}</div> : null}</TableCell>
                <TableCell className="text-sm">{describe(r)}</TableCell>
              </TableRow>
            ))}
            {records.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-sm text-muted-foreground">{loading ? "Reading…" : "Nothing recorded yet."}</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{offset + 1}–{Math.min(offset + limit, total)} of {total}</span>
        <span className="flex gap-2"><Button variant="outline" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>Newer</Button><Button variant="outline" size="sm" disabled={offset + limit >= total} onClick={() => setOffset(offset + limit)}>Older</Button></span>
      </div>
    </div>
  );
}
