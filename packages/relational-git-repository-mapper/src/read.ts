// Reading, on Node: the hub (a jgwill/jgwill clone, whose meta mapping reads
// the hubs it registers) and the session inventory. Read-only; nothing here
// writes a mapping or a record.

import { readFileSync } from "node:fs";
import { SHIPPED_LINEAGE_JSONL, SHIPPED_LINEAGE_SOURCE } from "./shipped-lineage";
import { homedir } from "node:os";
import { join } from "node:path";
import { findMappingDir, readHub } from "@medicine-wheel/developer-repository-mapping/node";
import type { MappingIssue, MergedMapping } from "@medicine-wheel/developer-repository-mapping";
import { readInventoryRecords } from "@miadi/hooks-interpreter";
import { listRepositories, repositoryView, sessionsByRepository, type SessionsByRepository } from "./join";
import { lineageGraph, lineageOf, parseLineage, type LineageEdge, type LineageGraph, type RepositoryLineage } from "./lineage";
import type { HubState, InventoryState, RepositoryListing, RepositoryView } from "./types";

type Env = Record<string, string | undefined>;

/** The witness team's inventory: `MIADI_SESSION_INVENTORY_DIR`, else `~/workspace/.mino/session-inventory`. */
export function inventoryDir(env: Env = process.env): string {
  return env.MIADI_SESSION_INVENTORY_DIR?.trim() || join(homedir(), "workspace", ".mino", "session-inventory");
}

/** The hub to read: `MIADI_REPOSITORY_MAPPING_HUB`, a hub clone or its mapping folder. Unset means none. */
export function hubPath(env: Env = process.env): string | undefined {
  return env.MIADI_REPOSITORY_MAPPING_HUB?.trim() || undefined;
}

export interface ReadOptions {
  /** hub clone or mapping folder; default {@link hubPath} */
  hub?: string;
  /** inventory directory; default {@link inventoryDir} */
  inventory?: string;
  /** a lineage JSONL read before the shipped one; default `MIADI_REPOSITORY_LINEAGE` */
  lineage?: string;
}

export interface LineageRead {
  /** the files read, in precedence order */
  from: string[];
  edges: LineageEdge[];
  issues: MappingIssue[];
}

/**
 * The lineage: a host's own file first (`--lineage` or
 * `MIADI_REPOSITORY_LINEAGE`), then the rows this package ships. The first
 * to name a pair speaks for it. A file that cannot be read is reported.
 */
export function readLineage(path: string | undefined = process.env.MIADI_REPOSITORY_LINEAGE?.trim() || undefined): LineageRead {
  const texts: { text: string; source: string }[] = [];
  const unread: MappingIssue[] = [];
  if (path) {
    try {
      texts.push({ text: readFileSync(path, "utf8"), source: path });
    } catch (error) {
      unread.push({ severity: "error", file: path, message: `lineage not read: ${(error as Error).message}` });
    }
  }
  texts.push({ text: SHIPPED_LINEAGE_JSONL, source: SHIPPED_LINEAGE_SOURCE });
  const parsed = parseLineage(texts);
  return { from: [...(path ? [path] : []), SHIPPED_LINEAGE_SOURCE], edges: parsed.edges, issues: [...unread, ...parsed.issues] };
}

export async function readHubState(path: string | undefined): Promise<{ hub: HubState; mapping?: MergedMapping }> {
  if (!path) return { hub: { state: "no-hub", hubs: [], errors: 0, warnings: 0 } };
  const dir = await findMappingDir(path);
  if (!dir) return { hub: { state: "no-mapping-yet", path, hubs: [], errors: 0, warnings: 0 } };
  const read = await readHub(dir);
  const errors = read.issues.filter((i) => i.severity === "error").length;
  return {
    hub: { state: read.merged ? "read" : "unreadable", path, hubs: read.hubs, errors, warnings: read.issues.length - errors },
    ...(read.merged ? { mapping: read.merged } : {}),
  };
}

export interface MapperRead {
  hub: HubState;
  mapping?: MergedMapping;
  inventory: InventoryState;
  sessions: SessionsByRepository;
  lineage: LineageRead;
}

export async function readMapper(options: ReadOptions = {}): Promise<MapperRead> {
  const { hub, mapping } = await readHubState(options.hub ?? hubPath());
  const from = options.inventory ?? inventoryDir();
  const sessions = sessionsByRepository(readInventoryRecords(from));
  return {
    hub,
    ...(mapping ? { mapping } : {}),
    inventory: { from, records: sessions.records, without_repo: sessions.withoutRepo },
    sessions,
    lineage: readLineage(options.lineage),
  };
}

export async function repositoryListing(options: ReadOptions = {}): Promise<RepositoryListing> {
  const read = await readMapper(options);
  return { hub: read.hub, inventory: read.inventory, repositories: listRepositories(read.mapping, read.sessions, read.lineage.edges) };
}

export async function repositoryDetail(
  repository: string,
  options: ReadOptions = {},
): Promise<{ hub: HubState; inventory: InventoryState; repository?: RepositoryView }> {
  const read = await readMapper(options);
  const view = repositoryView(repository, read.mapping, read.sessions, read.mapping?.sources, read.lineage.edges);
  return { hub: read.hub, inventory: read.inventory, ...(view ? { repository: view } : {}) };
}

export interface LineageAnswer {
  /** the files the lineage was read from, in precedence order */
  from: string[];
  issues: MappingIssue[];
  /** with a repository: what it learned from and who learned from it */
  repository?: string;
  lineage?: RepositoryLineage;
  /** without one: the whole forest */
  graph?: LineageGraph;
}

/** "What did this repository learn from?", or with no repository, every lineage. Reads no hub and no inventory. */
export function repositoryLineage(repository?: string, options: Pick<ReadOptions, "lineage"> = {}): LineageAnswer {
  const read = readLineage(options.lineage);
  const base = { from: read.from, issues: read.issues };
  if (!repository) return { ...base, graph: lineageGraph(read.edges) };
  const id = repository.startsWith("repository:") ? repository : `repository:${repository}`;
  return { ...base, repository: id, lineage: lineageOf(id, read.edges) };
}
