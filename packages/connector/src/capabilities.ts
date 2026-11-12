/**
 * Capabilities in a mission and in its completion (jgwill/Miadi#993, C6 to C10).
 *
 * A mission names the capabilities it reaches: `uses`, `revises`,
 * `brings-into-being`, each by its `miadi-capability://` address, checked against
 * the registry (`@miadi/relational-git-repository-mapper`'s `findCapability`).
 * Its completion names the capabilities its commits changed, read from the
 * commits themselves (`capabilitiesOfCommit` on a clone of the repository) and
 * set against what the mission declared, never from the agent's own account.
 * Approving a completion files the holdings in the episode the mission names.
 *
 * This file holds the pure parts: resolving, comparing, the sentences a person
 * reads before the click, and the missions a capability has. The ledger and the
 * Miadi door are the callers' (tools.ts, approve.ts, Miadi's /research).
 */
import { z } from "zod";
import { capabilitiesOfCommit, CommitReadError, findCapability, impactOf, readCapabilities, readPackages, type CommitCapabilities, type PackageReading } from "@miadi/relational-git-repository-mapper";
import { capabilityCitation, capabilityPageRoute, parseCapabilityUri } from "@miadi/inquiry-weave/references";
import type { ConnectorRecord } from "./records.js";
import { classifyOutput } from "./mission-result.js";

export const CAPABILITY_RELATIONS = ["uses", "revises", "brings-into-being"] as const;
export type CapabilityRelation = (typeof CAPABILITY_RELATIONS)[number];
export const MAX_CAPABILITIES = 20;

/** What a tool accepts: the address and how the mission reaches it. */
export const capabilitiesInput = z
  .array(
    z.object({
      address: z.string().min(1).max(400).describe("miadi-capability://<owner>/<repo>/<kind>/<name>, as the capability's page and the registry spell it."),
      relation: z.enum(CAPABILITY_RELATIONS).describe("uses: the mission depends on it as it is. revises: its commits change it. brings-into-being: it has no row in the registry yet and the mission makes it."),
    }),
  )
  .max(MAX_CAPABILITIES)
  .describe(
    "The capabilities this mission reaches, up to 20. Each address is checked against the registry: one it does not hold is refused by name and nothing is stored, except under brings-into-being. The person sees them before deciding, and the completion's commits are read against them.",
  );

/** A capability as a mission stores it. */
export interface DeclaredCapability {
  /** `miadi-capability://<owner>/<repo>/<kind>/<name>` */
  address: string;
  relation: CapabilityRelation;
  kind: string;
  name: string;
  /** whether the registry held a row for it when the mission named it */
  in_registry: boolean;
}

export interface CapabilityRefusal {
  address: string;
  code: "not_an_address" | "not_in_registry" | "named_twice" | "registry_unreadable";
  message: string;
}

type Parts = { owner: string; repo: string; kind: string; name: string };
export type CapabilityFinder = (parts: Parts) => unknown;

/** The key two spellings of one address share: owner and repository are case-folded, as the registry compares them. */
export function capabilityKey(address: string): string | undefined {
  const p = parseCapabilityUri(address);
  return p ? `${p.owner.toLowerCase()}/${p.repo.toLowerCase()}/${p.kind}/${p.name}` : undefined;
}

/**
 * Each declared address resolved against the registry. A refusal names the address;
 * the caller stores nothing when any exists. A capability named twice is refused, so
 * a mission says once how it reaches each.
 */
