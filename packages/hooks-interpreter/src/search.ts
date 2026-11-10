// search — which sessions said, wrote, ran or committed something, and the moments where.
//
// Guillaume, 2026-11-10: a seat does not read the capture files to find a session,
// because "in the future, you would not have physical access to these sessions". This is
// the door on the host that holds the capture. GET /api/session/search in jgwill/Miadi and
// the connector's search_sessions are the same door for a seat on another host.
//
// It reads through readSession, never grep. As in fleet, two costs are kept apart: the
// SCAN stats every session directory and is complete; the READ goes newest first and stops
// once `limit` sessions matched (or the budget ran out), and `bounds.not_read` names how
// many candidates it left.
//
// Measured 2026-11-10 on gaia: 6,090 session directories hold 4.2 GB of ledgers the reader
// reads by default, 1.6 GB of it tool output (`_claude_PostToolUse.jsonl`). A search parses
// only the lines that hold every word (`lineFilter`), so most of those bytes are scanned
// and never parsed.
//
// What a moment is, by kind:
//   prompt       what a person typed (`prompt.submit`, not a harness or session message)
//   message      a prompt a harness or another session wrote (MACHINE_PROMPT)
//   reply        the main agent's text: each stamped text turn of `_responses_progressive`,
//                and the turn's last message (`assistant.stop`) when no stamped turn holds it
//   command      a command a tool ran (`tool_input.command`)
//   file         a file written: the files-written index, else a write tool's input
//   commit       a commit: the publication index, else what git printed
//   push         a push: the publication index, else what git printed
//   publication  an issue, comment, pull request, page or release the session published
// A term `owner/repo#n` also matches that issue's or pull request's URL, and `#n` in a
// moment whose repository is owner/repo (a commit subject).

import { readdirSync, statSync } from "node:fs";
import { open } from "node:fs/promises";
import { join } from "node:path";

import { promptTextOf } from "./classify";
import { commitsIn, MACHINE_PROMPT, prIn, pushIn } from "./digest";
import { parseDuration, scanRoot } from "./fleet";
import { toolTarget, WRITE_TOOLS } from "./project";
import { DEFAULT_SESSIONDATA_ROOT, parseSessionFileName, readerSkipReason, readSession, type ReadSessionOptions } from "./read";
import { bindingLinePath, joinSessions, readBindingLines, type SessionJoin } from "./sessions";
import type { InterpreterAgent, InterpreterEvent, ReadReport } from "./types";

export const SEARCH_MOMENT_KINDS = ["prompt", "message", "reply", "command", "file", "commit", "push", "publication"] as const;
export type SearchMomentKind = (typeof SEARCH_MOMENT_KINDS)[number];

export const SEARCH_LIMITS = {
  sessions: 10,
  maxSessions: 100,
  moments: 5,
  maxMoments: 50,
  excerptChars: 200,
  /** sessions read at once */
  concurrency: 4
} as const;

/**
 * Ledgers read whole whatever the words: small, stamped, and each line names its prompt,
 * so a prompt's time can be bounded by the first stamped line of the same prompt.
 */
const UNFILTERED_STEMS: ReadonlySet<string> = new Set(["files_written", "publications"]);

export type SearchMoment = {
  kind: SearchMomentKind;
  /** ISO-8601, or null when nothing gave a time. */
  at: string | null;
  /**
   * true: `at` is an upper bound (the ledger's last write, or the first stamped record of
   * the same prompt), not the producer's own stamp. Claude stamps no hook record.
   */
  at_inferred: boolean;
  /** at most SEARCH_LIMITS.excerptChars characters around the first word found */
  excerpt: string;
  /** a file's path, a commit's sha, a publication's URL, or the tool that ran a command */
  ref?: string;
  repo?: string;
  agent: InterpreterAgent;
  /** true when a subagent of the session made it */
  subagent?: boolean;
};

export type SearchSession = {
  session_id: string;
  agent: string | null;
  name?: string;
  team?: string;
  episode?: string;
  host?: string;
  /** newest mtime among the session's files: an upper bound on its last event */
  last_activity: string;
  /** moments that matched, before `moments` capped them */
  matched: number;
  by_kind: Partial<Record<SearchMomentKind, number>>;
  /** newest first, at most `moments` */
  moments: SearchMoment[];
  /** a ledger was cut at the per-file cap; a moment in its tail was not seen */
  truncated: boolean;
};

