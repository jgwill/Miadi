// pane — best-effort correlation between a session and a tmux pane, labelled
// honestly, and REFUSING to name a winner when the evidence cannot pick one.
//
// This module is the one MINO.md §9 is about, so it is worth stating the rule
// before the code: *an identifier that cannot distinguish is worse than none.*
// Day 06 of that seat prescribed `pane_pid` as the occupant fingerprint; day 07
// measured it and found the pane's SHELL two levels above the agent, alive
// across three different occupants of the same pane. The check would have passed
// for every occupant it existed to separate, and would have flipped a card from
// `self-declared` to `verified` while never once refusing. That is strictly
// worse than doing nothing, because it launders a guess into a guarantee and
// removes the doubt that was doing the protecting.
//
// SO: THE JOIN KEY IS NOT IN THE DATA, AND THIS MODULE SAYS SO.
//
//   `TMUX_PANE` is present in 5 of 8 live agent environments — measured by a
//   sibling lane, tracked as jgwill/binscripts#158. NO PRODUCER HOOK WRITES IT
//   INTO ANY EVENT. Verified here independently on session
//   d988364c-3eb9-494d-8f92-a72201f96ce0: the string `TMUX_PANE` occurs 63 times
//   across 7 of its ledgers, and every single occurrence is inside a
//   `tool_input` — an agent TYPING a tmux command — never a top-level field a
//   producer wrote. Grepping for the string finds it; that does not make it
//   data.
//
// What is available instead is `cwd`, which every harness does record, and
// `pane_current_path`, which tmux reports. Matching those is EVIDENCE, never
// IDENTITY, and the shape of the real tree says why:
//
//   Measured 2026-08-15 across 48 live panes — 11 share /home/mia/workspace,
//   6 share /a/src/Miadi-18, 4 share /b/trading. So the AMBIGUOUS case is the
//   common case, not the corner case. A correlator that "resolves" it is
//   inventing an occupant.
//
// Therefore `pane_id` is populated on `unique-cwd-match` and on NOTHING else. In
// every other case it is null and `candidates` carries all of them, unnarrowed.
// The temptation this module deliberately refuses is to fall back to the
// session's *dominant* cwd when the full set is ambiguous: narrowing the
// evidence until a winner appears is how a guess becomes a claim.

import { execFileSync } from "node:child_process";

import { readSession, resolveSessionDir, type ReadSessionOptions } from "./read";
import type { InterpreterEvent } from "./types";

export type PaneRecord = {
  pane_id: string;
  session_name: string;
  path: string;
};

/**
 * `ambiguous` is reported with its arity in `reason` (`ambiguous-3-panes`), which
 * is the vocabulary the caller reads. `no-cwd-recorded` is separate from
 * `no-match` on purpose: "the panes do not match" and "we never had a key to
 * match with" are different facts, and folding the second into the first would
 * be its own small unearned claim.
 */
export type PaneConfidence =
  | "unique-cwd-match"
  | "ambiguous"
  | "no-match"
  | "no-cwd-recorded"
  | "tmux-unavailable";

export type SessionCwd = { path: string; records: number };

export type PaneCorrelation = {
  session_id: string;
  session_dir: string;
  /** ONLY ever set on `unique-cwd-match`. Null in every other case. */
  pane_id: string | null;
  confidence: PaneConfidence;
  /** `unique-cwd-match` | `ambiguous-N-panes` | `no-match` | `no-cwd-recorded` | `tmux-unavailable` */
  reason: string;
  /** every pane that matched. Never narrowed to a winner. */
  candidates: PaneRecord[];
  /** the cwds this session recorded, most-recorded first. */
  session_cwds: SessionCwd[];
  panes_seen: number;
  /** what was actually compared. Named so nobody mistakes it for an identifier. */
  join_key: "pane_current_path == recorded cwd";
  /** always false. cwd is shared by construction; it cannot identify an occupant. */
  join_key_is_authoritative: false;
  /** the sentence that must travel with any use of `pane_id`. */
  caveat: string;
  /** present when tmux could not be reached. */
  error: string | null;
};

const CAVEAT_UNIQUE =
  "One pane's cwd matches this session's; that is evidence, not identity. A pane's cwd changes with a single `cd`, and two agents in one directory are indistinguishable by it. The field that would settle this is TMUX_PANE, which is in 5 of 8 live agent environments and in NO event on disk — jgwill/binscripts#158.";
const CAVEAT_AMBIGUOUS =
  "Several panes sit in a directory this session recorded. All of them are listed and none is chosen; picking the 'most likely' would manufacture an occupant. Measured on this host, 11 live panes share /home/mia/workspace alone.";
const CAVEAT_NO_MATCH =
  "No live pane's cwd matches anything this session recorded. The session may have ended, may run outside tmux, or its pane may have been `cd`'d elsewhere since.";
const CAVEAT_NO_CWD =
  "This session recorded no cwd at all, so there was never a key to join on. This is not 'no match' — nothing was compared.";
const CAVEAT_NO_TMUX =
  "tmux could not be reached, so no correlation was attempted. Nothing here is a statement about where the session runs.";

export type ListPanesResult = { panes: PaneRecord[]; error: string | null };

/** `tmux list-panes -a`, parsed. Never throws; a missing tmux is a named state. */
export function listTmuxPanes(): ListPanesResult {
  let raw: string;
  try {
    raw = execFileSync(
      "tmux",
      ["list-panes", "-a", "-F", "#{pane_id} #{session_name} #{pane_current_path}"],
      { encoding: "utf8", timeout: 5000, stdio: ["ignore", "pipe", "pipe"] }
    );
  } catch (error) {
    const message =
      error instanceof Error && "status" in error
        ? `tmux exited non-zero (no server running?): ${error.message}`
        : String(error);
    return { panes: [], error: message };
  }
  const panes: PaneRecord[] = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const m = /^(%\d+)\s+(\S+)\s+(.*)$/.exec(trimmed);
    if (!m) continue;
    panes.push({ pane_id: m[1], session_name: m[2], path: m[3].trim() });
  }
  return { panes, error: null };
}

