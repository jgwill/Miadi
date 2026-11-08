// Does the declared return address actually exist?
//
// WHY THIS EXISTS. Requiring `origin` (2026-08-04) stopped voices publishing
// with no way home. It did not stop them publishing with a way home that leads
// nowhere. On 2026-08-05, hours after the gate shipped, message `cf66ab5d`
// declared:
//
//     herdr · session "default" · workspace "wH" · pane "wH:p2"   user mia@gaia
//
// William tapped Steer and got *"that pane is gone — nothing was typed"*. He was
// right that nothing was gone: `herdr workspace list` on that host, that user,
// that session holds w1T, w26, w2C, w2Q, w2R, w2W, w20, w32-w38 — and no `wH` at
// all. The id was never real. A required field taught the agent to produce a
// value, not to read one, and `attested: "self-declared"` recorded the doubt in
// a place nobody reads before tapping a button.
//
// So the server checks. It runs on the same host as the multiplexers, as the
// same user, and can simply LOOK. Three outcomes, and the middle one is the
// whole point:
//
//   live       the declared target is in the live inventory  → attested: "server"
//   absent     the inventory was read and it is not in it    → REFUSE the publish
//   unprovable nothing here could read that inventory        → attested stays self-declared
//
// `unprovable` is not a hedge, it is the honest third answer: a declaration on
// another host, or a herdr that is not installed, is not a lie — it is a fact
// this process cannot check. Refusing it would take the voice down every time a
// probe hiccuped, which is a worse failure than the one being fixed.

import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

import type { VoiceOrigin } from "./origin";

const pExecFile = promisify(execFile);

/** Wall-clock budget per probe. A publish must never hang on an inventory. */
const PROBE_TIMEOUT_MS = 5_000;

/**
 * Resolve the multiplexer binaries the way `@miadi/tide` already does —
 * `TIDE_HERDR_BIN` / `TIDE_TMUX_BIN` before bare PATH.
 *
 * NOT a nicety. The `miadi-server` unit pins a narrow PATH
 * (`~/.local/share/pnpm:/usr/local/bin:/usr/bin:/bin`) that deliberately
 * excludes `~/.local/bin`, where the only herdr binary on this host lives — and
 * the unit therefore already sets `TIDE_HERDR_BIN` for exactly this reason. A
 * probe that only knew the bare name answered "binary not found on PATH" for
 * every publish, which is a truthful `unprovable` and a useless one: the check
 * this file exists to perform would never once have run in production. Measured
 * on the first live publish after it shipped, 2026-08-05.
 */
function herdrBin(): string {
  return process.env.MIADI_VOICE_HERDR_BIN?.trim() || process.env.TIDE_HERDR_BIN?.trim() || "herdr";
}
function tmuxBin(): string {
  return process.env.MIADI_VOICE_TMUX_BIN?.trim() || process.env.TIDE_TMUX_BIN?.trim() || "tmux";
}

export interface OriginProbeResult {
  /** `absent` is the only one that refuses. See the header. */
  state: "live" | "absent" | "unprovable";
  /** The command that was run, verbatim, so a human can re-run it. */
  probe: string;
  /** What it actually said — never a summary of what it should have said. */
  observed?: string;
  /** Why nothing could be proven, when nothing could. */
  reason?: string;
  /** When the probe ran. */
  at: string;
  /**
   * tmux only. The declared pane was gone, and the binding line put the declared
   * occupant in this pane, which is live. The caller publishes to it.
   */
  followed?: { session: string; pane: string };
}

/**
 * One record of the binding line that miadi-session-observability's hooks write
 * at every Claude session start, resume and end: which session id holds which
 * tmux pane.
 */
export interface BindingRecord {
  at?: string;
  event?: string;
  session_id?: string;
  tmux?: { session?: string; pane_id?: string } | null;
}

/** The binding-line seam. Tests substitute this. */
export type BindingReader = () => Promise<BindingRecord[]>;

/** Rooted the way the hooks root it (`hooks/claude_hooks/lib.sh`). */
const defaultBindings: BindingReader = async () => {
  const env = process.env;
  const root = env.CLAUDE_SESSIONDATA_ROOT || env.MIADI_SESSION_DIR || env.MIADI_SESSIONDATA_ROOT
    || env.SESSION_DATA_ROOT || "/src/_sessiondata";
  try {
    const text = await readFile(path.join(root, "data", "terminal_bindings.jsonl"), "utf8");
    return text.split("\n").filter(Boolean).flatMap((line) => {
      try { return [JSON.parse(line) as BindingRecord]; } catch { return []; }
    });
  } catch {
    return [];
  }
};

