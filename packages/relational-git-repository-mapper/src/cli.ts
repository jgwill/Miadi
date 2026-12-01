#!/usr/bin/env node
// miadi-repomap — a repository's mapping rows beside the sessions that worked in it.
//
//   miadi-repomap list [--hub <path>] [--inventory <dir>] [--lineage <file>] [--json]
//   miadi-repomap show <owner/name> [--hub <path>] [--inventory <dir>] [--lineage <file>] [--clone <path>] [--json]
//   miadi-repomap lineage [<owner/name>] [--lineage <file>] [--json]
//   miadi-repomap capabilities [<owner/name>] [--stage <stage>] [--capabilities <file>] [--clone <path>] [--json]
//   miadi-repomap scan <clone>... [--ref <ref>] [--repository <owner/name>] [--by <who>] [--packages <file>]
//   miadi-repomap where [<owner/name>...] [--write <file>] [--json]
//   miadi-repomap impact <package> [--bump major|minor|patch] [--json]
//
// `lineage <owner/name>` answers "what did this repository learn from", and
// who learned from it; with no repository it prints every lineage. A lineage
// is not a dependency: `learned-from` names what a repository took from
// another that it carries on its own. --lineage adds a host's JSONL before
// the rows this package ships (default MIADI_REPOSITORY_LINEAGE).
//
// `capabilities <owner/name>` answers what a repository provides: its
// packages, CLIs and skills as capability nodes, each with a `provides` edge.
// `scan` reads a clone's default branch from git objects, its own
// .miadi/capabilities.jsonl first when it holds one (never its working
// tree) and prints those rows as JSONL, pending until a person reads them.
// With a repository, `capabilities` and `show` read its clone on this host
// when there is one: the clone named with --clone, else the one found under
// MIADI_REPOSITORY_CLONES (colon-separated folders holding <owner>/<name> or
// <name>), else beside the hub clone. The clone's own committed
// .miadi/capabilities.jsonl speaks first, at its default branch as last
// fetched, and replaces the shipped rows of that repository.
// --capabilities adds a host's capability map before the shipped rows (default
// MIADI_REPOSITORY_CAPABILITIES): the rows `mw-repomap capabilities map
// <clone>... --out <file>` writes, never a repository's own file. Each capability shows what it achieves,
// where it stands, its specifications and its issues when someone said them;
// --stage <stage> lists only those at one stage (specified, prototype,
// implementation, released, retired, or unstated).
//
// `where` checks where each repository lives, on GitHub (with a token from
// GH_TOKEN, GITHUB_TOKEN or `gh auth token`) or as a bare repository on this
// host (/srv/git, or MIADI_HOST_GIT_ROOTS), for the repositories named or
// every one the mapper names. `list` sets apart the repositories found
// nowhere. `impact` answers what bumping a package touches: what it consumes,
// who consumes it, and which ranges stop reaching the new version.
// --hub defaults to MIADI_REPOSITORY_MAPPING_HUB (a jgwill/jgwill clone, or a
// mapping folder); --inventory to MIADI_SESSION_INVENTORY_DIR, else
// ~/workspace/.mino/session-inventory. Read-only.
//
// Exit codes: 0 done, 1 `show`: the repository is in no hub, no record and no lineage;
// `capabilities`: a file or a clone could not be read, 2 usage error.

import * as os from "node:os";
import { CAPABILITY_STAGES, type CapabilityFacet, type CapabilityStage } from "@medicine-wheel/capabilities";
import { mergeCapabilityRows } from "./capabilities";
import { writeFileSync } from "node:fs";
import { repositoryCapabilitiesLive, repositoryDetail, repositoryImpact, repositoryLineage, repositoryListing } from "./read";
import { checkWhere } from "./where";
import type { BumpLevel } from "./impact";
import { readRepositoryCapabilities } from "./scan";
import type { LineageLink } from "./lineage";
import type { HubState, RepositorySession } from "./types";