export type SearchBounds = {
  root: string;
  query: string;
  terms: string[];
  kinds: SearchMomentKind[] | null;
  since: string | null;
  until: string | null;
  team: string | null;
  sessions: string[] | null;
  /** COMPLETE: every session directory under the root was stat'd */
  directories_seen: number;
  /** directories left after the time, team and session filters */
  candidates: number;
  /** candidates read, newest first */
  read: number;
  /** candidates NOT read because `limit` sessions matched first, or the budget ran out */
  not_read: number;
  matched_sessions: number;
  limit: number;
  moments: number;
  /** complete: every candidate was read. limit: `limit` sessions matched. budget: time ran out. */
  stopped: "complete" | "limit" | "budget";
  budget_ms: number | null;
  /** one-line records read in full; the rest were scanned for the words and skipped */
  records_parsed: number;
  records_skipped: number;
  scan_ms: number;
  read_ms: number;
  /** the bound, in a sentence */
  note: string;
};

export type SessionSearch = { sessions: SearchSession[]; bounds: SearchBounds };

export type SearchOptions = Omit<ReadSessionOptions, "lineFilter"> & {
  /** words, `"a phrase"`, `owner/repo#n`; a moment matches when it holds every one */
  query: string;
  /** a duration back from now (45m, 2h, 3d) or a date or ISO time */
  since?: string;
  until?: string;
  /** the binding line's team id (T8) */
  team?: string;
  /** only these session ids (or id prefixes of 8 or more characters) */
  sessions?: string[];
  kinds?: SearchMomentKind[];
  /** sessions to return (default 10, at most 100) */
  limit?: number;
  /** moments per session (default 5, at most 50) */
  moments?: number;
  /** stop reading after this many milliseconds, naming what was not read */
  budgetMs?: number;
  /** test clock */
  now?: number;
};

export type SearchTerm = {
  text: string;
  /** what a raw ledger line must hold for the term to be in it, JSON escapes included */
  line: RegExp;
  /**
   * The same spellings for the gate over a whole ledger, whose bytes are read as latin1:
   * each spelling's UTF-8 bytes read the same way, matched without regard to case.
   */
  gate: RegExp;
  issue?: { repo: string; number: string };
};