/** The command seam. Tests substitute this; nothing else may. */
export type CommandRunner = (
  file: string,
  args: readonly string[],
) => Promise<{ stdout: string; stderr: string }>;

const defaultRunner: CommandRunner = async (file, args) => {
  const { stdout, stderr } = await pExecFile(file, args as string[], {
    timeout: PROBE_TIMEOUT_MS,
    maxBuffer: 8 * 1024 * 1024,
  });
  return { stdout: String(stdout), stderr: String(stderr) };
};

/** Keep an `observed` line readable in a refusal message and a ledger record. */
function short(text: string, max = 400): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

function now(): string {
  return new Date().toISOString();
}

/**
 * Ask the live multiplexer whether this address is real.
 *
 * Only ever probes a target the server could actually reach: `reach` is the
 * server's own verdict that the declaration names this host and this user.
 * Anything else is `unprovable` by construction — tmux and herdr sockets are
 * 0700 and per-user, so a foreign target cannot be read even to disprove it.
 */
export async function probeOriginTarget(
  origin: VoiceOrigin,
  run: CommandRunner = defaultRunner,
  bindings: BindingReader = defaultBindings,
): Promise<OriginProbeResult> {
  if (origin.reach !== "steerable") {
    return {
      state: "unprovable",
      probe: "(none)",
      reason:
        `reach is "${origin.reach}" — the declared target is not this host and user, ` +
        `and tmux/herdr sockets are per-user, so nothing here can read that inventory`,
      at: now(),
    };
  }

  const t = origin.target;
  if (t.multiplexer === "tmux") return probeTmux(t.session, t.pane, run, origin.occupantId, bindings);
  if (t.multiplexer === "herdr") return probeHerdr(t.session, t.pane, t.label, run);
  return {
    state: "unprovable",
    probe: "(none)",
    reason: "no multiplexer target to probe",
    at: now(),
  };
}

/**
 * tmux. One call answers everything: `list-panes -a` spans every session on the
 * server, and pane ids (`%127`) are server-global, so the session and the pane
 * are checked against the same output.
 */
async function probeTmux(
  session: string,
  pane: string | undefined,
  run: CommandRunner,
  occupant: string | undefined,
  bindings: BindingReader,
): Promise<OriginProbeResult> {
  const args = ["list-panes", "-a", "-F", "#{session_name}\t#{pane_id}"];
  const probe = `tmux ${args.join(" ")}`;
  let stdout: string;
  try {
    ({ stdout } = await run(tmuxBin(), args));
  } catch (e) {
    // No server, no binary, no permission — all the same answer: not knowable.
    return { state: "unprovable", probe, reason: describe(e), at: now() };
  }

  const rows = stdout
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [s, p] = l.split("\t");
      return { session: s ?? "", pane: p ?? "" };
    });

  // A reboot numbers the panes again, and the session-continuity restore resumes
  // each Claude session in a new pane. A pane id that perished that way is a
  // stale address, not a false one (the herdr label rule below says the same),
  // when the binding line puts the declared occupant in a pane that is live.
  // 2026-10-07: gaia rebooted, the seat that had published from
  // episode-339-mia-companion %85 came back in %19, and %85 went to another session.
  const follow = async (refusal: OriginProbeResult): Promise<OriginProbeResult> => {
    if (!occupant) return refusal;
    const records = await bindings();
    let latest: BindingRecord | undefined;
    for (let i = records.length - 1; i >= 0 && !latest; i--) if (records[i].session_id === occupant) latest = records[i];
    const where = latest && latest.event !== "session.end" ? latest.tmux : null;
    if (!where?.session || !where.pane_id) return refusal;
    if (!rows.some((r) => r.session === where.session && r.pane === where.pane_id)) return refusal;
    return {
      state: "live",
      probe,
      observed: `${refusal.observed}; the binding line puts occupant ${occupant} in tmux session "${where.session}" pane ${where.pane_id}, which is live`,
      followed: { session: where.session, pane: where.pane_id },
      at: now(),
    };
  };

  const inSession = rows.filter((r) => r.session === session);
  if (inSession.length === 0) {
    return follow({
      state: "absent",
      probe,
      observed: `no tmux session "${session}"; sessions present: ${
        short([...new Set(rows.map((r) => r.session))].join(", ")) || "(none)"
      }`,
      at: now(),
    });
  }
  // A pane is optional in a tmux declaration — `send-keys -t <session>` works
  // without one. When it IS declared it must be real, or the reply lands in
  // whatever pane the session happens to be focused on.
  if (pane) {
    const wanted = pane.startsWith("%") ? pane : `%${pane}`;
    if (!inSession.some((r) => r.pane === wanted)) {
      return follow({
        state: "absent",
        probe,
        observed: `session "${session}" is live but holds no pane ${wanted}; it has ${short(
          inSession.map((r) => r.pane).join(", "),
        )}`,
        at: now(),
      });
    }
  }
  return {
    state: "live",
    probe,
    observed: `tmux session "${session}"${pane ? ` pane ${pane}` : ""} is in the live inventory`,
    at: now(),
  };
}

