// fleet — one answer across many sessions at once.
//
// 0.1.0 read ONE session at a time, while the human's actual stated pain is
// being "the only entity with visibility across eleven agents". A tool that
// answers one question per invocation leaves him doing the joining, which is the
// job he was trying to put down.
//
// TWO BOUNDS, AND ONLY ONE OF THEM IS A LIMIT.
//
// The SCAN is complete. Every directory under the root is stat'd, including
// every file inside it, and that is what produces `last_activity`. Measured on
// this host: 4,176 directories, full inner stat, **0.85s**. There is no reason
// to sample it, and one very good reason not to —
//
//   A dir-mtime-only prefilter, which is the obvious cheap shortcut, MISSES
//   67% of live sessions. Measured: 6 sessions had file activity in the last
//   hour; only 2 of them had a directory mtime in the last hour, because
//   appending to an existing file does not touch its directory. The four it
//   drops are precisely the long-running agents this command exists to show.
//   A shortcut whose failure mode is "the busiest sessions disappear" is not a
//   shortcut.
//
// The PROJECTION is bounded, because it is the expensive half — measured 5.7s
// for the 25 most recently active sessions, dominated by two multi-megabyte
// streams. `--limit` bounds it and `bounds.not_projected` NAMES what was left
// out. A silent truncation reads as "covered everything", which is the one
// answer this command must never give.

import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import type { CorrectionConfidence } from "./classify";
import { countAgents } from "./agents";
import { interpretSession } from "./interpret";
import type { SessionStatus } from "./project";
import { DEFAULT_SESSIONDATA_ROOT, type ReadSessionOptions } from "./read";
import type { InterpreterAgent } from "./types";

/**
 * Per-file read cap while scanning a fleet, deliberately lower than the
 * single-session default of 64 MiB. A fleet view answers "who needs me", not
 * "what exactly happened", and one 394 MB aggregate ledger would otherwise
 * dominate the whole run. Truncation is still reported per row.
 */
export const FLEET_MAX_BYTES_PER_FILE = 4 * 1024 * 1024;
export const FLEET_DEFAULT_LIMIT = 25;

export type FleetRow = {
  session_id: string;
  session_dir: string;
  agents: InterpreterAgent[];
  /** the agent that wrote the most ledgers here; null when none was attributed. */
  agent: InterpreterAgent | null;
  state: SessionStatus;
  state_detail: string;
  /** newest mtime among the session's files. */
  last_activity: string;
  /**
   * `file-mtime-bound` is an UPPER BOUND on the last event, not the event time.
   * `producer-timestamp` means the stream carried its own clock and this is it.
   */
  last_activity_source: "file-mtime-bound" | "producer-timestamp";
  age_seconds: number;
  mission: string | null;
  prompts: number;
  tool_runs: number;
  in_flight: number;
  corrections: number;
  corrections_disputed: number;
  /** what the correction count is worth; null when there are none. */
  corrections_confidence: CorrectionConfidence | null;
  orphan_agents: number;
  pending_agents: number;
  files: number;
  bytes: number;
  /** at least one file hit FLEET_MAX_BYTES_PER_FILE; its tail was not read. */
  truncated: boolean;
  /** the row was produced despite an error, which is named rather than dropped. */
  error: string | null;
};

export type FleetBounds = {
  root: string;
  /** COMPLETE — every directory under the root was stat'd. */
  directories_seen: number;
  /** how many survived `--since`. */
  directories_matched: number;
  /** how many were actually read and projected. */
  projected: number;
  /** matched but NOT projected because of `--limit`. Never silent. */
  not_projected: number;
  limit: number;
  since: string | null;
  max_bytes_per_file: number;
  scan_ms: number;
  project_ms: number;
  /** the bound, in a sentence, for a human who reads only one line. */
  note: string;
};

export type FleetScan = { rows: FleetRow[]; bounds: FleetBounds };

export type FleetOptions = ReadSessionOptions & {
  /** e.g. "45m", "2h", "3d", "90s". */
  since?: string;
  limit?: number;
};