export function resolveCapabilities(
  input: ReadonlyArray<{ address: string; relation: CapabilityRelation }>,
  find: CapabilityFinder = (parts) => findCapability(parts),
): { declared: DeclaredCapability[]; refused: CapabilityRefusal[] } {
  const declared: DeclaredCapability[] = [];
  const refused: CapabilityRefusal[] = [];
  const seen = new Set<string>();
  for (const item of input) {
    const parsed = parseCapabilityUri(item.address);
    if (!parsed) {
      refused.push({ address: item.address, code: "not_an_address", message: `${item.address} is not miadi-capability://<owner>/<repo>/<kind>/<name>.` });
      continue;
    }
    const key = capabilityKey(item.address)!;
    const address = capabilityCitation(parsed);
    if (seen.has(key)) {
      refused.push({ address, code: "named_twice", message: `${address} is named twice: say once how the mission reaches it.` });
      continue;
    }
    seen.add(key);
    let held = false;
    let unreadable: string | undefined;
    try {
      held = Boolean(find({ owner: parsed.owner, repo: parsed.repo, kind: parsed.kind, name: parsed.name }));
    } catch (error) {
      unreadable = error instanceof Error ? error.message : String(error);
    }
    if (!held && item.relation !== "brings-into-being") {
      refused.push(
        unreadable !== undefined
          ? { address, code: "registry_unreadable", message: `The registry could not be read, so ${address} is not checked: ${unreadable}` }
          : { address, code: "not_in_registry", message: `The registry holds no row for ${address}. Name it as brings-into-being if the mission makes it, or correct the address.` },
      );
      continue;
    }
    declared.push({ address, relation: item.relation, kind: parsed.kind, name: parsed.name, in_registry: held });
  }
  return { declared, refused };
}

/** The declared capabilities a request record stores, read back tolerantly. */
export function declaredOf(record: Pick<ConnectorRecord, "body"> | undefined): DeclaredCapability[] {
  const raw = (record?.body as { capabilities?: unknown } | undefined)?.capabilities;
  if (!Array.isArray(raw)) return [];
  const out: DeclaredCapability[] = [];
  for (const c of raw) {
    const r = c as Partial<DeclaredCapability> | null;
    if (!r || typeof r.address !== "string" || !(CAPABILITY_RELATIONS as readonly string[]).includes(r.relation as string)) continue;
    const p = parseCapabilityUri(r.address);
    if (!p) continue;
    out.push({ address: capabilityCitation(p), relation: r.relation as CapabilityRelation, kind: p.kind, name: p.name, in_registry: r.in_registry !== false });
  }
  return out;
}

/** The brief's line for the worker: how the mission reaches each capability. Undefined when it names none. */
export function capabilitiesLine(declared: readonly DeclaredCapability[]): string | undefined {
  return declared.length ? declared.map((d) => `${d.relation.replace(/-/g, " ")} ${d.address}${d.in_registry ? "" : " (no row yet)"}`).join(", ") : undefined;
}

// ── what a decision shows before the click ───────────────────────────────────

export interface CapabilityChip {
  address: string;
  relation: CapabilityRelation;
  kind: string;
  name: string;
  /** `/capabilities/<owner>/<repo>/<kind>/<name>` */
  route: string;
  in_registry: boolean;
  /** A package marked `revises`: the consumers `miadi-repomap impact <package> --bump minor` answers, at any depth. */
  dependents?: number;
}

export function routeOf(address: string): string | undefined {
  const p = parseCapabilityUri(address);
  return p ? capabilityPageRoute(p) : undefined;
}

/** Each declared capability as a chip: its page, its relation and, for a revised package, its dependents. */
export function chipsOf(declared: readonly DeclaredCapability[], o: { packages?: () => readonly PackageReading[] } = {}): CapabilityChip[] {
  let packages: readonly PackageReading[] | undefined;
  const read = () => (packages ??= (o.packages ?? (() => readPackages().packages))());
  return declared.flatMap((d) => {
    const parts = parseCapabilityUri(d.address);
    if (!parts) return [];
    const chip: CapabilityChip = { address: d.address, relation: d.relation, kind: d.kind, name: d.name, route: capabilityPageRoute(parts), in_registry: d.in_registry };
    if (d.kind === "package" && d.relation === "revises" && d.in_registry) {
      try {
        const all = read();
        const repository = `repository:${parts.owner}/${parts.repo}`.toLowerCase();
        const own = all.find((p) => p.name === d.name && p.repository.toLowerCase() === repository);
        const impact = own ? impactOf(d.name, [...all], "minor", { repository: own.repository }) : undefined;
        if (impact) chip.dependents = impact.consumers.length;
      } catch {
        // dependents are an aid: a registry that cannot answer leaves the chip without them
      }
    }
    return [chip];
  });
}

// ── what a completion's commits changed ──────────────────────────────────────

export type CommitState = "read" | "no capability row" | "unread";