const USAGE = [
  "usage: miadi-repomap list [--hub <path>] [--inventory <dir>] [--lineage <file>] [--json]",
  "       miadi-repomap show <owner/name> [--hub <path>] [--inventory <dir>] [--lineage <file>] [--clone <path>] [--json]",
  "       miadi-repomap lineage [<owner/name>] [--lineage <file>] [--json]",
  "       miadi-repomap capabilities [<owner/name>] [--stage <stage>] [--capabilities <file>] [--clone <path>] [--json]",
  "       miadi-repomap scan <clone>... [--ref <ref>] [--repository <owner/name>] [--by <who>] [--packages <file>]",
  "       miadi-repomap where [<owner/name>...] [--write <file>] [--json]",
  "       miadi-repomap impact <package> [--bump major|minor|patch] [--json]",
].join("\n");

const FLAGS: Record<string, readonly string[]> = {
  list: ["hub", "inventory", "lineage", "capabilities", "hosts", "json"],
  show: ["hub", "inventory", "lineage", "capabilities", "hosts", "clone", "json"],
  lineage: ["lineage", "json"],
  capabilities: ["capabilities", "stage", "clone", "json"],
  scan: ["ref", "repository", "by", "packages"],
  where: ["write", "json", "hub", "inventory", "by"],
  impact: ["bump", "json"],
};

class UsageError extends Error {}

/**
 * One capability as a person reads it: its kind, name, stage and statement,
 * then what it achieves, where it is specified, what tracks it, where it is
 * hosted and how a change reaches it, and the episodes that hold it, each when
 * someone said it.
 */
function capabilityLines(c: CapabilityFacet & { kind?: string }, by = ""): string[] {
  return [
    `    ${(c.kind ?? "other").padEnd(8)} ${c.name}${c.stage ? ` (${c.stage.stage})` : ""}${by}${c.statement ? ` — ${c.statement}` : ` [${c.status}]`}`,
    ...(c.achieves ? [`             achieves: ${c.achieves.statement} (${c.achieves.statedBy})`] : []),
    ...(c.specifications ?? []).map((s) => `             specified in ${s}`),
    ...(c.issues?.length ? [`             tracked by ${c.issues.join(", ")}`] : []),
    ...(c.hosting
      ? [
          `             hosted${c.hosting.urls?.length ? ` at ${c.hosting.urls.join(", ")}` : ""}, deployed by ${c.hosting.deployedBy} (${c.hosting.statedBy})`,
          ...(c.hosting.authoredIn ? [`             authored in ${c.hosting.authoredIn}: the copy here is replaced at the next import`] : []),
          ...(c.hosting.change ? [`             change: ${c.hosting.change}`] : []),
        ]
      : []),
    ...(c.episodes?.length ? [`             held by ${c.episodes.join(", ")}`] : []),
    ...(c.commands ?? []).map((command) => `             carries ${command}`),
    ...(c.cli ? [`             a command of ${c.cli}`] : []),
    ...(c.consumers ?? []).map((x) => `             read by ${x.consumer}${x.reads ? `: ${x.reads}` : ""} (${x.statedBy})`),
  ];
}

function parse(argv: string[]) {
  const positional: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      positional.push(arg);
      continue;
    }
    const key = arg.slice(2);
    if (key === "json" || key === "help") {
      flags[key] = true;
      continue;
    }
    const value = argv[++i];
    if (value === undefined || value.startsWith("--") || !value.trim()) throw new UsageError(`--${key} needs a value`);
    flags[key] = value;
  }
  const allowed = FLAGS[positional[0]];
  const unknown = allowed ? Object.keys(flags).filter((k) => !allowed.includes(k)) : [];
  if (unknown.length) throw new UsageError(`${positional[0]} does not take ${unknown.map((k) => `--${k}`).join(", ")}`);
  return { positional, flags };
}

const value = (flags: Record<string, string | true>, key: string) => (typeof flags[key] === "string" ? (flags[key] as string) : undefined);

function hubLine(hub: HubState): string {
  switch (hub.state) {
    case "no-hub":
      return "no mapping yet: no hub configured (MIADI_REPOSITORY_MAPPING_HUB)";
    case "no-mapping-yet":
      return `no mapping yet: ${hub.path} holds no .miadi/repository-mapping/`;
    case "unreadable":
      return `the mapping at ${hub.path} does not read (${hub.errors} errors)`;
    case "read":
      return `mapping read from ${hub.hubs.length} hub(s): ${hub.errors} errors, ${hub.warnings} warnings`;
  }
}

const short = (id: string) => id.replace(/^repository:/, "");