/** "90s" | "45m" | "2h" | "3d" → milliseconds. Throws on anything else. */
export function parseDuration(value: string): number {
  const m = /^(\d+(?:\.\d+)?)\s*([smhdw])$/i.exec(value.trim());
  if (!m) {
    throw new Error(`cannot read "${value}" as a duration — use forms like 90s, 45m, 2h, 3d`);
  }
  const n = Number(m[1]);
  const unit = m[2].toLowerCase();
  const scale: Record<string, number> = {
    s: 1000,
    m: 60_000,
    h: 3_600_000,
    d: 86_400_000,
    w: 604_800_000
  };
  return n * scale[unit];
}

type DirStat = { id: string; dir: string; newestMs: number; files: number; bytes: number };

/** The complete half: stat every directory and every file inside it. */
export function scanRoot(root: string): DirStat[] {
  let names: string[];
  try {
    names = readdirSync(root);
  } catch {
    return [];
  }
  const out: DirStat[] = [];
  for (const name of names) {
    const dir = join(root, name);
    let newestMs = 0;
    let files = 0;
    let bytes = 0;
    try {
      if (!statSync(dir).isDirectory()) continue;
      for (const file of readdirSync(dir)) {
        try {
          const stat = statSync(join(dir, file));
          if (!stat.isFile()) continue;
          files += 1;
          bytes += stat.size;
          if (stat.mtimeMs > newestMs) newestMs = stat.mtimeMs;
        } catch {
          // unreadable file is not a reason to drop the session
        }
      }
    } catch {
      continue;
    }
    if (files === 0) continue;
    out.push({ id: name, dir, newestMs, files, bytes });
  }
  return out;
}

function dominantAgent(agents: InterpreterAgent[]): InterpreterAgent | null {
  return agents.length > 0 ? agents[0] : null;
}

export async function scanFleet(options: FleetOptions = {}): Promise<FleetScan> {
  const root =
    options.root ?? process.env.MIADI_SESSIONDATA_ROOT ?? DEFAULT_SESSIONDATA_ROOT;
  const limit = options.limit ?? FLEET_DEFAULT_LIMIT;
  const maxBytes = options.maxBytesPerFile ?? FLEET_MAX_BYTES_PER_FILE;
  const sinceMs = options.since ? parseDuration(options.since) : null;
  const now = Date.now();

  const scanStart = Date.now();
  const all = existsSync(/*turbopackIgnore: true*/ root) ? scanRoot(root) : [];
  const scanMs = Date.now() - scanStart;

  const matched = sinceMs === null ? all : all.filter((d) => now - d.newestMs <= sinceMs);
  matched.sort((a, b) => b.newestMs - a.newestMs);
  const selected = matched.slice(0, limit);

  const projectStart = Date.now();
  const rows: FleetRow[] = [];
  for (const entry of selected) {
    rows.push(await projectRow(entry, { ...options, root, maxBytesPerFile: maxBytes }, now));
  }
  const projectMs = Date.now() - projectStart;

  const notProjected = matched.length - selected.length;
  const bounds: FleetBounds = {
    root,
    directories_seen: all.length,
    directories_matched: matched.length,
    projected: selected.length,
    not_projected: notProjected,
    limit,
    since: options.since ?? null,
    max_bytes_per_file: maxBytes,
    scan_ms: scanMs,
    project_ms: projectMs,
    note: buildBoundsNote(all.length, matched.length, selected.length, notProjected, options.since, limit)
  };

  return { rows, bounds };
}

function buildBoundsNote(
  seen: number,
  matched: number,
  projected: number,
  notProjected: number,
  since: string | undefined,
  limit: number
): string {
  const parts: string[] = [];
  parts.push(
    `Scan is COMPLETE: all ${seen} session director${seen === 1 ? "y" : "ies"} under the root were stat'd, files included.`
  );
  if (since) parts.push(`${matched} had activity within --since ${since}.`);
  parts.push(`${projected} were read and projected.`);
  if (notProjected > 0) {
    parts.push(
      `${notProjected} matched and were NOT projected because of --limit ${limit} — raise it or narrow --since to see them.`
    );
  } else {
    parts.push("Nothing that matched was left unprojected.");
  }
  return parts.join(" ");
}