const ISSUE_REF = /^([\w.-]+\/[\w.-]+)#(\d+)$/;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The spellings a JSON writer may give a text: raw, JSON-escaped, and ASCII-escaped. */
function jsonForms(text: string): string[] {
  const json = JSON.stringify(text).slice(1, -1);
  const ascii = json.replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`);
  return [...new Set([text, json, ascii])];
}

function flat(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

// A ledger's bytes read as latin1 make a one-byte string, which a case-blind RegExp
// searches about twice as fast as lower-casing it would (measured 2026-11-10 on gaia:
// 1,165 MB in 3.0 s against 6.8 s). Each spelling's UTF-8 bytes are read the same way, so a
// word meets itself. Case-blindness then holds for ASCII letters; a word with other letters
// is also looked for as typed, in lower case and in upper case.
function gateOf(forms: string[]): RegExp {
  const spellings = new Map<string, string>();
  for (const f of forms.flatMap((x) => [x, x.toLowerCase(), x.toUpperCase()])) {
    const latin = Buffer.from(f, "utf8").toString("latin1");
    spellings.set(latin.toLowerCase(), latin);
  }
  return new RegExp([...spellings.values()].map(escapeRegExp).join("|"), "i");
}

/** Whether a ledger's bytes hold every term in one of its spellings, read up to `maxBytes`. */
export async function ledgerHolds(path: string, terms: SearchTerm[], maxBytes: number): Promise<boolean> {
  const handle = await open(path, "r");
  try {
    const size = Math.min((await handle.stat()).size, maxBytes);
    const buffer = Buffer.alloc(size);
    let read = 0;
    while (read < size) {
      const { bytesRead } = await handle.read(buffer, read, size - read, read);
      if (bytesRead === 0) break;
      read += bytesRead;
    }
    const text = buffer.toString("latin1", 0, read);
    return terms.every((t) => t.gate.test(text));
  } finally {
    await handle.close();
  }
}

/**
 * The ledgers of a session that hold every term, or null when none does. A record holds
 * every term of the moment it makes, so a session none of whose ledgers holds them all has
 * no matching moment, and is not read.
 */
export async function ledgersHolding(dir: string, terms: SearchTerm[], options: ReadSessionOptions): Promise<Set<string> | null> {
  const opts = { includeAggregateLedgers: options.includeAggregateLedgers === true, includeTranscripts: options.includeTranscripts === true };
  const maxBytes = options.maxBytesPerFile ?? 64 * 1024 * 1024;
  let names: string[];
  try {
    names = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name);
  } catch {
    return null;
  }
  const holding = new Set<string>();
  for (const name of names) {
    if (readerSkipReason(name, opts)) continue;
    try {
      if (await ledgerHolds(join(dir, name), terms, maxBytes)) holding.add(name);
    } catch {
      // an unreadable ledger is read by readSession, which reports it
      holding.add(name);
    }
  }
  return holding.size > 0 ? holding : null;
}

export function parseQuery(query: string): SearchTerm[] {
  const terms: SearchTerm[] = [];
  for (const m of query.matchAll(/"([^"]+)"|(\S+)/g)) {
    const text = flat(m[1] ?? m[2] ?? "");
    if (!text) continue;
    const issue = ISSUE_REF.exec(text);
    if (issue) {
      const [, repo, number] = issue;
      const forms = [text, `${repo}/issues/${number}`, `${repo}/pull/${number}`, `#${number}`];
      terms.push({ text, line: new RegExp(forms.map(escapeRegExp).join("|"), "i"), gate: gateOf(forms), issue: { repo, number } });
      continue;
    }
    // A record may break a phrase across a newline, which JSON writes as \n: the line
    // must hold the phrase's longest word, and the moment's flattened text the phrase.
    const probe = m[1] ? text.split(" ").sort((a, b) => b.length - a.length)[0] : text;
    const forms = jsonForms(probe);
    terms.push({ text, line: new RegExp(forms.map(escapeRegExp).join("|"), "i"), gate: gateOf(forms) });
  }
  return terms;
}

/** Where the term starts in the moment's text, or -1. `repo` lets `#n` stand for owner/repo#n. */
export function termIndex(term: SearchTerm, lowerText: string, repo: string | null): number {
  if (term.issue) {
    const { repo: r, number: n } = term.issue;
    for (const form of [`${r}#${n}`, `${r}/issues/${n}`, `${r}/pull/${n}`]) {
      const i = lowerText.indexOf(form.toLowerCase());
      if (i >= 0) return i;
    }
    if (repo && repo.toLowerCase() === r.toLowerCase()) {
      const m = new RegExp(`(^|[^\\w/])#${n}(?!\\d)`).exec(lowerText);
      if (m) return m.index + m[1].length;
    }
    return -1;
  }
  return lowerText.indexOf(term.text.toLowerCase());
}

export function excerptAround(text: string, index: number, max: number = SEARCH_LIMITS.excerptChars): string {
  if (text.length <= max) return text;
  const at = index >= 0 && index < text.length ? index : 0;
  const start = Math.max(0, Math.min(at - Math.floor(max / 3), text.length - max));
  return `${start > 0 ? "…" : ""}${text.slice(start, start + max)}${start + max < text.length ? "…" : ""}`;
}

/** A duration back from `now`, or a date: milliseconds since the epoch. */
export function parseInstant(value: string, now: number): number {
  if (/^\d+(?:\.\d+)?\s*[smhdw]$/i.test(value.trim())) return now - parseDuration(value);
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) throw new Error(`cannot read "${value}" as a time — use 45m, 2h, 3d, a date or an ISO time`);
  return ms;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function rec(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

type Candidate = {
  kind: SearchMomentKind;
  at: string | null;
  at_inferred: boolean;
  text: string;
  ref?: string;
  repo?: string;
  agent: InterpreterAgent;
  subagent: boolean;
  seq: number;
};

function textOfContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content
    .map((part) => (rec(part)["type"] === "text" ? (str(rec(part)["text"]) ?? "") : ""))
    .filter(Boolean)
    .join("\n");
}

