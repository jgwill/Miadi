// The join, pure: inventory records grouped by the repository they name, and a
// repository's mapping rows beside its sessions. The keys are the record's
// `repo` (owner/name) and the repository of each commit its `links.trace`
// names (owner/name@sha), case-folded, matched to repository:<owner>/<name>:
// GitHub names are case-insensitive, and records write them as they found them.

import {
  parseRepositoryNodeId,
  reconcileLifecycle,
  toRepositoryNodeId,
  type RepositoryMapping,
} from "@medicine-wheel/developer-repository-mapping";
import type { InventorySnapshot } from "@miadi/hooks-interpreter";
import type { CapabilityFacet } from "@medicine-wheel/capabilities";
import { CAPABILITY_KINDS, capabilitiesOf, kindOf } from "./capabilities";
import { lineageOf, type LineageEdge } from "./lineage";
import { webUrlOf, whereOf, type RepositoryWhere } from "./hosts";
import type { RepositorySession, RepositorySummary, RepositoryView } from "./types";

const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value : undefined);

/** A record's `date` as YYYY-MM-DD: older records write a full timestamp, newer ones the day. */
export function dayOf(date: string | undefined): string | undefined {
  const m = date ? /^(\d{4}-\d{2}-\d{2})/.exec(date.trim()) : null;
  return m ? m[1] : undefined;
}

/** `team_fit.team.id` first: it is measured at inventory time and includes a team set later. Then `team`. */
export function teamOf(snapshot: InventorySnapshot): string | undefined {
  const fit = snapshot.team_fit as { team?: { id?: unknown } } | null | undefined;
  return text(fit?.team?.id) ?? snapshot.team;
}

export function dispositionOf(snapshot: InventorySnapshot): RepositorySession["disposition"] {
  const d = snapshot.disposition as { proposed?: unknown; decided?: unknown } | null | undefined;
  const proposed = text(d?.proposed);
  const decided = text(d?.decided);
  return proposed || decided ? { ...(proposed ? { proposed } : {}), ...(decided ? { decided } : {}) } : undefined;
}

export function sessionOf(sessionId: string, snapshot: InventorySnapshot, commits: readonly string[] = []): RepositorySession {
  const team = teamOf(snapshot);
  const disposition = dispositionOf(snapshot);
  const date = dayOf(snapshot.date);
  const ep = snapshot.episode;
  const episode = ep && (ep.number !== undefined || ep.folder)
    ? { ...(ep.number !== undefined ? { number: ep.number } : {}), ...(ep.title ? { title: ep.title } : {}), ...(ep.folder ? { folder: ep.folder } : {}) }
    : undefined;
  return {
    session_id: sessionId,
    ...(snapshot.tmux_session_name ? { tmux_session_name: snapshot.tmux_session_name } : {}),
    ...(snapshot.status ? { status: snapshot.status } : {}),
    ...(team ? { team } : {}),
    ...(snapshot.mission ? { mission: snapshot.mission } : {}),
    ...(date ? { date } : {}),
    work_completed: (snapshot.work_completed ?? []).map((item) => item.title),
    ...(disposition ? { disposition } : {}),
    ...(snapshot.evidence?.length ? { evidence: snapshot.evidence } : {}),
    ...(episode ? { episode } : {}),
    ...(commits.length ? { commits: [...commits] } : {}),
    modified_at: snapshot.modified_at,
  };
}

/** `owner/name`, case-folded, of a record's `repo`, or undefined when it names no repository. */
export function repositoryKey(repo: string | undefined): string | undefined {
  const id = repo ? toRepositoryNodeId(repo.trim().replace(/\.git$/, "")) : undefined;
  return id ? id.slice("repository:".length).toLowerCase() : undefined;
}

/** One `links.trace` ref, `owner/name@sha`: its repository as written and the commit. Undefined for any other ref. */
export function parseTraceRef(ref: string): { repository: string; key: string; sha: string } | undefined {
  const m = /^([^\s@]+)@([0-9a-f]{4,40})$/i.exec(ref.trim());
  const key = m ? repositoryKey(m[1]) : undefined;
  return m && key ? { repository: m[1].replace(/\.git$/, ""), key, sha: m[2].toLowerCase() } : undefined;
}

/**
 * The repositories a record names, case-folded, each with the commits its
 * `links.trace` holds there: its `repo` first (with no commit when the trace
 * names none in it), then every other repository the trace names.
 */