function linkLines(links: readonly LineageLink[]): string[] {
  return links.map((l) => `    ${short(l.repository)}${l.description ? ` — ${l.description}` : ""}  [${l.revision}]`);
}

function sessionLine(s: RepositorySession): string {
  const ending = s.disposition ? ` ending ${s.disposition.decided ?? `${s.disposition.proposed} (proposed)`}` : "";
  const commits = s.commits?.length ? `  commits ${s.commits.join(" ")}` : "";
  return `    ${s.date ?? "?"}  ${(s.tmux_session_name ?? s.session_id).padEnd(36)} ${(s.team ?? "-").padEnd(10)} ${s.status ?? "-"}${ending}  ${s.session_id}${commits}`;
}

async function main(): Promise<number> {
  const { positional, flags } = parse(process.argv.slice(2));
  const command = positional[0];
  if (command === "help" || (!command && flags.help)) {
    console.log(USAGE);
    return 0;
  }
  const options = {
    hub: value(flags, "hub"),
    inventory: value(flags, "inventory"),
    lineage: value(flags, "lineage"),
    capabilities: value(flags, "capabilities"),
    hosts: value(flags, "hosts"),
  };
  // `show` reads the repository's clone on this host for what it provides, as `capabilities` does.
  const live = { live: true, ...(value(flags, "clone") ? { clone: value(flags, "clone") } : {}) };
  if (command === "where") {
    const named = positional.slice(1);
    const listing = named.length ? undefined : await repositoryListing(options);
    const ids = listing ? [...listing.repositories, ...listing.missing].map((r) => r.nodeId) : named;
    const readings = await checkWhere(ids, { checkedBy: value(flags, "by") ?? `miadi-repomap where (${os.userInfo().username}@${os.hostname()})` });
    const write = value(flags, "write");
    if (write) writeFileSync(write, readings.map((r) => JSON.stringify(r)).join("\n") + "\n");
    if (flags.json) console.log(JSON.stringify(readings, null, 2));
    else for (const r of readings) console.log(`${short(r.repository).padEnd(48)} ${r.host.padEnd(10)} ${r.url ?? ""}${r.note ? `  (${r.note})` : ""}`);
    if (write) console.error(`${readings.length} readings written to ${write}`);
    return 0;
  }
  if (command === "impact") {
    if (!positional[1]) throw new UsageError("impact needs a package: @scope/name or capability:package-…");
    const bump = value(flags, "bump");
    if (bump && !["major", "minor", "patch"].includes(bump)) throw new UsageError("--bump is major, minor or patch");
    const read = repositoryImpact(positional[1], bump as BumpLevel | undefined);
    if (flags.json) {
      console.log(JSON.stringify(read, null, 2));
      return read.impact ? 0 : 1;
    }
    const i = read.impact;
    if (!i) {
      console.error(`miadi-repomap: ${positional[1]} is not a package the shipped scan read`);
      return 1;
    }
    const lines = [
      `${i.package.name}${i.package.version ? `@${i.package.version}` : ""}  (${short(i.package.repository)})${i.bump ? `  ${i.bump.level} bump → ${i.bump.to}` : ""}`,
      `  consumes (${i.consumes.length}):`,
      ...i.consumes.map((c) => `    ${c.name}${c.version ? `@${c.version}` : ""}  ${c.range}  (${short(c.repository)})`),
      `  consumed by (${i.consumers.length}):`,
      ...i.consumers.map((c) => `    ${"  ".repeat(c.depth - 1)}${c.name}  ${c.depth === 1 ? c.range : `via ${c.via}`}  (${short(c.repository)})${c.action ? ` — ${c.action}` : ""}`),
    ];
    console.log(lines.join("\n"));
    return 0;
  }
  if (command === "scan") {
    const clones = positional.slice(1);
    if (!clones.length) throw new UsageError("scan needs at least one clone");
    if (clones.length > 1 && value(flags, "repository")) throw new UsageError("--repository names one clone's repository: scan one clone with it");
    const observedBy = value(flags, "by") ?? `miadi-repomap scan (${os.userInfo().username}@${os.hostname()})`;
    const rows = [];
    const packages = [];
    for (const clone of clones) {
      const result = await readRepositoryCapabilities(clone, { ref: value(flags, "ref"), repository: value(flags, "repository"), observedBy });
      for (const i of result.issues) console.error(`${i.severity} ${result.repository.replace(/^repository:/, "")} ${i.file ?? ""}${i.line ? `:${i.line}` : ""} — ${i.message}`);
      console.error(`${result.repository.replace(/^repository:/, "")} @ ${result.commit.slice(0, 12)} (${result.ref}): ${result.capabilities.length} capabilities, from ${result.source === "file" ? "its own .miadi/capabilities.jsonl" : "its files"}`);
      rows.push(...result.capabilities);
      packages.push(...result.packages);
    }
    for (const row of mergeCapabilityRows(rows)) console.log(JSON.stringify(row));
    const packagesFile = value(flags, "packages");
    if (packagesFile) writeFileSync(packagesFile, packages.map((p) => JSON.stringify(p)).join("\n") + "\n");
    return 0;
  }
  if (command === "capabilities") {
    const stage = value(flags, "stage");
    if (stage !== undefined && stage !== "unstated" && !CAPABILITY_STAGES.includes(stage as CapabilityStage)) {
      throw new UsageError(`--stage is one of ${[...CAPABILITY_STAGES, "unstated"].join(", ")}`);
    }
    const clone = value(flags, "clone");
    if (clone && !positional[1]) throw new UsageError("--clone names one repository's clone: give the repository, owner/name");
    const answer = await repositoryCapabilitiesLive(positional[1], {
      capabilities: options.capabilities,
      ...(clone ? { clone } : {}),
      ...(stage ? { stage: stage as CapabilityStage | "unstated" } : {}),
      observedBy: `miadi-repomap capabilities (${os.userInfo().username}@${os.hostname()})`,
    });
    for (const i of answer.issues) console.error(`${i.severity} ${i.file ?? ""}${i.line ? `:${i.line}` : ""} — ${i.message}`);
    // A file or a clone that could not be read is not an answer: the command says so with its exit code.
    const failed = answer.issues.some((i) => i.severity === "error") ? 1 : 0;
    if (flags.json) {
      console.log(JSON.stringify(answer, null, 2));
      return failed;
    }
    const subject = answer.repository ? short(answer.repository) : "every repository";
    if (answer.clone) console.error(`read from ${answer.clone.clone} @ ${answer.clone.commit.slice(0, 12)} (${answer.clone.ref}), ${answer.clone.source === "file" ? "its own .miadi/capabilities.jsonl" : "its files: it holds no capability file"}`);
    const more = [answer.counts.command ? `${answer.counts.command} commands` : "", answer.counts.plugin ? `${answer.counts.plugin} plugins` : ""].filter(Boolean);
    console.log(`${subject} provides ${answer.capabilities.length}${answer.stage ? ` at stage ${answer.stage}` : ""}: ${answer.counts.package} packages, ${answer.counts.cli} CLIs, ${answer.counts.skill} skills, ${answer.counts.decision} decisions, ${answer.counts.app} apps${more.length ? `, ${more.join(", ")}` : ""}`);
    const stated = Object.entries(answer.stages).filter(([k, n]) => k !== "unstated" && n > 0);
    if (stated.length) console.log(`  stages: ${stated.map(([k, n]) => `${n} ${k}`).join(", ")}, ${answer.stages.unstated} unstated`);
    for (const c of answer.capabilities) {
      const by = answer.repository ? "" : `  (${c.providedBy.map(short).join(", ")})`;
      for (const line of capabilityLines(c, by)) console.log(line);
      if (c.address) console.log(`             ${c.address}`);
    }
    return failed;
  }
  if (command === "lineage") {
    const answer = repositoryLineage(positional[1], { lineage: options.lineage });
    for (const i of answer.issues) console.error(`${i.severity} ${i.file ?? ""}${i.line ? `:${i.line}` : ""} — ${i.message}`);
    if (flags.json) {
      console.log(JSON.stringify(answer, null, 2));
      return 0;
    }
    if (answer.graph) {
      for (const e of answer.graph.edges) console.log(`${short(e.from)} learned from ${short(e.to)}${e.description ? ` — ${e.description}` : ""}`);
      console.error(`${answer.graph.edges.length} lineages among ${answer.graph.nodes.length} repositories, read from ${answer.from.join(", ")}`);
      return 0;
    }
    const l = answer.lineage!;
    const lines = [
      `${short(answer.repository!)} learned from (${l.learned_from.length}):`,
      ...(l.learned_from.length ? linkLines(l.learned_from) : ["    no lineage recorded"]),
      `${short(answer.repository!)} taught (${l.taught.length}):`,
      ...(l.taught.length ? linkLines(l.taught) : ["    no lineage recorded"]),
    ];
    console.log(lines.join("\n"));
    return 0;
  }
  if (command === "list") {
    const listing = await repositoryListing(options);
    if (flags.json) {
      console.log(JSON.stringify(listing, null, 2));
      return 0;
    }
    console.error(hubLine(listing.hub));
    for (const r of listing.repositories) {
      const state = r.mapped ? `${r.lifecycle} · ${r.drift}` : "no mapping yet";
      console.log(`${`${r.owner}/${r.name}`.padEnd(48)} ${r.host.padEnd(10)} ${String(r.sessions).padStart(4)} sessions  ${(r.last_session ?? "").padEnd(10)}  ${state.padEnd(24)} ${r.teams.join(",") || "-"}`);
    }
    console.error(`${listing.repositories.length} repositories; ${listing.inventory.records} records read from ${listing.inventory.from}, ${listing.inventory.without_repo} without a repo`);
    if (listing.missing.length) {
      console.error(`named by session records but found nowhere (${listing.missing.length}):`);
      for (const r of listing.missing) console.error(`    ${r.owner}/${r.name}  ${r.sessions} sessions`);
    }
    return 0;
  }
  if (command === "show") {
    if (!positional[1]) throw new UsageError("show needs a repository: owner/name");
    const detail = await repositoryDetail(positional[1], { ...options, ...live });
    if (flags.json) {
      console.log(JSON.stringify(detail, null, 2));
      return detail.repository ? 0 : 1;
    }
    const r = detail.repository;
    if (!r) {
      console.error(`miadi-repomap: ${positional[1]} is in no hub and no inventory record`);
      return 1;
    }
    const lines = [
      `${r.owner}/${r.name}  ${r.url ?? r.where.url ?? ""}  [${r.where.host}${r.where.private ? ", private" : ""}${r.where.archived ? ", archived" : ""}]`,
      r.where.note ? `  where: ${r.where.note}` : "",
      r.repository
        ? `  ${r.repository.lifecycle} · ${r.repository.origin} · ${r.repository.revision}${r.source ? ` · from ${r.source}` : ""}`
        : `  ${hubLine(detail.hub)}`,
      r.reading ? `  git: ${r.reading.reason} (${r.reading.drift})` : "",
      r.repository?.purpose ? `  purpose: ${r.repository.purpose}` : "",
      r.features.length ? `  features (${r.features.length}):` : "",
      ...r.features.map((f) => `    ${f.nodeId} [${f.status}]${f.statement ? ` ${f.statement}` : ""}`),
      r.relations.length ? `  relations (${r.relations.length}):` : "",
      ...r.relations.map((x) => `    ${x.from} ${x.type} ${x.to}`),
      r.lineage.learned_from.length ? `  learned from (${r.lineage.learned_from.length}):` : "",
      ...linkLines(r.lineage.learned_from),
      r.lineage.taught.length ? `  taught (${r.lineage.taught.length}):` : "",
      ...linkLines(r.lineage.taught),
      r.capabilities.length ? `  provides (${r.capabilities.length}):` : "",
      ...r.capabilities.flatMap((c) => capabilityLines(c)),
      r.episodes.length ? `  episodes (${r.episodes.length}):` : "",
      ...r.episodes.map((e) => `    ${e.number !== undefined ? `miadi-chronicle://${e.number}` : e.folder}${e.title ? `  ${e.title}` : ""}  (${e.sessions} sessions)`),
      `  sessions (${r.sessions.length}):`,
      ...r.sessions.map(sessionLine),
    ];
    console.log(lines.filter(Boolean).join("\n"));
    return 0;
  }
  if (!command) throw new UsageError("a command is needed");
  throw new UsageError(`unknown command: ${command}`);
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (error) => {
    console.error(`miadi-repomap: ${(error as Error).message}`);
    if (error instanceof UsageError) {
      console.error(USAGE);
      process.exitCode = 2;
      return;
    }
    process.exitCode = 1;
  },
);