/** Every moment a session's events hold, before the words are matched. */
export function momentCandidates(events: InterpreterEvent[], report: Pick<ReadReport, "side_ledgers">): Candidate[] {
  const out: Candidate[] = [];
  const indexed = (stem: string) => (report.side_ledgers?.[stem] ?? 0) > 0;
  const base = (e: InterpreterEvent) => ({
    at: e.at,
    at_inferred: e.at_inferred,
    agent: e.agent,
    subagent: Boolean(e.payload["agent_id"]),
    seq: e.seq
  });

  // A prompt's own record carries no time on claude. The first stamped record of the same
  // prompt (a file it wrote, a commit) came after it, so it bounds the prompt more tightly
  // than the ledger's last write.
  const promptBound = new Map<string, string>();
  for (const e of events) {
    const id = str(e.payload["prompt_id"]);
    if (!id || !e.at || e.at_inferred) continue;
    const held = promptBound.get(id);
    if (!held || e.at < held) promptBound.set(id, e.at);
  }

  const replies = new Set<string>();
  for (const e of events) {
    if (e.native_event !== "progressive:assistant" || e.payload["isSidechain"]) continue;
    const text = textOfContent(rec(e.payload["message"])["content"]);
    if (!text.trim()) continue;
    replies.add(flat(text).slice(0, 200));
    out.push({ ...base(e), kind: "reply", text });
  }

  const indexedShas: string[] = [];
  for (const e of events) {
    if (e.mapping_source !== "side_ledger") continue;
    const p = e.payload;
    if (e.native_event === "files_written") {
      const path = str(p["path"]);
      if (!path) continue;
      out.push({ ...base(e), kind: "file", text: `${str(p["kind"]) ?? "written"} ${path}`, ref: path });
    } else if (e.native_event === "publications") {
      const kind = str(p["kind"]) ?? "publication";
      const repo = str(p["repo"]) ?? undefined;
      const url = str(p["url"]) ?? undefined;
      if (kind === "commit") {
        const sha = str(p["sha"]);
        if (sha) indexedShas.push(sha);
        out.push({ ...base(e), kind: "commit", text: `${str(p["subject"]) ?? ""} ${sha ?? ""} ${str(p["branch"]) ?? ""}`, ref: sha ?? url, repo });
      } else if (kind === "push") {
        const range = [str(p["from"]), str(p["to"])].filter(Boolean).join("..");
        out.push({ ...base(e), kind: "push", text: `${str(p["branch"]) ?? ""} ${range} ${str(p["remote"]) ?? ""}`, ref: url, repo });
      } else {
        const label = [str(p["title"]), str(p["action"]), str(p["package"]) && str(p["version"]) ? `${p["package"]}@${p["version"]}` : null]
          .filter(Boolean)
          .join(" ");
        out.push({ ...base(e), kind: "publication", text: `${kind} ${label} ${url ?? ""}`, ref: url, repo });
      }
    }
  }

  const index = indexed("publications");
  for (const e of events) {
    const p = e.payload;
    if (e.canonical_event === "prompt.submit") {
      const text = promptTextOf(p);
      if (!text || !text.trim()) continue;
      const bound = str(p["prompt_id"]) ? promptBound.get(p["prompt_id"] as string) : undefined;
      const at = e.at_inferred && bound && (!e.at || bound < e.at) ? bound : e.at;
      out.push({ ...base(e), at, kind: MACHINE_PROMPT.test(text) ? "message" : "prompt", text });
    } else if (e.canonical_event === "assistant.stop" && !p["agent_id"]) {
      const text = str(p["last_assistant_message"]);
      if (!text || replies.has(flat(text).slice(0, 200))) continue;
      out.push({ ...base(e), kind: "reply", text });
    } else if (e.canonical_event === "tool.before") {
      const tool = str(p["tool_name"]) ?? "tool";
      if (WRITE_TOOLS.has(tool)) {
        if (indexed("files_written")) continue;
        const path = toolTarget(p);
        if (path) out.push({ ...base(e), kind: "file", text: `${tool} ${path}`, ref: path.length <= 300 ? path : undefined });
        continue;
      }
      const command = str(rec(p["tool_input"])["command"]) ?? (typeof p["command"] === "string" ? (p["command"] as string) : null);
      if (command) out.push({ ...base(e), kind: "command", text: command, ref: tool });
    } else if (e.canonical_event === "tool.after" && !index) {
      for (const c of commitsIn(e)) {
        if (indexedShas.some((s) => s.startsWith(c.sha) || c.sha.startsWith(s))) continue;
        out.push({ ...base(e), kind: "commit", text: `${c.subject ?? ""} ${c.sha} ${c.branch ?? ""}`, ref: c.sha });
      }
      const push = pushIn(e);
      if (push) out.push({ ...base(e), kind: "push", text: `${push.branch ?? ""} ${push.lines.join(" ")}` });
      const pr = prIn(e);
      if (pr) out.push({ ...base(e), kind: "publication", text: `pr ${pr.action ?? ""} #${pr.number ?? "?"} ${pr.url ?? ""}`, ref: pr.url ?? undefined });
    }
  }
  return out;
}