export function repositoriesOfRecord(snapshot: InventorySnapshot): Map<string, { spelled: string; commits: string[] }> {
  const out = new Map<string, { spelled: string; commits: string[] }>();
  const own = repositoryKey(snapshot.repo);
  if (own) out.set(own, { spelled: snapshot.repo!.trim().replace(/\.git$/, ""), commits: [] });
  for (const ref of snapshot.trace ?? []) {
    const t = parseTraceRef(ref);
    if (!t) continue;
    const known = out.get(t.key) ?? { spelled: t.repository, commits: [] };
    if (!known.commits.includes(t.sha)) known.commits.push(t.sha);
    out.set(t.key, known);
  }
  return out;
}

const newestFirst = (a: RepositorySession, b: RepositorySession) =>
  (b.date ?? "").localeCompare(a.date ?? "") || b.modified_at.localeCompare(a.modified_at);

export interface SessionsByRepository {
  /** case-folded owner/name → its sessions, newest first */
  sessions: Map<string, RepositorySession[]>;
  /** case-folded owner/name → the repo as the first record (newest) wrote it */
  spelled: Map<string, string>;
  records: number;
  withoutRepo: number;
}

export function sessionsByRepository(records: ReadonlyMap<string, InventorySnapshot>): SessionsByRepository {
  const sessions = new Map<string, RepositorySession[]>();
  const spelled = new Map<string, string>();
  let withoutRepo = 0;
  for (const [id, snapshot] of records) {
    const repositories = repositoriesOfRecord(snapshot);
    if (!repositories.size) {
      withoutRepo += 1;
      continue;
    }
    for (const [key, { spelled: name, commits }] of repositories) {
      const list = sessions.get(key) ?? [];
      list.push(sessionOf(id, snapshot, commits));
      sessions.set(key, list);
      if (!spelled.has(key)) spelled.set(key, name);
    }
  }
  for (const list of sessions.values()) list.sort(newestFirst);
  return { sessions, spelled, records: records.size, withoutRepo };
}

const CAPABILITY_ADDRESS = new RegExp(`^miadi-capability:(?:\\/\\/)?([^/\\s]+)\\/([^/\\s]+)\\/(${CAPABILITY_KINDS.join("|")})\\/(.+)$`);

/** A capability address without its scheme, owner and repository case-folded: `miadi-capability:` and `miadi-capability://` read the same. */
export function capabilityKey(address: string): string | undefined {
  const m = CAPABILITY_ADDRESS.exec(address.trim());
  return m ? `${m[1].toLowerCase()}/${m[2].toLowerCase()}/${m[3]}/${m[4]}` : undefined;
}

/** One thing a record says the session did with a capability. */
export interface CapabilityEntry {
  /** uses, revises or brings-into-being, as the record writes it */
  relation?: string;
  version?: string;
  /** the record's evidence for it: commits, issues, npm versions */
  evidence?: string[];
}

/** One session whose record names a capability, with every entry it holds for it, in the record's order. */
export interface CapabilitySession extends RepositorySession {
  entries: CapabilityEntry[];
}

/** The sessions whose record's `capabilities[]` names this capability, newest first. */
export function capabilitySessions(address: string, records: ReadonlyMap<string, InventorySnapshot>): CapabilitySession[] {
  const key = capabilityKey(address);
  if (!key) return [];
  const out: CapabilitySession[] = [];
  for (const [id, snapshot] of records) {
    const entries = (snapshot.capabilities ?? [])
      .filter((c) => capabilityKey(c.capability) === key)
      .map((c) => ({
        ...(c.relation ? { relation: c.relation } : {}),
        ...(c.version ? { version: c.version } : {}),
        ...(c.evidence?.length ? { evidence: c.evidence } : {}),
      }));
    if (entries.length) out.push({ ...sessionOf(id, snapshot), entries });
  }
  return out.sort(newestFirst);
}

const keyOfNode = (nodeId: string) => nodeId.slice("repository:".length).toLowerCase();

/**
 * One repository: its rows when a hub holds them, its sessions, and its
 * lineage. Undefined when no hub, no record and no lineage names it.
 */