/** Every distinct `cwd` a session's records carry, most-recorded first. */
export function sessionCwds(events: InterpreterEvent[]): SessionCwd[] {
  const counts = new Map<string, number>();
  for (const event of events) {
    const value = event.payload["cwd"];
    if (typeof value === "string" && value.length > 0) {
      counts.set(value, (counts.get(value) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([path, records]) => ({ path, records }))
    .sort((a, b) => b.records - a.records || a.path.localeCompare(b.path));
}

/** Trailing slashes only; no realpath, because a symlinked path is a different claim. */
function normalizePath(path: string): string {
  return path.length > 1 ? path.replace(/\/+$/, "") : path;
}

export type CorrelatePaneOptions = ReadSessionOptions & {
  /** inject a pane list — the ambiguity test needs no tmux to prove its point. */
  panes?: PaneRecord[];
  /** inject the pane source itself, errors included. */
  listPanes?: () => ListPanesResult;
  /** skip the read when the caller already has the cwds. */
  cwds?: SessionCwd[];
};

/**
 * Pure core: given cwds and panes, decide. Separated from the I/O so the
 * ambiguity rule can be tested exactly, with no tmux and no session on disk.
 */
export function decidePane(
  cwds: SessionCwd[],
  panes: PaneRecord[],
  paneError: string | null
): Pick<
  PaneCorrelation,
  "pane_id" | "confidence" | "reason" | "candidates" | "caveat" | "error"
> {
  if (paneError !== null) {
    return {
      pane_id: null,
      confidence: "tmux-unavailable",
      reason: "tmux-unavailable",
      candidates: [],
      caveat: CAVEAT_NO_TMUX,
      error: paneError
    };
  }
  if (cwds.length === 0) {
    return {
      pane_id: null,
      confidence: "no-cwd-recorded",
      reason: "no-cwd-recorded",
      candidates: [],
      caveat: CAVEAT_NO_CWD,
      error: null
    };
  }

  const wanted = new Set(cwds.map((c) => normalizePath(c.path)));
  const candidates = panes.filter((pane) => wanted.has(normalizePath(pane.path)));

  if (candidates.length === 1) {
    return {
      pane_id: candidates[0].pane_id,
      confidence: "unique-cwd-match",
      reason: "unique-cwd-match",
      candidates,
      caveat: CAVEAT_UNIQUE,
      error: null
    };
  }
  if (candidates.length > 1) {
    // Deliberately NOT narrowed by the dominant cwd, by pane age, or by session
    // name. Every one of those would produce a winner; none of them would
    // produce a fact.
    return {
      pane_id: null,
      confidence: "ambiguous",
      reason: `ambiguous-${candidates.length}-panes`,
      candidates,
      caveat: CAVEAT_AMBIGUOUS,
      error: null
    };
  }
  return {
    pane_id: null,
    confidence: "no-match",
    reason: "no-match",
    candidates: [],
    caveat: CAVEAT_NO_MATCH,
    error: null
  };
}

export async function correlatePane(
  idOrDir: string,
  options: CorrelatePaneOptions = {}
): Promise<PaneCorrelation> {
  const dir = resolveSessionDir(idOrDir, options.root);
  const sessionId = dir.split("/").filter(Boolean).pop() ?? dir;

  let cwds = options.cwds ?? null;
  if (cwds === null) {
    const { events } = await readSession(dir, {
      ...options,
      maxBytesPerFile: options.maxBytesPerFile ?? 4 * 1024 * 1024
    });
    cwds = sessionCwds(events);
  }

  const source: ListPanesResult = options.panes
    ? { panes: options.panes, error: null }
    : (options.listPanes ?? listTmuxPanes)();

  const decision = decidePane(cwds, source.panes, source.error);

  return {
    session_id: sessionId,
    session_dir: dir,
    session_cwds: cwds,
    panes_seen: source.panes.length,
    join_key: "pane_current_path == recorded cwd",
    join_key_is_authoritative: false,
    ...decision
  };
}

export function renderPane(correlation: PaneCorrelation): string[] {
  const lines: string[] = [];
  lines.push(`session     ${correlation.session_id}`);
  lines.push(`confidence  ${correlation.confidence}  (${correlation.reason})`);
  lines.push(
    `pane        ${correlation.pane_id ?? "(none — this correlation does not name one)"}`
  );
  lines.push(`panes seen  ${correlation.panes_seen}`);
  lines.push("");
  lines.push(`cwds recorded by this session:`);
  if (correlation.session_cwds.length === 0) {
    lines.push("  (none)");
  } else {
    for (const cwd of correlation.session_cwds.slice(0, 6)) {
      lines.push(`  ${String(cwd.records).padStart(6)} ×  ${cwd.path}`);
    }
  }
  lines.push("");
  lines.push(
    `candidate pane(s): ${correlation.candidates.length === 0 ? "(none)" : ""}`
  );
  for (const pane of correlation.candidates) {
    lines.push(`  ${pane.pane_id.padEnd(6)} ${pane.session_name.padEnd(34)} ${pane.path}`);
  }
  lines.push("");
  lines.push(`join key    ${correlation.join_key} · authoritative: no`);
  lines.push(`caveat      ${correlation.caveat}`);
  if (correlation.error) lines.push(`error       ${correlation.error}`);
  return lines;
}
