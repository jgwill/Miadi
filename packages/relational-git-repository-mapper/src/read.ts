// Reading, on Node: the hub (a jgwill/jgwill clone, whose meta mapping reads
// the hubs it registers) and the session inventory. Read-only; nothing here
// writes a mapping or a record.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { SHIPPED_LINEAGE_JSONL, SHIPPED_LINEAGE_SOURCE } from "./shipped-lineage";
import { SHIPPED_CAPABILITIES, SHIPPED_CAPABILITIES_SCANS, SHIPPED_CAPABILITIES_SOURCE, SHIPPED_PACKAGES } from "./shipped-capabilities";
import { SHIPPED_HOSTS, SHIPPED_HOSTS_SOURCE } from "./shipped-hosts";
import { PackageReadingSchema, impactOf, type BumpLevel, type ImpactAnswer, type PackageReading } from "./impact";
import { parseWhere, type RepositoryWhere } from "./hosts";
import { CAPABILITY_STAGES, CapabilityFacetSchema, type CapabilityFacet, type CapabilityStage } from "@medicine-wheel/capabilities";
import { CAPABILITY_KINDS, capabilitiesOf, capabilityAddress, kindOf, providesEdges, type CapabilityKind, type ProvidesEdge } from "./capabilities";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { findMappingDir, originRepository, readHub, readRepositoryCapabilities } from "@medicine-wheel/developer-repository-mapping/node";
import { CAPABILITY_FILE, CAPABILITY_FILE_SCHEMA, parseJsonl, type FeatureFacet, type MappingIssue, type MergedMapping } from "@medicine-wheel/developer-repository-mapping";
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

/**
 * The folders that hold clones on this host, each as `<root>/<owner>/<name>` or
 * `<root>/<name>`: `MIADI_REPOSITORY_CLONES`, colon-separated. Unset, the
 * folders around the hub clone: `…/repos/jgwill/jgwill` sits beside its owner's
 * other clones, so its parent holds `<name>` and its grandparent `<owner>/<name>`.
 * With no hub either, none: a repository is then read only from a clone a person names.
 */
export function cloneRoots(env: Env = process.env): string[] {
  const named = env.MIADI_REPOSITORY_CLONES?.split(":").map((root) => root.trim()).filter(Boolean);
  if (named?.length) return named;
  const hub = hubPath(env);
  if (!hub) return [];
  const clone = resolve(hub.replace(/\/\.miadi\/repository-mapping\/?$/, ""));
  return [dirname(clone), dirname(dirname(clone))];
}

/**
 * The clone of a repository under the roots: the first folder that is a git
 * repository whose `origin` names it, compared case-folded. A folder of the
 * right name that is a clone of something else is never read as it.
 */
export async function findRepositoryClone(repository: string, roots: readonly string[] = cloneRoots()): Promise<string | undefined> {
  const id = (repository.startsWith("repository:") ? repository : `repository:${repository}`).toLowerCase();
  const [owner, name] = id.slice("repository:".length).split("/");
  if (!owner || !name) return undefined;
  for (const root of roots) {
    for (const candidate of [join(root, owner, name), join(root, name)]) {
      if (!existsSync(join(candidate, ".git"))) continue;
      if ((await originRepository(candidate))?.toLowerCase() === id) return candidate;
    }
    // Folder names keep the repository's own spelling (jgwill/Miadi): match the remote, not the case of the path.
    for (const dir of [join(root, owner), root]) {
      let entries: string[] = [];
      try {
        entries = existsSync(dir) ? readdirSync(dir) : [];
      } catch {
        entries = [];
      }
      for (const entry of entries) {
        if (entry.toLowerCase() !== name) continue;
        const candidate = join(dir, entry);
        if (existsSync(join(candidate, ".git")) && (await originRepository(candidate))?.toLowerCase() === id) return candidate;
      }
    }
  }
  return undefined;
}