export interface CommitReading {
  /** the output as the agent submitted it */
  ref: string;
  /** `owner/repo@sha` */
  commit: string;
  /** the full sha, when the clone resolved it */
  sha?: string;
  state: CommitState;
  /** why it was not read, in words that name no host path */
  reason?: string;
  reason_code?: string;
  /** every file changed was a lockfile, or a package.json whose version and ranges alone moved */
  skipped?: "versions-only";
  files?: number;
  capabilities: Array<{ address: string; kind: string; name: string; version?: string; files: string[] }>;
}

export interface HoldingPlan {
  /** `miadi-capability://<owner>/<repo>/<kind>/<name>` */
  capability: string;
  relation: CapabilityRelation;
  /** the version as read at the commit; absent when no commit read one */
  version?: string;
  /** `owner/repo@<sha>` of the commits that changed it, and `session:<uuid>` */
  evidence: string[];
  /** `changed`: a commit changed it. `declared`: the mission named it and no commit contradicts it. */
  basis: "changed" | "declared";
}

export interface ChangedCapabilities {
  read_at: string;
  /** the mission record this completion closes, when it names one */
  mission?: string;
  commits: CommitReading[];
  /** every commit was read: the three lists are whole. Otherwise a capability changed in an unread commit is missing from them. */
  complete: boolean;
  declared_and_changed: Array<{ address: string; relation: CapabilityRelation }>;
  declared_not_changed: Array<{ address: string; relation: CapabilityRelation }>;
  changed_not_declared: Array<{ address: string }>;
  /** `miadi-chronicle://<n>`: the one episode the mission names */
  episode?: string;
  /** why no holding is filed, when the mission names no episode or several */
  episode_note?: string;
  /** what approving files in the episode */
  holdings: HoldingPlan[];
  /** declared as revised and shown by no commit: not filed */
  not_filed: Array<{ address: string; relation: CapabilityRelation }>;
}

const SHA = /^[0-9a-f]{7,40}$/i;
const OWNER_REPO_SHA = /^([\w.-]+)\/([\w.-]+)@([0-9a-f]{7,40})$/i;
const EVIDENCE_OK = /^[^\s\u0000-\u001f\u007f-\u009f]{1,200}$/;
const VERSION_OK = /^[0-9A-Za-z][0-9A-Za-z.+-]{0,63}$/;

