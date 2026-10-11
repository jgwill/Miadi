// watch — the interpreter, live.
//
// 0.1.0 claimed to tell a human "what this is becoming WHILE the run is still
// long". It could not: it was a hand-run one-shot with no tail and no clock.
// This module is that claim made true, and its whole design is governed by one
// rule the human already pays for elsewhere:
//
//   NEVER RE-PRINT THE PROJECTION. A watcher that repeats itself is noise, and
//   noise is exactly what the human already has too much of.
//
// So a tick emits only what is NEW since the last emission, and a tick with
// nothing new emits nothing at all.
//
// WHY POLLING, NOT fs.watch. Five producers write into one session directory:
// claude's bash hooks (append + rewrite of `last_*.json`), codex, gemini,
// hermes' python observer, and openclaw's gateway. `fs.watch` here is inotify,
// and inotify is per-inode: a producer that writes via truncate-and-replace, or
// via a temp file plus rename — which the `last_*` snapshots do — hands the
// watcher a stale watch on an unlinked inode and then goes silent forever. On
// top of that these directories are reached through `/src` → `/a/src`, and a
// watch registered through a symlinked path is watched at the resolved inode
// while some producers write through the other spelling. `fs.watch` also
// coalesces and, on some kernels, drops events under load with no error.
// A watcher whose failure mode is SILENCE is worse than one that costs a stat:
// the human reads "nothing new" as "nothing happening". A poll cannot go quiet
// without saying so.
//
// The poll is cheap on purpose: one `readdir` + one `stat` per file per tick
// produces a fingerprint, and the expensive read+project runs ONLY when that
// fingerprint moved. Measured on this host: a full stat pass over all 4,176
// session directories takes 0.85s, so one directory is nothing.