/** The moments that hold every term, each with its excerpt. */
export function matchMoments(candidates: Candidate[], terms: SearchTerm[]): (SearchMoment & { seq: number })[] {
  const out: (SearchMoment & { seq: number })[] = [];
  for (const c of candidates) {
    const text = flat(c.text);
    const hay = `${text}\n${c.ref ?? ""}\n${c.repo ?? ""}`.toLowerCase();
    let first = -1;
    let all = true;
    for (const term of terms) {
      const i = termIndex(term, hay, c.repo ?? null);
      if (i < 0) {
        all = false;
        break;
      }
      if (i < text.length && (first < 0 || i < first)) first = i;
    }
    if (!all) continue;
    out.push({
      kind: c.kind,
      at: c.at,
      at_inferred: c.at_inferred,
      excerpt: excerptAround(text, first),
      ...(c.ref ? { ref: c.ref } : {}),
      ...(c.repo ? { repo: c.repo } : {}),
      agent: c.agent,
      ...(c.subagent ? { subagent: true } : {}),
      seq: c.seq
    });
  }
  return out;
}

function clamp(value: number | undefined, fallback: number, max: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(Math.max(Math.trunc(value), 1), max);
}

function inWindow(m: SearchMoment, sinceMs: number | null, untilMs: number | null): boolean {
  if (!m.at) return true;
  const at = Date.parse(m.at);
  if (Number.isNaN(at)) return true;
  // An upper bound before `since` is surely before it; one after `until` may still be in it.
  if (sinceMs !== null && at < sinceMs) return false;
  if (untilMs !== null && at > untilMs && !m.at_inferred) return false;
  return true;
}

function timeOf(at: string | null): number {
  const ms = at ? Date.parse(at) : NaN;
  return Number.isNaN(ms) ? -Infinity : ms;
}

function newestFirst(a: SearchMoment & { seq: number }, b: SearchMoment & { seq: number }): number {
  const t = timeOf(b.at) - timeOf(a.at);
  return t !== 0 && !Number.isNaN(t) ? t : b.seq - a.seq;
}

function joinFor(joins: Map<string, SessionJoin>, id: string, declared: string): SessionJoin | undefined {
  return joins.get(id) ?? joins.get(declared);
}