/** The outputs that name a commit: a commit URL, `owner/repo@sha`, or a pull request or issue with the commit's sha in `git_sha`. A file's blob sha names no commit. */
export function commitOutputsOf(outputs: ReadonlyArray<{ ref: string; git_sha?: string }>): Array<{ ref: string; repository: string; sha: string }> {
  const out: Array<{ ref: string; repository: string; sha: string }> = [];
  const seen = new Set<string>();
  for (const o of outputs) {
    const ref = (o.ref ?? "").trim();
    let found: { repository: string; sha: string } | undefined;
    const explicit = OWNER_REPO_SHA.exec(ref);
    if (explicit) found = { repository: `${explicit[1]}/${explicit[2]}`, sha: explicit[3]! };
    else {
      const c = classifyOutput(ref);
      if (c.type === "commit" && c.repository && c.commit) found = { repository: c.repository, sha: c.commit };
      else if (c.type === "issue_or_pr" && c.repository && o.git_sha && SHA.test(o.git_sha)) found = { repository: c.repository, sha: o.git_sha };
    }
    if (!found) continue;
    const key = `${found.repository.toLowerCase()}@${found.sha.slice(0, 7).toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ref, ...found });
  }
  return out;
}

/** Where each repository's clone lives on this host: `MIADI_CONNECTOR_CLONES="owner/repo=/path,…"`; jgwill/Miadi defaults to `MIADI_SRC`, else the service's working folder. */
export function clonesFromEnv(env: NodeJS.ProcessEnv = process.env): (repository: string) => string | undefined {
  const map = new Map<string, string>();
  const fallback = env.MIADI_SRC?.trim() || process.cwd();
  map.set("jgwill/miadi", fallback);
  for (const pair of (env.MIADI_CONNECTOR_CLONES ?? "").split(",")) {
    const at = pair.indexOf("=");
    if (at > 0 && pair.slice(at + 1).trim()) map.set(pair.slice(0, at).trim().toLowerCase(), pair.slice(at + 1).trim());
  }
  return (repository) => map.get(repository.toLowerCase());
}

const REASONS: Record<string, string> = {
  "not-a-commit-ref": "the reference is not owner/repo@sha",
  "clone-not-of-repository": "the host's clone has an origin that names another repository",
  "commit-not-in-clone": "the host's clone does not hold the commit",
};

export interface ReadChangedInput {
  outputs: ReadonlyArray<{ ref: string; git_sha?: string }>;
  sessionId: string;
  /** the folded mission record, when the completion names one that exists */
  mission?: ConnectorRecord;
  missionId?: string;
  clones: (repository: string) => string | undefined;
  /** default: `capabilitiesOfCommit` over the registry's rows, read once */
  readCommit?: (ref: string, clone: string) => CommitCapabilities;
  now?: () => Date;
}

/**
 * What the commits of a completion changed, set against what its mission declared.
 * Undefined when no output names a commit. Each commit is read by the mapper from the
 * clone; a commit it cannot read is `unread` with the reason, and the comparison says
 * it is not whole.
 */
export function readChangedCapabilities(i: ReadChangedInput): ChangedCapabilities | undefined {
  const commits = commitOutputsOf(i.outputs);
  if (!commits.length) return undefined;
  let rows: ReturnType<typeof readCapabilities>["capabilities"] | undefined;
  const readCommit = i.readCommit ?? ((ref: string, clone: string) => capabilitiesOfCommit(ref, clone, { rows: (rows ??= readCapabilities().capabilities) }));

  const readings: CommitReading[] = commits.map((c) => {
    const commit = `${c.repository}@${c.sha}`;
    const clone = i.clones(c.repository);
    if (!clone) return { ref: c.ref, commit, state: "unread", reason_code: "no-clone", reason: `this host holds no clone of ${c.repository}`, capabilities: [] };
    try {
      const r = readCommit(commit, clone);
      const capabilities = r.capabilities.map((x) => ({ address: x.address, kind: x.kind, name: x.name, ...(x.version ? { version: x.version } : {}), files: x.files }));
      return {
        ref: c.ref,
        commit,
        sha: r.sha,
        state: capabilities.length ? "read" : "no capability row",
        ...(r.skipped ? { skipped: r.skipped } : {}),
        files: r.files.length,
        capabilities,
      } satisfies CommitReading;
    } catch (error) {
      if (error instanceof CommitReadError) return { ref: c.ref, commit, state: "unread", reason_code: error.code, reason: REASONS[error.code] ?? error.code, capabilities: [] };
      return { ref: c.ref, commit, state: "unread", reason_code: "read-failed", reason: "the commit could not be read", capabilities: [] };
    }
  });

  // What the read commits changed, by capability.
  const changed = new Map<string, { address: string; version?: string; commits: string[] }>();
  for (const r of readings) {
    if (r.state !== "read") continue;
    const short = `${r.commit.split("@")[0]}@${(r.sha ?? r.commit.split("@")[1]!).slice(0, 12)}`;
    for (const c of r.capabilities) {
      const key = capabilityKey(c.address);
      if (!key) continue;
      const held = changed.get(key) ?? { address: c.address, commits: [] };
      if (!held.commits.includes(short)) held.commits.push(short);
      if (c.version) held.version = c.version;
      changed.set(key, held);
    }
  }

  const declared = declaredOf(i.mission);
  const declaredKeys = new Map(declared.map((d) => [capabilityKey(d.address)!, d]));
  const declared_and_changed = declared.filter((d) => changed.has(capabilityKey(d.address)!)).map((d) => ({ address: d.address, relation: d.relation }));
  const declared_not_changed = declared.filter((d) => !changed.has(capabilityKey(d.address)!)).map((d) => ({ address: d.address, relation: d.relation }));
  const changed_not_declared = [...changed.entries()].filter(([k]) => !declaredKeys.has(k)).map(([, v]) => ({ address: v.address }));

  // The one episode the mission names, and what approving files in it.
  const episodes = [...new Set((i.mission?.refs ?? []).map((r) => /^miadi-chronicle:(?:\/\/)?(\d+)(?:\b|$)/.exec(r)?.[1]).filter((n): n is string => Boolean(n)))];
  const episode = episodes.length === 1 ? `miadi-chronicle://${episodes[0]}` : undefined;
  const episode_note = !i.mission ? "the completion names no mission, so no episode" : episodes.length === 0 ? "the mission names no episode" : episodes.length > 1 ? `the mission names ${episodes.length} episodes (${episodes.map((n) => `miadi-chronicle://${n}`).join(", ")}): none is chosen for it` : undefined;

  const session = EVIDENCE_OK.test(`session:${i.sessionId}`) ? [`session:${i.sessionId.replace(/^session:/, "")}`] : [];
  const holdings: HoldingPlan[] = [];
  const not_filed: ChangedCapabilities["not_filed"] = [];
  if (episode) {
    for (const [key, c] of changed) {
      const d = declaredKeys.get(key);
      holdings.push({
        capability: c.address,
        relation: d?.relation === "brings-into-being" ? "brings-into-being" : "revises",
        ...(c.version && VERSION_OK.test(c.version) ? { version: c.version } : {}),
        evidence: [...c.commits, ...session],
        basis: "changed",
      });
    }
    const everyCommit = readings.filter((r) => r.state !== "unread").map((r) => `${r.commit.split("@")[0]}@${(r.sha ?? r.commit.split("@")[1]!).slice(0, 12)}`);
    for (const d of declared) {
      if (changed.has(capabilityKey(d.address)!)) continue;
      if (d.relation === "revises") not_filed.push({ address: d.address, relation: d.relation });
      else holdings.push({ capability: d.address, relation: d.relation, evidence: d.relation === "brings-into-being" ? [...everyCommit, ...session] : session, basis: "declared" });
    }
  }
  return {
    read_at: (i.now?.() ?? new Date()).toISOString(),
    ...(i.mission ? { mission: i.mission.id } : i.missionId ? { mission: i.missionId } : {}),
    commits: readings,
    complete: readings.every((r) => r.state !== "unread"),
    declared_and_changed,
    declared_not_changed,
    changed_not_declared,
    ...(episode ? { episode } : {}),
    ...(episode_note ? { episode_note } : {}),
    holdings,
    not_filed,
  };
}

/** The stored `changed_capabilities` of a completion record, when it has a readable one. */
export function changedOf(record: Pick<ConnectorRecord, "body"> | undefined): ChangedCapabilities | undefined {
  const c = (record?.body as { changed_capabilities?: unknown } | undefined)?.changed_capabilities as Partial<ChangedCapabilities> | undefined;
  return c && Array.isArray(c.commits) && Array.isArray(c.holdings) ? (c as ChangedCapabilities) : undefined;
}

const nameOf = (address: string) => parseCapabilityUri(address)?.name ?? address;

/** One sentence: what approving files in the episode, before the person clicks. Empty when nothing is filed. */
export function holdingsSentence(changed: ChangedCapabilities | undefined): string {
  if (!changed || !changed.episode || !changed.holdings.length) return "";
  const list = changed.holdings.map((h) => `${h.relation.replace(/-/g, " ")} ${nameOf(h.capability)}${h.version ? ` ${h.version}` : ""}`).join(", ");
  const n = changed.holdings.length;
  return `Approving also files ${n} capability holding${n === 1 ? "" : "s"} in ${changed.episode} (${list}), each with its commits and the session as evidence.${changed.complete ? "" : " Some commits could not be read, so a capability they changed is not in this list."}`;
}

/** What approving a completion does, for the card, the approval page and /research. */
export function completionEffect(record: Pick<ConnectorRecord, "body">, base: string): string {
  const more = holdingsSentence(changedOf(record));
  return more ? `${base} ${more}` : base;
}

// ── a capability's missions ──────────────────────────────────────────────────

export interface CapabilityMission {
  /** the record: a run request, a work proposal, or a session completion */
  record: string;
  kind: string;
  title: string;
  approval_state: string;
  at: string;
  /** how the mission declared it, for a run or a proposal */
  declared?: CapabilityRelation;
  /** a completion's commits changed it */
  changed?: boolean;
  /** the mission a completion closes */
  mission?: string;
}

const titleOfRecord = (r: ConnectorRecord): string => {
  const b = r.body as Record<string, unknown>;
  const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.replace(/\s+/g, " ").trim().slice(0, 140) : "");
  return text(b.title) || (r.kind === "session_completion_proposal" ? text(b.reason) : "") || text(b.task) || r.kind.replace(/_/g, " ");
};