import { existsSync, readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";

import { interpretSession } from "./interpret";
import type {
  Correction,
  Creation,
  Publication,
  PlanProposal,
  Prompt,
  SessionProjection,
  SessionStatus
} from "./project";
import { normalizeText } from "./classify";
import { resolveSessionDir, type ReadSessionOptions } from "./read";

export type StateChange = {
  from: SessionStatus;
  to: SessionStatus;
  detail: string;
};

export type SessionDelta = {
  session_id: string;
  session_dir: string;
  /** 0-based; tick 0 is the baseline. */
  tick: number;
  /** wall clock of the emission, not of the events. */
  at: string;
  /** true only for the first emission — the "you are here" line. */
  baseline: boolean;
  new_prompts: Prompt[];
  new_corrections: Correction[];
  new_disputed_corrections: Correction[];
  new_plans: PlanProposal[];
  /** paths created for the FIRST time; a re-write of a known path is not new. */
  new_paths: Creation[];
  /** publications that appeared in the publication index since the last emission. Since 0.5.0. */
  new_publications?: Publication[];
  /** ledger files that appeared in the directory since the last emission. */
  new_files: string[];
  state_change: StateChange | null;
  tools: { opened: number; resolved: number; in_flight: number };
  /** a state transition, a counted correction or a publication — what `--quiet` prints. */
  significant: boolean;
  /** nothing changed; the driver prints nothing at all. */
  empty: boolean;
};

/**
 * Identity for the diff is CONTENT, never `seq` and never `at`.
 *
 * Both of the obvious keys are traps, and both were checked against the real
 * tree before this was written:
 *
 *   `at` — on an unstamped claude session `at` is the FILE's mtime, so every
 *   record in a file gets a brand-new `at` the moment anything is appended to
 *   it. Keyed on `at`, a single append would re-report every prompt in the file
 *   as new. That is the noise this module exists to prevent, arriving through
 *   the front door.
 *
 *   `seq` — read order across the directory. A new ledger file that sorts
 *   alphabetically early shifts the seq of everything after it, so a whole
 *   session would re-report as new the first time a producer opens a new file.
 *
 * Content keys are stable under both. Genuine repeats (the same words typed
 * twice) are handled by counting occurrences rather than by set membership, so
 * the second one is correctly new.
 */
function newItems<T>(previous: T[], next: T[], key: (item: T) => string): T[] {
  const before = new Map<string, number>();
  for (const item of previous) {
    const k = key(item);
    before.set(k, (before.get(k) ?? 0) + 1);
  }
  const used = new Map<string, number>();
  const fresh: T[] = [];
  for (const item of next) {
    const k = key(item);
    const index = used.get(k) ?? 0;
    used.set(k, index + 1);
    if (index >= (before.get(k) ?? 0)) fresh.push(item);
  }
  return fresh;
}

const promptKey = (p: Prompt): string => normalizeText(p.text);
const correctionKey = (c: Correction): string =>
  `${c.rejected_tool ?? ""}|${normalizeText(c.text)}`;
const planKey = (p: PlanProposal): string => normalizeText(p.summary);
const creationKey = (c: Creation): string => c.path;
const publicationKey = (p: Publication): string =>
  `${p.kind}|${p.url ?? ""}|${p.tool_use_id ?? ""}|${String(p.detail["sha"] ?? "")}`;

/** Pure: the whole of what `watch` decides to say. Fully testable without a clock. */
export function diffProjections(
  previous: SessionProjection | null,
  next: SessionProjection,
  tick = 0,
  at: string = new Date().toISOString()
): SessionDelta {
  const baseline = previous === null;
  const inFlight = next.tool_runs.filter((r) => r.outcome === "in-flight").length;

  if (baseline) {
    return {
      session_id: next.session_id,
      session_dir: next.session_dir,
      tick,
      at,
      baseline: true,
      new_prompts: [],
      new_corrections: [],
      new_disputed_corrections: [],
      new_plans: [],
      new_paths: [],
      new_publications: [],
      new_files: [],
      state_change: null,
      tools: { opened: next.tool_runs.length, resolved: next.tool_runs.length - inFlight, in_flight: inFlight },
      significant: true,
      empty: false
    };
  }

  const previousFiles = new Set(previous.read.files_read);
  const newFiles = next.read.files_read.filter((f) => !previousFiles.has(f));
  const newPrompts = newItems(previous.prompts, next.prompts, promptKey);
  const newCorrections = newItems(previous.corrections, next.corrections, correctionKey);
  const newDisputed = newItems(
    previous.corrections_disputed,
    next.corrections_disputed,
    correctionKey
  );
  const newPlans = newItems(previous.plans_proposed, next.plans_proposed, planKey);
  const newPaths = newItems(previous.creations, next.creations, creationKey);
  const newPublications = newItems(previous.publications ?? [], next.publications ?? [], publicationKey);

  const stateChange: StateChange | null =
    previous.state.status === next.state.status
      ? null
      : { from: previous.state.status, to: next.state.status, detail: next.state.detail };

  const tools = {
    opened: next.tool_runs.length - previous.tool_runs.length,
    resolved:
      next.tool_runs.filter((r) => r.outcome !== "in-flight").length -
      previous.tool_runs.filter((r) => r.outcome !== "in-flight").length,
    in_flight: inFlight
  };

  const empty =
    newPrompts.length === 0 &&
    newCorrections.length === 0 &&
    newDisputed.length === 0 &&
    newPlans.length === 0 &&
    newPaths.length === 0 &&
    newPublications.length === 0 &&
    newFiles.length === 0 &&
    stateChange === null &&
    tools.opened === 0 &&
    tools.resolved === 0;

  return {
    session_id: next.session_id,
    session_dir: next.session_dir,
    tick,
    at,
    baseline: false,
    new_prompts: newPrompts,
    new_corrections: newCorrections,
    new_disputed_corrections: newDisputed,
    new_plans: newPlans,
    new_paths: newPaths,
    new_publications: newPublications,
    new_files: newFiles,
    state_change: stateChange,
    tools,
    // A publication reached people outside the session: worth printing under --quiet (0.5.0).
    significant: stateChange !== null || newCorrections.length > 0 || newPublications.length > 0,
    empty
  };
}

function clock(at: string): string {
  const time = /T(\d{2}:\d{2}:\d{2})/.exec(at);
  return time ? time[1] : at.slice(0, 8);
}

function clip(text: string | null, max: number): string {
  const flat = (text ?? "").replace(/\s+/g, " ").trim();
  if (flat.length === 0) return "(no text)";
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
}

/**
 * Render a delta as lines. The baseline is a compact header — one screen of
 * "where you are", never the full projection — and every later emission is only
 * the new items.
 */
export function renderDelta(
  delta: SessionDelta,
  projection: SessionProjection,
  quiet = false
): string[] {
  const lines: string[] = [];
  const stamp = clock(delta.at);

  if (delta.baseline) {
    if (quiet) {
      lines.push(
        `${stamp}  ▶ watching ${delta.session_id} · ${projection.state.status} · quiet: state changes and corrections only`
      );
      return lines;
    }
    lines.push(`${stamp}  ▶ watching  ${delta.session_id}`);
    lines.push(`          dir       ${delta.session_dir}`);
    lines.push(`          state     ${projection.state.status}`);
    lines.push(
      `          mission   ${clip(projection.mission?.text ?? null, 100)}`
    );
    lines.push(
      `          so far    ${projection.prompts.length} prompt(s) · ${projection.tool_runs.length} tool run(s) · ` +
        `${projection.creations.length} path(s) · ${projection.corrections.length} correction(s)` +
        (projection.corrections_disputed.length > 0
          ? ` (+${projection.corrections_disputed.length} disputed)`
          : "")
    );
    lines.push(`          ── only NEW activity is printed from here ──`);
    return lines;
  }

  if (delta.state_change) {
    lines.push(
      `${stamp}  ↻ state       ${delta.state_change.from} → ${delta.state_change.to}`
    );
    lines.push(`                        ${delta.state_change.detail}`);
  }
  for (const correction of delta.new_corrections) {
    lines.push(
      `${stamp}  ⚑ correction  ${correction.rejected_tool ?? "(no tool named)"}: ${clip(correction.text, 120)}`
    );
    lines.push(`                        confidence: ${correction.confidence}`);
  }
  if (quiet) return lines;

  for (const correction of delta.new_disputed_corrections) {
    lines.push(
      `${stamp}  ⚐ disputed    ${clip(correction.text, 100)}`
    );
    lines.push(`                        ${correction.reason}`);
  }
  for (const prompt of delta.new_prompts) {
    lines.push(`${stamp}  ✚ prompt      ${clip(prompt.text, 140)}`);
  }
  for (const plan of delta.new_plans) {
    lines.push(`${stamp}  ◆ plan        ${clip(plan.summary, 120)}`);
  }
  for (const creation of delta.new_paths) {
    lines.push(`${stamp}  ✚ created     ${creation.path} (${creation.tools.join("/")})`);
  }
  for (const pub of delta.new_publications ?? []) {
    lines.push(`${stamp}  ✦ published   ${pub.kind} ${pub.url ?? pub.repo ?? "?"}`);
  }
  for (const file of delta.new_files) {
    lines.push(`${stamp}  ◇ ledger      ${file}`);
  }
  if (delta.tools.opened > 0 || delta.tools.resolved > 0) {
    lines.push(
      `${stamp}  · tools       +${delta.tools.opened} opened, +${delta.tools.resolved} resolved, ${delta.tools.in_flight} in flight`
    );
  }
  return lines;
}

/**
 * Cheap change detection: file count + total bytes + newest mtime.
 *
 * Deliberately NOT a content hash — the point is to spend nothing on a tick
 * where nothing happened. Total bytes catches appends, count catches new
 * ledgers, and mtime catches an in-place rewrite that keeps the same length.
 */
export function fingerprintSession(dir: string): string {
  let count = 0;
  let bytes = 0;
  let newest = 0;
  let names: string[];
  try {
    names = readdirSync(dir);
  } catch {
    return "unreadable";
  }
  for (const name of names) {
    try {
      const stat = statSync(join(dir, name));
      if (!stat.isFile()) continue;
      count += 1;
      bytes += stat.size;
      if (stat.mtimeMs > newest) newest = stat.mtimeMs;
    } catch {
      // a file removed between readdir and stat is not a reason to fail a tick
    }
  }
  return `${count}:${bytes}:${newest}`;
}

export type WatchOptions = ReadSessionOptions & {
  /** poll period in ms. Default 3000. */
  intervalMs?: number;
  /** exit after the first emission that carries a change. */
  onceOnChange?: boolean;
  /** print only state transitions and counted corrections. */
  quiet?: boolean;
  /** machine-readable: one JSON delta per line. */
  json?: boolean;
  /** stop after N ticks. Injected by tests; unbounded by default. */
  maxTicks?: number;
  /** cooperative cancellation. */
  signal?: AbortSignal;
  /** injectable so tests never sleep. */
  sleep?: (ms: number) => Promise<void>;
  /** injectable so emissions are deterministic in tests. */
  now?: () => string;
  onLine?: (line: string) => void;
};

/**
 * The poll timer is deliberately NOT `unref`'d, and that is load-bearing.
 *
 * The first version of this function called `timer.unref()` with the reasoning
 * "do not hold the event loop open". It does hold it open — that is the entire
 * job of a watcher. Under `unref` the process had no other pending work, so
 * Node exited immediately after the baseline emission: `watch` printed its
 * header, returned exit 0, and died. Measured against a real session with
 * records being appended underneath it, it reported nothing and looked fine.
 *
 * That is the precise failure this module's header refuses — a watcher whose
 * failure mode is SILENCE, read by a human as "nothing is happening". It was
 * caught only by running the command against a live directory rather than by
 * the test suite, whose injected `sleep` never exercised this path.
 */
const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Poll a session and emit only what is new.
 *
 * @returns 0 normally, 1 when the session directory does not exist.
 */
export async function watchSession(idOrDir: string, options: WatchOptions = {}): Promise<number> {
  const dir = resolveSessionDir(idOrDir, options.root);
  const out = options.onLine ?? ((line: string) => process.stdout.write(`${line}\n`));
  const intervalMs = options.intervalMs ?? 3000;
  const sleep = options.sleep ?? defaultSleep;
  const now = options.now ?? (() => new Date().toISOString());

  if (!existsSync(dir)) {
    out(`miadi-hooks-interpret watch: no such session directory: ${dir}`);
    return 1;
  }

  let previous: SessionProjection | null = null;
  let lastFingerprint = "";
  let tick = 0;

  for (;;) {
    if (options.signal?.aborted) return 0;

    const fingerprint = fingerprintSession(dir);
    if (tick === 0 || fingerprint !== lastFingerprint) {
      lastFingerprint = fingerprint;
      const { projection } = await interpretSession(dir, options);
      const delta = diffProjections(previous, projection, tick, now());
      previous = projection;

      // `--once-on-change` exits on the first thing it ACTUALLY TOLD YOU ABOUT,
      // not on the first thing that changed. Those differ under `--quiet`: an
      // unremarkable tool result is a change, `--quiet` correctly declines to
      // print it, and an exit keyed on "changed" would then end the run having
      // said nothing at all — the operator gets silence and a zero exit and no
      // way to tell that from "nothing happened". Keying both on `emitted` is
      // what makes the two flags mean the same thing by the same rule.
      const emitted = !delta.empty && !(options.quiet === true && !delta.significant && !delta.baseline);
      if (emitted) {
        if (options.json) {
          out(JSON.stringify(delta));
        } else {
          for (const line of renderDelta(delta, projection, options.quiet === true)) out(line);
        }
      }
      if (options.onceOnChange && !delta.baseline && emitted) return 0;
    }

    tick += 1;
    if (options.maxTicks !== undefined && tick >= options.maxTicks) return 0;
    await sleep(intervalMs);
  }
}

/** `basename` of a resolved session dir — the id a human typed, recovered. */
export function sessionIdOf(idOrDir: string, root?: string): string {
  return basename(resolveSessionDir(idOrDir, root));
}
