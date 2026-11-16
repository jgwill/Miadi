// Reading, on Node: the hub (a jgwill/jgwill clone, whose meta mapping reads
// the hubs it registers) and the session inventory. Read-only; nothing here
// writes a mapping or a record.

import { readFileSync } from "node:fs";
import { SHIPPED_LINEAGE_JSONL, SHIPPED_LINEAGE_SOURCE } from "./shipped-lineage";
import { SHIPPED_CAPABILITIES, SHIPPED_CAPABILITIES_SCANS, SHIPPED_CAPABILITIES_SOURCE, SHIPPED_PACKAGES } from "./shipped-capabilities";
import { SHIPPED_HOSTS, SHIPPED_HOSTS_SOURCE } from "./shipped-hosts";
import { PackageReadingSchema, impactOf, type BumpLevel, type ImpactAnswer, type PackageReading } from "./impact";
import { parseWhere, type RepositoryWhere } from "./hosts";
import { CAPABILITY_STAGES, CapabilityFacetSchema, type CapabilityFacet, type CapabilityStage } from "@medicine-wheel/capabilities";
import { CAPABILITY_KINDS, capabilitiesOf, capabilityAddress, kindOf, providesEdges, type CapabilityKind, type ProvidesEdge } from "./capabilities";
import { homedir } from "node:os";
import { join } from "node:path";
import { findMappingDir, readHub } from "@medicine-wheel/developer-repository-mapping/node";
import { parseJsonl, type MappingIssue, type MergedMapping } from "@medicine-wheel/developer-repository-mapping";
import { readInventoryRecords } from "@miadi/hooks-interpreter";
import { capabilitySessions, listRepositories, repositoryView, sessionsByRepository, type CapabilitySession, type SessionsByRepository } from "./join";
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
  /** a capability JSONL read before the shipped rows; default `MIADI_REPOSITORY_CAPABILITIES` */
  capabilities?: string;
  /** a where JSONL (`miadi-repomap where --write`) read before the shipped readings; default `MIADI_REPOSITORY_HOSTS` */
  hosts?: string;
}

export interface WhereRead {
  /** the sources read, in precedence order */
  from: string[];
  readings: RepositoryWhere[];
  issues: MappingIssue[];
}

/** Where repositories live: a host's own readings first, then the readings this package ships. */
export function readWhere(path: string | undefined = process.env.MIADI_REPOSITORY_HOSTS?.trim() || undefined): WhereRead {
  const texts: { text: string; source: string }[] = [];
  const unread: MappingIssue[] = [];
  if (path) {
    try {
      texts.push({ text: readFileSync(path, "utf8"), source: path });
    } catch (error) {
      unread.push({ severity: "error", file: path, message: `hosts not read: ${(error as Error).message}` });
    }
  }
  texts.push({ text: SHIPPED_HOSTS.map((r) => JSON.stringify(r)).join("\n"), source: SHIPPED_HOSTS_SOURCE });
  const parsed = parseWhere(texts);
  return { from: texts.map((t) => t.source), readings: parsed.readings, issues: [...unread, ...parsed.issues] };
}

/** The packages the shipped scan read, with their versions and first-party ranges. */
export function readPackages(file: string | undefined = process.env.MIADI_REPOSITORY_PACKAGES): { packages: PackageReading[]; issues: MappingIssue[] } {
  const packages: PackageReading[] = [];
  const issues: MappingIssue[] = [];
  // A host's own reading first (`mw-repomap capabilities map --packages <file>`): the first to name a package of a repository speaks for it.
  if (file) {
    try {
      const parsed = parseJsonl(readFileSync(file, "utf8"), PackageReadingSchema, file);
      packages.push(...parsed.rows);
      issues.push(...parsed.issues);
    } catch (error) {
      issues.push({ severity: "error", file, message: `could not read: ${(error as Error).message}` });
    }
  }
  const key = (p: PackageReading) => `${p.repository.toLowerCase()}|${p.name}`;
  const named = new Set(packages.map(key));
  SHIPPED_PACKAGES.forEach((row, index) => {
    const parsed = PackageReadingSchema.safeParse(row);
    if (parsed.success) {
      if (!named.has(key(parsed.data))) packages.push(parsed.data);
    } else issues.push({ severity: "error", file: SHIPPED_CAPABILITIES_SOURCE, line: index + 1, message: parsed.error.issues.map((i) => i.message).join("; ") });
  });
  return { packages, issues };
}

export interface ImpactRead {
  scans: typeof SHIPPED_CAPABILITIES_SCANS;
  issues: MappingIssue[];
  impact?: ImpactAnswer;
}

/** What bumping a package touches: what it consumes, who consumes it, which ranges stop reaching the new version. */
export function repositoryImpact(packageOrCapability: string, bump?: BumpLevel): ImpactRead {
  const read = readPackages();
  const impact = impactOf(packageOrCapability, read.packages, bump);
  return { scans: SHIPPED_CAPABILITIES_SCANS, issues: read.issues, ...(impact ? { impact } : {}) };
}

