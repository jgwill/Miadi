#!/usr/bin/env node
// miadi-repomap — a repository's mapping rows beside the sessions that worked in it.
//
//   miadi-repomap list [--hub <path>] [--inventory <dir>] [--lineage <file>] [--json]
//   miadi-repomap show <owner/name> [--hub <path>] [--inventory <dir>] [--lineage <file>] [--json]
//   miadi-repomap lineage [<owner/name>] [--lineage <file>] [--json]
//   miadi-repomap capabilities [<owner/name>] [--capabilities <file>] [--json]
//   miadi-repomap scan <clone>... [--ref <ref>] [--repository <owner/name>] [--by <who>]
//
// `lineage <owner/name>` answers "what did this repository learn from", and
// who learned from it; with no repository it prints every lineage. A lineage
// is not a dependency: `learned-from` names what a repository took from
// another that it carries on its own. --lineage adds a host's JSONL before
// the rows this package ships (default MIADI_REPOSITORY_LINEAGE).
//
// `capabilities <owner/name>` answers what a repository provides: its
// packages, CLIs and skills as capability nodes, each with a `provides` edge.
// `scan` reads a clone's default branch from git objects (never its working
// tree) and prints those rows as JSONL, pending until a person reads them.
// --capabilities adds a host's JSONL before the shipped rows (default
// MIADI_REPOSITORY_CAPABILITIES).
// --hub defaults to MIADI_REPOSITORY_MAPPING_HUB (a jgwill/jgwill clone, or a
// mapping folder); --inventory to MIADI_SESSION_INVENTORY_DIR, else
// ~/workspace/.mino/session-inventory. Read-only.
//
// Exit codes: 0 done, 1 `show`: the repository is in no hub, no record and no lineage, 2 usage error.

import * as os from "node:os";
import { mergeCapabilityRows } from "./capabilities";
import { repositoryCapabilities, repositoryDetail, repositoryLineage, repositoryListing } from "./read";
import { scanRepository } from "./scan";
import type { LineageLink } from "./lineage";
import type { HubState, RepositorySession } from "./types";

const USAGE = [
  "usage: miadi-repomap list [--hub <path>] [--inventory <dir>] [--lineage <file>] [--json]",
  "       miadi-repomap show <owner/name> [--hub <path>] [--inventory <dir>] [--lineage <file>] [--json]",
  "       miadi-repomap lineage [<owner/name>] [--lineage <file>] [--json]",
  "       miadi-repomap capabilities [<owner/name>] [--capabilities <file>] [--json]",
  "       miadi-repomap scan <clone>... [--ref <ref>] [--repository <owner/name>] [--by <who>]",
].join("\n");

const FLAGS: Record<string, readonly string[]> = {
  list: ["hub", "inventory", "lineage", "capabilities", "json"],
  show: ["hub", "inventory", "lineage", "capabilities", "json"],
  lineage: ["lineage", "json"],
  capabilities: ["capabilities", "json"],
  scan: ["ref", "repository", "by"],
};

class UsageError extends Error {}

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
  return `    ${s.date ?? "?"}  ${(s.tmux_session_name ?? s.session_id).padEnd(36)} ${(s.team ?? "-").padEnd(10)} ${s.status ?? "-"}${ending}  ${s.session_id}`;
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
  };
  if (command === "scan") {
    const clones = positional.slice(1);
    if (!clones.length) throw new UsageError("scan needs at least one clone");
    if (clones.length > 1 && value(flags, "repository")) throw new UsageError("--repository names one clone's repository: scan one clone with it");
    const observedBy = value(flags, "by") ?? `miadi-repomap scan (${os.userInfo().username}@${os.hostname()})`;
    const rows = [];
    for (const clone of clones) {
      const result = await scanRepository(clone, { ref: value(flags, "ref"), repository: value(flags, "repository"), observedBy });
      console.error(`${result.repository.replace(/^repository:/, "")} @ ${result.commit.slice(0, 12)} (${result.ref}): ${result.capabilities.length} capabilities`);
      rows.push(...result.capabilities);
    }
    for (const row of mergeCapabilityRows(rows)) console.log(JSON.stringify(row));
    return 0;
  }
  if (command === "capabilities") {
    const answer = repositoryCapabilities(positional[1], { capabilities: options.capabilities });
    for (const i of answer.issues) console.error(`${i.severity} ${i.file ?? ""}${i.line ? `:${i.line}` : ""} — ${i.message}`);
    if (flags.json) {
      console.log(JSON.stringify(answer, null, 2));
      return 0;
    }
    const subject = answer.repository ? short(answer.repository) : "every repository";
    console.log(`${subject} provides ${answer.capabilities.length}: ${answer.counts.package} packages, ${answer.counts.cli} CLIs, ${answer.counts.skill} skills`);
    for (const c of answer.capabilities) {
      const by = answer.repository ? "" : `  (${c.providedBy.map(short).join(", ")})`;
      console.log(`    ${(c.kind ?? "other").padEnd(8)} ${c.name}${by}${c.statement ? ` — ${c.statement}` : ` [${c.status}]`}`);
    }
    return 0;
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
      console.log(`${`${r.owner}/${r.name}`.padEnd(48)} ${String(r.sessions).padStart(4)} sessions  ${(r.last_session ?? "").padEnd(10)}  ${state.padEnd(24)} ${r.teams.join(",") || "-"}`);
    }
    console.error(`${listing.repositories.length} repositories; ${listing.inventory.records} records read from ${listing.inventory.from}, ${listing.inventory.without_repo} without a repo`);
    return 0;
  }
  if (command === "show") {
    if (!positional[1]) throw new UsageError("show needs a repository: owner/name");
    const detail = await repositoryDetail(positional[1], options);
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
      `${r.owner}/${r.name}  ${r.url}`,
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
      ...r.capabilities.map((c) => `    ${(c.kind ?? "other").padEnd(8)} ${c.name}${c.statement ? ` — ${c.statement}` : ` [${c.status}]`}`),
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
