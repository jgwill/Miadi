#!/usr/bin/env node
// miadi-repomap — a repository's mapping rows beside the sessions that worked in it.
//
//   miadi-repomap list [--hub <path>] [--inventory <dir>] [--json]
//   miadi-repomap show <owner/name> [--hub <path>] [--inventory <dir>] [--json]
//
// --hub defaults to MIADI_REPOSITORY_MAPPING_HUB (a jgwill/jgwill clone, or a
// mapping folder); --inventory to MIADI_SESSION_INVENTORY_DIR, else
// ~/workspace/.mino/session-inventory. Read-only.
//
// Exit codes: 0 done, 1 the repository is in no hub and no record, 2 usage error.

import { repositoryDetail, repositoryListing } from "./read";
import type { HubState, RepositorySession } from "./types";

const USAGE = [
  "usage: miadi-repomap list [--hub <path>] [--inventory <dir>] [--json]",
  "       miadi-repomap show <owner/name> [--hub <path>] [--inventory <dir>] [--json]",
].join("\n");

const FLAGS: Record<string, readonly string[]> = { list: ["hub", "inventory", "json"], show: ["hub", "inventory", "json"] };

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
  const options = { hub: value(flags, "hub"), inventory: value(flags, "inventory") };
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