export interface ReadOptions {
  /** the clone to read one repository's capabilities from, instead of looking for it under {@link cloneRoots} */
  clone?: string;
  /** the folders to look for a repository's clone in; default {@link cloneRoots} */
  clones?: string[];
  /** `repositoryDetail`: read the repository's clone on this host for what it provides. Off by default: it runs git for each file the scan reads. */
  live?: boolean;
  /** hub clone or mapping folder; default {@link hubPath} */
  hub?: string;
  /** inventory directory; default {@link inventoryDir} */
  inventory?: string;
  /** a lineage JSONL read before the shipped one; default `MIADI_REPOSITORY_LINEAGE` */
  lineage?: string;
  /** a capability map (`mw-repomap capabilities map --out`) read before the shipped rows; default `MIADI_REPOSITORY_CAPABILITIES` */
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
      texts.push({ text: readFileSync(/*turbopackIgnore: true*/ path, "utf8"), source: path });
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
      const text = readFileSync(/*turbopackIgnore: true*/ path, "utf8");
      if (isRepositoryCapabilityFile(text)) {
        // One line instead of an error on every row: the two files hold different rows.
        issues.push({ severity: "error", file: path, message: OWN_FILE_NOT_A_MAP });
      } else {
        const parsed = parseJsonl(text, CapabilityFacetSchema, path);
        issues.push(...parsed.issues);
        sources.push({ rows: parsed.rows, source: path });
      }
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

/** What `--capabilities` and `MIADI_REPOSITORY_CAPABILITIES` are told when they are given a repository's own file. */
export const OWN_FILE_NOT_A_MAP =
  `this is a repository's own ${CAPABILITY_FILE}, not a capability map. A map holds one row per capability and provider, written by "mw-repomap capabilities map <clone>... --out <file>". To read one repository from its clone: miadi-repomap capabilities <owner/name> --clone <clone>`;

/** True for the text of a repository's own capability file: its first line is that format's header. */
export function isRepositoryCapabilityFile(text: string): boolean {
  const first = text.replace(/^\uFEFF/, "").split(/\r?\n/, 1)[0] ?? "";
  try {
    return (JSON.parse(first) as { schema?: unknown })?.schema === CAPABILITY_FILE_SCHEMA;
  } catch {
    return false;
  }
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
  return answerCapabilities(readCapabilities(options.capabilities), repository, options.stage);
}

/** One repository's capabilities as its clone holds them at one commit. */
export interface CloneReading {
  /** the clone read */
  clone: string;
  /** `repository:<owner>/<name>`, as the clone's origin names it */
  repository: string;
  ref: string;
  commit: string;
  /** `file` when the commit holds the repository's own capability file, `scan` when only its files were read */
  source: "file" | "scan";
  capabilities: CapabilityFacet[];
  issues: MappingIssue[];
}

/**
 * Read one repository from its clone on this host: the clone named, else the
 * one found under {@link cloneRoots}. Its own committed capability file first,
 * merged with what the commit's files say, at its default branch as last
 * fetched. Undefined when this host holds no clone of it. A clone named that
 * is another repository's is an error and is not read.
 */
export async function readCloneCapabilities(
  repository: string,
  options: Pick<ReadOptions, "clone" | "clones"> & { ref?: string; observedBy?: string } = {},
): Promise<CloneReading | { clone: string; error: string } | undefined> {
  const id = repository.startsWith("repository:") ? repository : `repository:${repository}`;
  const clone = options.clone ?? (await findRepositoryClone(id, options.clones ?? cloneRoots()));
  if (!clone) return undefined;
  try {
    const read = await readRepositoryCapabilities(clone, { ...(options.ref ? { ref: options.ref } : {}), observedBy: options.observedBy ?? "miadi-repomap" });
    if (read.repository.toLowerCase() !== id.toLowerCase()) {
      return { clone, error: `${clone} is a clone of ${read.repository.replace(/^repository:/, "")}, not of ${id.replace(/^repository:/, "")}` };
    }
    return { clone, repository: read.repository, ref: read.ref, commit: read.commit, source: read.source, capabilities: read.capabilities, issues: read.issues };
  } catch (error) {
    return { clone, error: (error as Error).message };
  }
}

/** A map's rows with one repository's replaced by what its clone says: the clone speaks for its repository. */
function withClone(read: CapabilitiesRead, reading: CloneReading): CapabilitiesRead {
  const id = reading.repository.toLowerCase();
  const others = read.capabilities.filter((c) => !c.providedBy.some((p) => p.toLowerCase() === id));
  const where = `${reading.clone} @ ${reading.commit.slice(0, 12)} (${reading.source === "file" ? `its own ${CAPABILITY_FILE}` : "its files; it holds no capability file"})`;
  return {
    ...read,
    from: [where, ...read.from],
    capabilities: [...reading.capabilities, ...others],
    issues: [...reading.issues.map((i) => ({ ...i, file: `${reading.repository.replace(/^repository:/, "")}:${i.file ?? ""}` })), ...read.issues],
  };
}

/**
 * "What does this repository provide?", read from its clone on this host when
 * there is one (jgwill/Miadi#1148): a repository that committed its own
 * capability file is shown as that file says, with no map made by hand. With no
 * clone, or no repository, the answer is {@link repositoryCapabilities}'s.
 */
export async function repositoryCapabilitiesLive(
  repository?: string,
  options: Pick<ReadOptions, "capabilities" | "clone" | "clones"> & { stage?: CapabilityStage | "unstated"; ref?: string; observedBy?: string } = {},
): Promise<CapabilitiesAnswer & { clone?: Pick<CloneReading, "clone" | "ref" | "commit" | "source"> }> {
  const read = readCapabilities(options.capabilities);
  if (!repository) return answerCapabilities(read, repository, options.stage);
  const reading = await readCloneCapabilities(repository, options);
  if (!reading) return answerCapabilities(read, repository, options.stage);
  if ("error" in reading) {
    const answer = answerCapabilities(read, repository, options.stage);
    return { ...answer, issues: [{ severity: "error", file: reading.clone, message: `the clone was not read: ${reading.error}` }, ...answer.issues] };
  }
  return {
    ...answerCapabilities(withClone(read, reading), repository, options.stage),
    clone: { clone: reading.clone, ref: reading.ref, commit: reading.commit, source: reading.source },
  };
}

function answerCapabilities(read: CapabilitiesRead, repository: string | undefined, stage: CapabilityStage | "unstated" | undefined): CapabilitiesAnswer {
  const options = { stage };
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

/** The platform capability a feature realizes, as the hub states it. */
export interface RealizedCapability {
  /** `capability:<slug>` */
  nodeId: string;
  name: string;
  statement?: string;
  /** `repository:<owner>/<name>`, the repositories the hub says provide it */
  providedBy: string[];
}

export interface FeatureRecord {
  /** the hub's row, with the address a person cites it by: `miadi-feature:<owner>/<repo>/<slug>` */
  feature: FeatureFacet & { address: string };
  /** `repository:<owner>/<name>`, as the row spells it */
  repository: string;
  /** the hub that holds the row */
  source?: string;
  /** the platform capability it realizes, when the hub holds that row too */
  realizes?: RealizedCapability;
}

export interface FeatureLookup {
  /** whether a hub is configured and read: `no-hub` says why nothing can be found */
  hub: HubState;
  /** the feature, when the hub holds it */
  record?: FeatureRecord;
}

/** The address of a feature row: `miadi-feature:<owner>/<repo>/<slug>` (`@miadi/inquiry-weave`'s canonical form). */
export function featureAddress(nodeId: string): string | undefined {
  const m = /^feature:([^/#\s]+)\/([^/#\s]+)#([^#\s]+)$/.exec(nodeId);
  return m ? `miadi-feature:${m[1]}/${m[2]}/${m[3]}` : undefined;
}

/**
 * The feature an address names (`miadi-feature:<owner>/<repo>/<slug>`,
 * jgwill/medicine-wheel#195): the row `feature:<owner>/<repo>#<slug>` of the
 * owner hub's `features.jsonl` (`MIADI_REPOSITORY_MAPPING_HUB`, or
 * `options.hub`), compared case-folded on the repository and exactly on the
 * slug, with the platform capability it realizes. A hub that is not
 * configured or cannot be read is said in `hub`, never thrown.
 */
export async function findFeature(
  parts: { owner: string; repo: string; slug: string },
  options: Pick<ReadOptions, "hub"> = {},
): Promise<FeatureLookup> {
  const { hub, mapping } = await readHubState(options.hub ?? hubPath());
  if (!mapping) return { hub };
  const repository = `repository:${parts.owner}/${parts.repo}`.toLowerCase();
  const row = mapping.features.find((f) => f.repository.toLowerCase() === repository && f.nodeId.slice(f.nodeId.indexOf("#") + 1) === parts.slug);
  if (!row) return { hub };
  const address = featureAddress(row.nodeId) ?? `miadi-feature:${parts.owner}/${parts.repo}/${parts.slug}`;
  const capability = row.realizes ? mapping.capabilities.find((c) => c.nodeId === row.realizes) : undefined;
  return {
    hub,
    record: {
      feature: { ...row, address },
      repository: row.repository,
      ...(mapping.sources[row.nodeId] ? { source: mapping.sources[row.nodeId] } : {}),
      ...(capability
        ? { realizes: { nodeId: capability.nodeId, name: capability.name, ...(capability.statement ? { statement: capability.statement } : {}), providedBy: [...(capability.providedBy ?? [])] } }
        : {}),
    },
  };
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
      texts.push({ text: readFileSync(/*turbopackIgnore: true*/ path, "utf8"), source: path });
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
  // The repository asked about is read from its clone on this host when there is one: its own committed file speaks first.
  const reading = options.live || options.clone ? await readCloneCapabilities(repository, options) : undefined;
  if (reading && !("error" in reading)) read.capabilities = withClone(read.capabilities, reading);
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