/** The connector's records that declared or changed one capability, newest first, each with its approval state. */
export function missionsOfCapability(records: readonly ConnectorRecord[], address: string): CapabilityMission[] {
  const key = capabilityKey(address);
  if (!key) return [];
  const out: CapabilityMission[] = [];
  for (const r of records) {
    if (r.kind === "run_request" || r.kind === "work_proposal") {
      const d = declaredOf(r).find((x) => capabilityKey(x.address) === key);
      if (d) out.push({ record: r.id, kind: r.kind, title: titleOfRecord(r), approval_state: r.approval_state ?? "awaiting_approval", at: r.created_at, declared: d.relation });
    } else if (r.kind === "session_completion_proposal") {
      const c = changedOf(r);
      if (c?.commits.some((x) => x.capabilities.some((y) => capabilityKey(y.address) === key))) {
        out.push({ record: r.id, kind: r.kind, title: titleOfRecord(r), approval_state: r.approval_state ?? "awaiting_approval", at: r.created_at, changed: true, ...(c.mission ? { mission: c.mission } : {}) });
      }
    }
  }
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

// ── what the approval page and /research show ────────────────────────────────

export interface ChangedView {
  commits: CommitReading[];
  complete: boolean;
  declared_and_changed: CapabilityChip[];
  declared_not_changed: CapabilityChip[];
  changed_not_declared: CapabilityChip[];
  episode?: string;
  episode_note?: string;
  holdings: HoldingPlan[];
  not_filed: Array<{ address: string; relation: CapabilityRelation }>;
}

/** The three lists of a completion as chips, each with its page. */
export function changedViewOf(changed: ChangedCapabilities): ChangedView {
  const chip = (address: string, relation?: CapabilityRelation): CapabilityChip | undefined => {
    const p = parseCapabilityUri(address);
    return p ? { address, relation: relation ?? "revises", kind: p.kind, name: p.name, route: capabilityPageRoute(p), in_registry: true } : undefined;
  };
  const chips = (list: Array<{ address: string; relation?: CapabilityRelation }>) => list.flatMap((x) => chip(x.address, x.relation) ?? []);
  return {
    commits: changed.commits,
    complete: changed.complete,
    declared_and_changed: chips(changed.declared_and_changed),
    declared_not_changed: chips(changed.declared_not_changed),
    changed_not_declared: chips(changed.changed_not_declared),
    ...(changed.episode ? { episode: changed.episode } : {}),
    ...(changed.episode_note ? { episode_note: changed.episode_note } : {}),
    holdings: changed.holdings,
    not_filed: changed.not_filed,
  };
}

// ── landing the holdings ─────────────────────────────────────────────────────

export interface LandedHolding {
  capability: string;
  relation: CapabilityRelation;
  version?: string;
  ok: boolean;
  /** the door's answer: the HTTP status, or the failure */
  status?: number;
  message?: string;
}

/**
 * Files each holding through POST /api/chronicle/episodes/<ref>/capabilities, one by one: the door
 * lands each in the chronicle. `post` is the approver's own call to Miadi, so Miadi applies their
 * permissions. A holding the door refuses is reported, the rest still land.
 */
export async function landHoldings(
  changed: ChangedCapabilities,
  post: (path: string, body: Record<string, unknown>) => Promise<unknown>,
): Promise<{ episode?: string; landed: LandedHolding[]; failed: LandedHolding[] }> {
  const number = changed.episode ? /(\d+)$/.exec(changed.episode)?.[1] : undefined;
  if (!number || !changed.holdings.length) return { ...(changed.episode ? { episode: changed.episode } : {}), landed: [], failed: [] };
  const landed: LandedHolding[] = [];
  const failed: LandedHolding[] = [];
  for (const h of changed.holdings) {
    const base = { capability: h.capability, relation: h.relation, ...(h.version ? { version: h.version } : {}) };
    try {
      await post(`/api/chronicle/episodes/${number}/capabilities`, { capability: h.capability, relation: h.relation, ...(h.version ? { version: h.version } : {}), evidence: h.evidence });
      landed.push({ ...base, ok: true });
    } catch (error) {
      const status = (error as { status?: number }).status;
      const body = (error as { body?: { message?: string; error?: string } }).body;
      failed.push({ ...base, ok: false, ...(typeof status === "number" ? { status } : {}), message: body?.message ?? body?.error ?? (error instanceof Error ? error.message : String(error)) });
    }
  }
  return { episode: changed.episode, landed, failed };
}