async function projectRow(
  entry: DirStat,
  options: ReadSessionOptions,
  now: number
): Promise<FleetRow> {
  const base: FleetRow = {
    session_id: entry.id,
    session_dir: entry.dir,
    agents: [],
    agent: null,
    state: "no-events-found",
    state_detail: "",
    last_activity: new Date(entry.newestMs).toISOString(),
    last_activity_source: "file-mtime-bound",
    age_seconds: Math.max(0, Math.round((now - entry.newestMs) / 1000)),
    mission: null,
    prompts: 0,
    tool_runs: 0,
    in_flight: 0,
    corrections: 0,
    corrections_disputed: 0,
    corrections_confidence: null,
    orphan_agents: 0,
    pending_agents: 0,
    files: entry.files,
    bytes: entry.bytes,
    truncated: false,
    error: null
  };

  try {
    const { projection } = await interpretSession(entry.dir, options);
    const agentCounts = countAgents(entry.dir);
    // A stamped stream knows its own last event; an unstamped one does not, and
    // the file mtime stays a bound rather than being quietly promoted.
    const stamped = projection.read.ordering === "producer-timestamps" && projection.last_at;
    return {
      ...base,
      agents: projection.agents,
      agent: dominantAgent(projection.agents),
      state: projection.state.status,
      state_detail: projection.state.detail,
      last_activity: stamped ? (projection.last_at as string) : base.last_activity,
      last_activity_source: stamped ? "producer-timestamp" : "file-mtime-bound",
      age_seconds: stamped
        ? Math.max(0, Math.round((now - Date.parse(projection.last_at as string)) / 1000))
        : base.age_seconds,
      mission: projection.mission?.text ?? null,
      prompts: projection.prompts.length,
      tool_runs: projection.tool_runs.length,
      in_flight: projection.tool_runs.filter((r) => r.outcome === "in-flight").length,
      corrections: projection.corrections.length,
      corrections_disputed: projection.corrections_disputed.length,
      corrections_confidence: projection.classification.corrections.floor,
      orphan_agents: agentCounts.orphan_outputs,
      pending_agents: agentCounts.pending_launches,
      truncated: projection.read.truncated_files.length > 0
    };
  } catch (error) {
    return { ...base, error: String(error) };
  }
}

function clip(text: string | null, max: number): string {
  const flat = (text ?? "").replace(/\s+/g, " ").trim();
  if (flat.length === 0) return "—";
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

function age(seconds: number): string {
  if (seconds < 90) return `${seconds}s`;
  if (seconds < 5400) return `${Math.round(seconds / 60)}m`;
  if (seconds < 172_800) return `${Math.round(seconds / 3600)}h`;
  return `${Math.round(seconds / 86_400)}d`;
}

/** One line per session, plus the bound stated out loud. */
export function renderFleet(scan: FleetScan): string[] {
  const lines: string[] = [];
  lines.push(
    `${"age".padEnd(5)} ${"agent".padEnd(8)} ${"state".padEnd(23)} ${"corr".padEnd(9)} ${"orph".padEnd(5)} ${"session"}`
  );
  for (const row of scan.rows) {
    const corrections =
      row.corrections === 0 && row.corrections_disputed === 0
        ? "—"
        : `${row.corrections}${row.corrections_disputed > 0 ? `+${row.corrections_disputed}?` : ""}${
            row.corrections_confidence === "ledger-filename-only" ? "~" : ""
          }`;
    lines.push(
      `${age(row.age_seconds).padEnd(5)} ${(row.agent ?? "—").padEnd(8)} ${row.state.padEnd(23)} ` +
        `${corrections.padEnd(9)} ${String(row.orphan_agents || "—").padEnd(5)} ${row.session_id}`
    );
    lines.push(`${" ".repeat(6)}${clip(row.mission, 108)}`);
    if (row.error) lines.push(`${" ".repeat(6)}ERROR: ${row.error}`);
  }
  lines.push("");
  lines.push(
    `corr = counted +disputed? , "~" means the count rests on a ledger filename only (see \`session --json\`).`
  );
  lines.push(
    `last-activity is a file-mtime UPPER BOUND unless the producer stamped its records.`
  );
  lines.push(scan.bounds.note);
  lines.push(
    `scan ${scan.bounds.scan_ms}ms · project ${scan.bounds.project_ms}ms · per-file cap ${Math.round(scan.bounds.max_bytes_per_file / 1024 / 1024)} MiB`
  );
  return lines;
}