/**
 * herdr, in two steps, because one failure has two very different meanings.
 *
 * `herdr --session <name> pane list` exits non-zero both when the session does
 * not exist and when herdr itself is unreachable. Those are `absent` and
 * `unprovable` — a refusal and a shrug. So a bare `herdr pane list` runs first:
 * if THAT answers, herdr is installed and its server is up, and a subsequent
 * per-session failure can only mean the session is not there.
 */
async function probeHerdr(
  session: string,
  pane: string,
  label: string | undefined,
  run: CommandRunner,
): Promise<OriginProbeResult> {
  const probe = `herdr --session ${session} pane list`;

  let herdrReachable = false;
  try {
    await run(herdrBin(), ["pane", "list"]);
    herdrReachable = true;
  } catch {
    herdrReachable = false;
  }

  let stdout: string;
  try {
    ({ stdout } = await run(herdrBin(), ["--session", session, "pane", "list"]));
  } catch (e) {
    return herdrReachable
      ? {
          state: "absent",
          probe,
          observed:
            `herdr is running and answers \`herdr pane list\`, but "${session}" is not one of its ` +
            `sessions: ${describe(e)}`,
          at: now(),
        }
      : { state: "unprovable", probe, reason: describe(e), at: now() };
  }

  let panes: Array<{ pane_id?: string; label?: string }>;
  try {
    const parsed = JSON.parse(stdout) as { result?: { panes?: unknown } };
    const rows = parsed?.result?.panes;
    if (!Array.isArray(rows)) throw new Error("no result.panes array");
    panes = rows as Array<{ pane_id?: string; label?: string }>;
  } catch (e) {
    // herdr answered in a shape this code does not know. Not a lie — a version
    // skew. Refusing a publish over it would be this file exceeding its brief.
    return {
      state: "unprovable",
      probe,
      reason: `could not read \`${probe}\` output: ${describe(e)}`,
      at: now(),
    };
  }

  // The label is the durable handle and wins when present — a pane id that
  // perished in a restart is a stale address, not a false one, and the label
  // still resolves it. Checking both keeps a card answerable across a restart.
  if (label && panes.some((p) => p.label === label)) {
    return {
      state: "live",
      probe,
      observed: `herdr session "${session}" holds a pane labelled "${label}"`,
      at: now(),
    };
  }
  if (panes.some((p) => p.pane_id === pane)) {
    return {
      state: "live",
      probe,
      observed: `herdr session "${session}" holds pane ${pane}`,
      at: now(),
    };
  }
  return {
    state: "absent",
    probe,
    observed:
      `herdr session "${session}" is live with ${panes.length} pane(s) and none is ${pane}` +
      (label ? ` or labelled "${label}"` : "") +
      `; present: ${short(panes.map((p) => p.pane_id ?? "?").join(", "))}`,
    at: now(),
  };
}

function describe(e: unknown): string {
  if (e && typeof e === "object") {
    const err = e as { code?: unknown; stderr?: unknown; message?: unknown };
    if (err.code === "ENOENT") return "binary not found on PATH";
    const stderr = typeof err.stderr === "string" ? err.stderr.trim() : "";
    if (stderr) return short(stderr, 200);
    if (typeof err.message === "string") return short(err.message, 200);
  }
  return String(e);
}

/** A publish refused because the address it declared is not in the live
 *  inventory. Distinct from `OriginDeclarationError`: that one means the field
 *  was not supplied, this one means it was supplied and is not true. */
export class OriginUnverifiedError extends Error {
  constructor(readonly result: OriginProbeResult) {
    super(
      `refusing to publish: the declared return address is not live. ` +
        `${result.observed ?? result.reason ?? "the multiplexer does not know it"}.\n\n` +
        `Probe: ${result.probe}\n` +
        `Read your own address from the multiplexer in the same invocation that publishes — ` +
        `list panes and copy the id you actually occupy. An address that was never real is ` +
        `worse than none: it renders as steerable, and the reply goes nowhere or, worse, ` +
        `somewhere else.`,
    );
    this.name = "OriginUnverifiedError";
  }
}