export async function searchSessions(options: SearchOptions): Promise<SessionSearch> {
  const root = options.root ?? process.env.MIADI_SESSIONDATA_ROOT ?? DEFAULT_SESSIONDATA_ROOT;
  const now = options.now ?? Date.now();
  const terms = parseQuery(options.query ?? "");
  if (terms.length === 0) throw new Error("search needs at least one word");
  const limit = clamp(options.limit, SEARCH_LIMITS.sessions, SEARCH_LIMITS.maxSessions);
  const perSession = clamp(options.moments, SEARCH_LIMITS.moments, SEARCH_LIMITS.maxMoments);
  const sinceMs = options.since ? parseInstant(options.since, now) : null;
  const untilMs = options.until ? parseInstant(options.until, now) : null;
  const kinds = options.kinds && options.kinds.length ? options.kinds : null;
  for (const k of kinds ?? []) {
    if (!(SEARCH_MOMENT_KINDS as readonly string[]).includes(k)) throw new Error(`unknown moment kind "${k}" — use ${SEARCH_MOMENT_KINDS.join(", ")}`);
  }
  const wanted = options.sessions?.map((s) => s.replace(/^session:/, "").trim()).filter(Boolean) ?? [];

  const scanStart = Date.now();
  const all = scanRoot(root);
  const joins = new Map(joinSessions({ lines: readBindingLines(bindingLinePath(root)) }).map((j) => [j.session_id, j]));
  const team = options.team?.trim().toLowerCase() || null;
  // `data/` holds the root's own indexes (the binding line), and a dot folder is a tool's
  // configuration: neither is a session.
  const candidates = all
    .filter((d) => d.id !== "data" && !d.id.startsWith("."))
    .filter((d) => sinceMs === null || d.newestMs >= sinceMs)
    .filter((d) => {
      if (untilMs === null) return true;
      try {
        const born = statSync(d.dir).birthtimeMs;
        return !(born > 0 && born > untilMs);
      } catch {
        return true;
      }
    })
    .filter((d) => wanted.length === 0 || wanted.some((w) => d.id === w || (w.length >= 8 && d.id.startsWith(w))))
    .filter((d) => !team || joins.get(d.id)?.team?.id?.toLowerCase() === team)
    .sort((a, b) => b.newestMs - a.newestMs);
  const scanMs = Date.now() - scanStart;

  const lineFilter = (line: string, stem: string) => UNFILTERED_STEMS.has(stem) || terms.every((t) => t.line.test(line));
  const readOptions: ReadSessionOptions = {
    root,
    ...(options.dedupe !== undefined ? { dedupe: options.dedupe } : {}),
    ...(options.includeAggregateLedgers ? { includeAggregateLedgers: true } : {}),
    ...(options.includeTranscripts ? { includeTranscripts: true } : {}),
    ...(options.maxBytesPerFile ? { maxBytesPerFile: options.maxBytesPerFile } : {}),
    ...(options.maxPendingLines ? { maxPendingLines: options.maxPendingLines } : {}),
    lineFilter
  };
  const readOne = async (dir: string) => {
    const holding = await ledgersHolding(dir, terms, readOptions);
    if (!holding) return { gated: true as const };
    const result = await readSession(dir, {
      ...readOptions,
      fileFilter: (name, stem) => holding.has(name) || UNFILTERED_STEMS.has(stem)
    });
    return { gated: false as const, result };
  };

  const readStart = Date.now();
  const sessions: SearchSession[] = [];
  let read = 0;
  let parsed = 0;
  let skipped = 0;
  let stopped: SearchBounds["stopped"] = "complete";
  for (let i = 0; i < candidates.length; i += SEARCH_LIMITS.concurrency) {
    if (sessions.length >= limit) {
      stopped = "limit";
      break;
    }
    if (options.budgetMs !== undefined && Date.now() - readStart >= options.budgetMs) {
      stopped = "budget";
      break;
    }
    const batch = candidates.slice(i, i + SEARCH_LIMITS.concurrency);
    const results = await Promise.all(batch.map((d) => readOne(d.dir).catch(() => null)));
    for (let j = 0; j < batch.length; j += 1) {
      const d = batch[j];
      const outcome = results[j];
      read += 1;
      if (!outcome || outcome.gated) continue;
      const result = outcome.result;
      parsed += result.report.records_parsed;
      skipped += result.report.filtered_out ?? 0;
      if (sessions.length >= limit) continue;
      const moments = matchMoments(momentCandidates(result.events, result.report), terms)
        .filter((m) => !kinds || kinds.includes(m.kind))
        .filter((m) => inWindow(m, sinceMs, untilMs))
        .sort(newestFirst);
      if (moments.length === 0) continue;
      const join = joinFor(joins, d.id, result.report.session_id);
      const by_kind: Partial<Record<SearchMomentKind, number>> = {};
      for (const m of moments) by_kind[m.kind] = (by_kind[m.kind] ?? 0) + 1;
      sessions.push({
        session_id: d.id,
        agent: join?.agent ?? result.report.agents[0] ?? null,
        ...(join?.name ? { name: join.name } : {}),
        ...(join?.team?.id ? { team: join.team.id } : {}),
        ...(join?.episode?.id ? { episode: join.episode.id } : {}),
        ...(join?.host ? { host: join.host } : {}),
        last_activity: new Date(d.newestMs).toISOString(),
        matched: moments.length,
        by_kind,
        moments: moments.slice(0, perSession).map(({ seq: _seq, ...m }) => m),
        truncated: result.report.truncated_files.length > 0
      });
    }
  }
  const readMs = Date.now() - readStart;
  const notRead = candidates.length - read;

  const bounds: SearchBounds = {
    root,
    query: options.query,
    terms: terms.map((t) => t.text),
    kinds,
    since: options.since ?? null,
    until: options.until ?? null,
    team: options.team ?? null,
    sessions: wanted.length ? wanted : null,
    directories_seen: all.length,
    candidates: candidates.length,
    read,
    not_read: notRead,
    matched_sessions: sessions.length,
    limit,
    moments: perSession,
    stopped,
    budget_ms: options.budgetMs ?? null,
    records_parsed: parsed,
    records_skipped: skipped,
    scan_ms: scanMs,
    read_ms: readMs,
    note: boundsNote(all.length, candidates.length, read, notRead, sessions.length, limit, stopped)
  };
  return { sessions, bounds };
}