export function repositoryView(
  repository: string,
  mapping: RepositoryMapping | undefined,
  bySessions: SessionsByRepository,
  sources: Record<string, string> = {},
  lineageEdges: readonly LineageEdge[] = [],
  capabilityRows: readonly CapabilityFacet[] = [],
  whereReadings: readonly RepositoryWhere[] = [],
): RepositoryView | undefined {
  const key = repositoryKey(repository);
  if (!key) return undefined;
  const row = mapping?.repositories.find((r) => keyOfNode(r.nodeId) === key);
  const sessions = bySessions.sessions.get(key) ?? [];
  const lineage = lineageOf(key, lineageEdges);
  const named =
    lineageEdges.flatMap((e) => [e.from, e.to]).find((id) => keyOfNode(id) === key) ??
    capabilityRows.flatMap((c) => c.providedBy).find((id) => id.startsWith("repository:") && keyOfNode(id) === key);
  if (!row && !sessions.length && !named) return undefined;
  const nodeId = row?.nodeId ?? named ?? `repository:${bySessions.spelled.get(key) ?? key}`;
  const { owner, name } = parseRepositoryNodeId(nodeId)!;
  const where = whereOf(nodeId, whereReadings);
  const url = webUrlOf(where);
  const episodes = new Map<string, NonNullable<RepositoryView["episodes"]>[number]>();
  for (const s of sessions) {
    if (!s.episode) continue;
    const key = s.episode.folder ?? String(s.episode.number);
    const known = episodes.get(key);
    if (known) known.sessions += 1;
    else episodes.set(key, { ...s.episode, sessions: 1 });
  }
  return {
    nodeId,
    owner,
    name,
    ...(url ? { url } : {}),
    where: {
      host: where.host,
      ...("url" in where && where.url ? { url: where.url } : {}),
      ...("note" in where && where.note ? { note: where.note } : {}),
      ...("private" in where && where.private ? { private: true } : {}),
      ...("archived" in where && where.archived ? { archived: true } : {}),
    },
    episodes: [...episodes.values()].sort((a, b) => b.sessions - a.sessions || (b.number ?? 0) - (a.number ?? 0)),
    mapped: Boolean(row),
    ...(row ? { repository: row, reading: reconcileLifecycle(row) } : {}),
    ...(row && sources[row.nodeId] ? { source: sources[row.nodeId] } : {}),
    features: row ? mapping!.features.filter((f) => f.repository === row.nodeId) : [],
    relations: row ? mapping!.relations.filter((r) => r.from === row.nodeId || r.to === row.nodeId) : [],
    sessions,
    lineage,
    capabilities: capabilitiesOf(nodeId, capabilityRows).map((c) => {
      const kind = kindOf(c.nodeId);
      return kind ? { ...c, kind } : { ...c };
    }),
  };
}

/** Every repository a hub holds, a record names or a lineage names, most sessions first. */
export function listRepositories(
  mapping: RepositoryMapping | undefined,
  bySessions: SessionsByRepository,
  lineageEdges: readonly LineageEdge[] = [],
  capabilityRows: readonly CapabilityFacet[] = [],
  whereReadings: readonly RepositoryWhere[] = [],
): RepositorySummary[] {
  const keys = new Set<string>([
    ...bySessions.sessions.keys(),
    ...(mapping?.repositories ?? []).map((r) => keyOfNode(r.nodeId)),
    ...lineageEdges.flatMap((e) => [keyOfNode(e.from), keyOfNode(e.to)]),
    ...capabilityRows.flatMap((c) => c.providedBy.filter((p) => p.startsWith("repository:")).map(keyOfNode)),
  ]);
  return [...keys]
    .map((key) => {
      const view = repositoryView(key, mapping, bySessions, {}, lineageEdges, capabilityRows, whereReadings)!;
      const teams = [...new Set(view.sessions.flatMap((s) => (s.team ? [s.team] : [])))].sort();
      return {
        nodeId: view.nodeId,
        owner: view.owner,
        name: view.name,
        mapped: view.mapped,
        host: view.where.host,
        ...(view.url ? { url: view.url } : {}),
        ...(view.repository ? { lifecycle: view.repository.lifecycle } : {}),
        ...(view.reading ? { drift: view.reading.drift } : {}),
        sessions: view.sessions.length,
        capabilities: view.capabilities.length,
        ...(view.sessions[0]?.date ? { last_session: view.sessions[0].date } : {}),
        teams,
      };
    })
    .sort((a, b) => b.sessions - a.sessions || a.nodeId.toLowerCase().localeCompare(b.nodeId.toLowerCase()));
}