export interface CapabilitiesRead {
  /** the sources read, in precedence order */
  from: string[];
  /** the commits the shipped rows were scanned at */
  scans: typeof SHIPPED_CAPABILITIES_SCANS;
  capabilities: CapabilityFacet[];
  issues: MappingIssue[];
}

/**
 * The capabilities: a host's own JSONL first (`--capabilities` or
 * `MIADI_REPOSITORY_CAPABILITIES`), then the rows this package ships, scanned
 * from the repositories' default branches. The first source to name a
 * capability speaks for it; a later row on the same id is reported and skipped.
 */
export function readCapabilities(
  path: string | undefined = process.env.MIADI_REPOSITORY_CAPABILITIES?.trim() || undefined,
): CapabilitiesRead {
  const issues: MappingIssue[] = [];
  const sources: { rows: unknown[]; source: string }[] = [];
  if (path) {
    try {
      const parsed = parseJsonl(readFileSync(path, "utf8"), CapabilityFacetSchema, path);
      issues.push(...parsed.issues);
      sources.push({ rows: parsed.rows, source: path });
    } catch (error) {
      issues.push({ severity: "error", file: path, message: `capabilities not read: ${(error as Error).message}` });
    }
  }
  sources.push({ rows: [...SHIPPED_CAPABILITIES], source: SHIPPED_CAPABILITIES_SOURCE });
  const capabilities: CapabilityFacet[] = [];
  const seen = new Map<string, string>();
  for (const { rows, source } of sources) {
    rows.forEach((row, index) => {
      const parsed = CapabilityFacetSchema.safeParse(row);
      if (!parsed.success) {
        issues.push({ severity: "error", file: source, line: index + 1, message: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") });
        return;
      }
      // One row per capability and provider: two repositories with one id (a fork and its upstream) each keep their own words.
      const key = `${parsed.data.nodeId}|${parsed.data.providedBy.map((p) => p.toLowerCase()).sort().join(",")}`;
      const earlier = seen.get(key);
      if (earlier) {
        issues.push({ severity: "warning", file: source, nodeId: parsed.data.nodeId, message: `${parsed.data.nodeId} of ${parsed.data.providedBy.join(", ")} is already read from ${earlier}; skipped` });
        return;
      }
      seen.set(key, source);
      capabilities.push(parsed.data);
    });
  }
  return { from: sources.map((s) => s.source), scans: SHIPPED_CAPABILITIES_SCANS, capabilities, issues };
}

export interface CapabilitiesAnswer {
  from: string[];
  scans: typeof SHIPPED_CAPABILITIES_SCANS;
  issues: MappingIssue[];
  /** with a repository: the one asked about */
  repository?: string;
  /** how many of each kind */
  counts: Record<CapabilityKind | "other", number>;
  /** how many at each stage; `unstated` when nobody has said where a capability stands */
  stages: Record<CapabilityStage | "unstated", number>;
  /** with a stage: the one asked about, and only its capabilities are listed */
  stage?: CapabilityStage | "unstated";
  /** each with its kind and the address a person cites it by, for the repository asked about or its first provider */
  capabilities: (CapabilityFacet & { kind?: CapabilityKind; address?: string })[];
  provides: ProvidesEdge[];
}

/** Where a capability stands, `unstated` when nobody has said. */
export const stageOf = (c: CapabilityFacet): CapabilityStage | "unstated" => c.stage?.stage ?? "unstated";

/**
 * "What does this repository provide?", or with no repository, every capability. Reads no hub and no inventory.
 * With `stage`, only the capabilities at that stage: `specified` lists what is written down and not yet built.
 */
export function repositoryCapabilities(repository?: string, options: Pick<ReadOptions, "capabilities"> & { stage?: CapabilityStage | "unstated" } = {}): CapabilitiesAnswer {
  const read = readCapabilities(options.capabilities);
  const id = repository ? (repository.startsWith("repository:") ? repository : `repository:${repository}`) : undefined;
  const provided = id ? capabilitiesOf(id, read.capabilities) : read.capabilities;
  const stages = Object.fromEntries([...CAPABILITY_STAGES, "unstated"].map((k) => [k, 0])) as Record<CapabilityStage | "unstated", number>;
  for (const c of provided) stages[stageOf(c)] += 1;
  const rows = options.stage ? provided.filter((c) => stageOf(c) === options.stage) : provided;
  const counts = Object.fromEntries([...CAPABILITY_KINDS, "other"].map((k) => [k, 0])) as Record<CapabilityKind | "other", number>;
  const capabilities = rows.map((c) => {
    const kind = kindOf(c.nodeId);
    counts[kind ?? "other"] += 1;
    const provider = (id && c.providedBy.find((p) => p.toLowerCase() === id.toLowerCase())) || c.providedBy[0];
    return kind ? { ...c, kind, ...(provider ? { address: capabilityAddress(provider, kind, c.name) } : {}) } : { ...c };
  });
  const provides = providesEdges(rows).filter((e) => !id || e.from.toLowerCase() === id.toLowerCase());
  return { from: read.from, scans: read.scans, issues: read.issues, ...(id ? { repository: id } : {}), counts, stages, ...(options.stage ? { stage: options.stage } : {}), capabilities, provides };
}

/** A capability beside another one, with the address that opens it. */
export interface RelatedCapability {
  relation: "consumes" | "consumed-by" | "ships" | "shipped-by";
  kind: CapabilityKind;
  name: string;
  address: string;
  version?: string;
  /** for `consumes` and `consumed-by`: the range declared */
  range?: string;
}

export interface CapabilityRecord {
  /** the row, with its kind and the address a person cites it by */
  capability: CapabilityFacet & { kind: CapabilityKind; address: string };
  /** `repository:<owner>/<name>`, the provider the address names */
  repository: string;
  /** for a package: its version, the manifest and commit it was read at, and what it consumes and what consumes it */
  impact?: ImpactAnswer;
  /** the capabilities beside it: what a package consumes, what consumes it, the commands it ships, the package a command comes from */
  related: RelatedCapability[];
  scans: typeof SHIPPED_CAPABILITIES_SCANS;
  /** with `sessions`: the sessions whose inventory record names it (used, revised, brought into being), newest first */
  sessions?: CapabilitySession[];
}

/**
 * The capability an address names (`miadi-capability:<owner>/<repo>/<kind>/<name>`):
 * the row of that kind and name that the repository provides, compared
 * case-folded on the repository. Undefined when the registry holds none.
 */
export function findCapability(
  parts: { owner: string; repo: string; kind: string; name: string },
  options: Pick<ReadOptions, "capabilities" | "inventory"> & {
    /** read the session inventory for the sessions whose record names it: session data, for the write tier */
    sessions?: boolean;
  } = {},
): CapabilityRecord | undefined {
  const repository = `repository:${parts.owner}/${parts.repo}`.toLowerCase();
  const read = readCapabilities(options.capabilities);
  for (const c of read.capabilities) {
    const kind = kindOf(c.nodeId);
    if (kind !== parts.kind || c.name !== parts.name) continue;
    const provider = c.providedBy.find((p) => p.toLowerCase() === repository);
    if (!provider) continue;
    // The provider's own reading: a fork, or another repository with a package of the same name, never speaks for it.
    const { packages } = readPackages();
    const own = packages.find((p) => p.name === c.name && p.repository.toLowerCase() === repository);
    const impact = kind === "package" && own ? impactOf(c.name, packages, undefined, { repository: own.repository }) : undefined;
    const related: RelatedCapability[] = [];
    const version = (v?: string) => (v ? { version: v } : {});
    if (impact) {
      for (const l of impact.consumes) related.push({ relation: "consumes", kind: "package", name: l.name, address: capabilityAddress(l.repository, "package", l.name), ...version(l.version), range: l.range });
      for (const l of impact.consumers.filter((x) => x.depth === 1)) related.push({ relation: "consumed-by", kind: "package", name: l.name, address: capabilityAddress(l.repository, "package", l.name), ...version(l.version), range: l.range });
      for (const bin of own?.bins ?? []) related.push({ relation: "ships", kind: "cli", name: bin, address: capabilityAddress(provider, "cli", bin) });
    }
    if (kind === "cli") {
      const shipper = packages.find((p) => p.repository.toLowerCase() === repository && p.bins?.includes(c.name));
      if (shipper) related.push({ relation: "shipped-by", kind: "package", name: shipper.name, address: capabilityAddress(shipper.repository, "package", shipper.name), ...version(shipper.version) });
    }
    const address = capabilityAddress(provider, kind, c.name);
    return {
      capability: { ...c, kind, address },
      repository: provider,
      ...(impact ? { impact } : {}),
      related,
      scans: read.scans,
      ...(options.sessions ? { sessions: capabilitySessions(address, readInventoryRecords(options.inventory ?? inventoryDir())) } : {}),
    };
  }
  return undefined;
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
  capabilities: CapabilitiesRead;
  where: WhereRead;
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
    capabilities: readCapabilities(options.capabilities),
    where: readWhere(options.hosts),
  };
}

export async function repositoryListing(options: ReadOptions = {}): Promise<RepositoryListing> {
  const read = await readMapper(options);
  const all = listRepositories(read.mapping, read.sessions, read.lineage.edges, read.capabilities.capabilities, read.where.readings);
  return {
    hub: read.hub,
    inventory: read.inventory,
    repositories: all.filter((r) => r.host !== "missing"),
    missing: all.filter((r) => r.host === "missing"),
  };
}

export async function repositoryDetail(
  repository: string,
  options: ReadOptions = {},
): Promise<{ hub: HubState; inventory: InventoryState; repository?: RepositoryView }> {
  const read = await readMapper(options);
  const view = repositoryView(
    repository,
    read.mapping,
    read.sessions,
    read.mapping?.sources,
    read.lineage.edges,
    read.capabilities.capabilities,
    read.where.readings,
  );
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