function boundsNote(seen: number, candidates: number, read: number, notRead: number, matched: number, limit: number, stopped: SearchBounds["stopped"]): string {
  const parts = [`Scanned all ${seen} session directories; ${candidates} passed the filters and ${read} were read, newest first.`];
  if (stopped === "limit") {
    parts.push(`Stopped at --limit ${limit} matching sessions: ${notRead} older candidate${notRead === 1 ? " was" : "s were"} NOT read — narrow --since or --until to reach them.`);
  } else if (stopped === "budget") {
    parts.push(`Stopped at the time budget: ${notRead} older candidate${notRead === 1 ? " was" : "s were"} NOT read — narrow --since or --until to reach them.`);
  } else {
    parts.push(`Every candidate was read; ${matched} matched.`);
  }
  return parts.join(" ");
}

function age(iso: string | null, now: number): string {
  if (!iso) return "?";
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 90) return `${s}s`;
  if (s < 5400) return `${Math.round(s / 60)}m`;
  if (s < 172_800) return `${Math.round(s / 3600)}h`;
  return `${Math.round(s / 86_400)}d`;
}

/** One block per session, its moments under it, then the bound. */
export function renderSearch(search: SessionSearch, now: number = Date.now()): string[] {
  const lines: string[] = [];
  for (const s of search.sessions) {
    const who = [s.name, s.team && `team ${s.team}`, s.episode && `episode ${s.episode}`, s.host].filter(Boolean).join(" · ");
    const kinds = Object.entries(s.by_kind).map(([k, n]) => `${k} ${n}`).join(", ");
    lines.push(`${s.session_id}  ${age(s.last_activity, now)} ago  ${s.agent ?? "?"}${who ? `  ${who}` : ""}`);
    lines.push(`  ${s.matched} moment${s.matched === 1 ? "" : "s"} (${kinds})${s.matched > s.moments.length ? `, the newest ${s.moments.length} shown` : ""}${s.truncated ? " · a ledger was cut at the per-file cap" : ""}`);
    for (const m of s.moments) {
      const when = m.at ? `${m.at_inferred ? "≤" : " "}${m.at.replace(/\.\d+Z$/, "Z")}` : " (no time)";
      const ref = m.kind === "commit" && m.ref ? `${m.repo ?? ""}@${m.ref.slice(0, 8)} ` : m.kind === "command" && m.ref ? `${m.ref}: ` : "";
      lines.push(`  ${m.kind.padEnd(11)} ${when}  ${ref}${m.excerpt}${m.subagent ? " (subagent)" : ""}`);
    }
  }
  if (search.sessions.length === 0) lines.push(`no session holds ${search.bounds.terms.map((t) => `"${t}"`).join(" and ")}`);
  lines.push("");
  lines.push(`"≤" marks a time that is an upper bound (claude stamps no hook record), not the event's own.`);
  lines.push(search.bounds.note);
  lines.push(
    `scan ${search.bounds.scan_ms}ms · read ${search.bounds.read_ms}ms · ${search.bounds.records_parsed} records parsed, ${search.bounds.records_skipped} skipped without the words`
  );
  return lines;
}
