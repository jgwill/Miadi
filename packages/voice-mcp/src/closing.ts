// The five-stage closing gate and the mkepisode invocation behind Tool 4 and
// Tool 6.
//
// Governing contract: voice-mcp.spec.md § Tool 4 · voice_create_episode,
// § The closing gate is part of the tool, not after it, and § Tool 6 ·
// voice_episode_closing_status. The proofs themselves are the
// chronicle-episode-closing skill's, implemented as code: each stage is proven
// by running its probe and reporting what the command ACTUALLY said — never a
// summary of what it should say, and never a later word than the stage proven.
//
// Stages 2 (committed) and 3 (pushed) belong to the tool or API that minted
// the vessel, pulling with a safe rebase first (William's word, 2026-09-04;
// jgwill/Miadi#621). This module is the STATUS side: it RUNS their probes
// read-only so the report carries observation, and a stage nobody has landed
// reads `owed` with its exact command in `owedActions`. Tool 4 here still
// stops at the receipt, so until it lands stages 2 and 3 itself the caller
// performs them in the same turn; the episode API owns them end to end.

import { execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";

import type { VoiceMcpConfig } from "./contract.js";
import type { ClosingStageProof, CreateEpisodeInput } from "./types.js";

const exec = promisify(execFile);

/** The retired ceremony wheel. A card registered there is lost; the spec says
 *  an implementation refuses the host outright rather than warning about it. */
const POISONED_WHEEL_HOST = "tail3b11eb";

const WHEEL_PROBE_TIMEOUT_MS = 5_000;

export class RefusedWheelError extends Error {
  constructor(url: string) {
    super(
      `refusing wheel ${url}: that host is Gaia's ceremony wheel, offline since ` +
        `2026-07-29 — a Chronicle episode registered there is lost. The chronicle ` +
        `wheel is http://127.0.0.1:8040 (voice-mcp.spec.md § Tool 4).`,
    );
    this.name = "RefusedWheelError";
  }
}

export function refusePoisonedWheel(wheelUrl: string): void {
  if (wheelUrl.includes(POISONED_WHEEL_HOST)) throw new RefusedWheelError(wheelUrl);
}

/** Run a command and report what it said, never throwing: an error IS an
 *  observation here. */
async function observe(
  cmd: string,
  args: string[],
  opts: { env?: NodeJS.ProcessEnv } = {},
): Promise<{ ok: boolean; out: string }> {
  try {
    const { stdout, stderr } = await exec(cmd, args, {
      env: opts.env ?? process.env,
      timeout: 30_000,
      maxBuffer: 1024 * 1024,
    });
    const out = (stdout.trim() || stderr.trim()) ?? "";
    return { ok: true, out };
  } catch (e) {
    const err = e as { stdout?: string; stderr?: string; message?: string };
    return {
      ok: false,
      out: (err.stderr?.trim() || err.stdout?.trim() || err.message || String(e)).slice(0, 500),
    };
  }
}

interface WheelReading {
  status: number | null;
  observed: string;
}

/** GET the episode card off the wheel. Status `null` means the wheel did not
 *  answer at all — different, and reported differently, from a 404. */
async function readWheel(wheelUrl: string, nodeId: string): Promise<WheelReading> {
  const url = `${wheelUrl.replace(/\/$/, "")}/api/nodes/${nodeId}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WHEEL_PROBE_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    return { status: response.status, observed: `HTTP ${response.status} from ${url}` };
  } catch (e) {
    return {
      status: null,
      observed: `wheel unreachable at ${url}: ${e instanceof Error ? e.message : String(e)}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

interface ReceiptReading {
  exists: boolean;
  state?: string;
  url?: string;
  raw?: string;
  observed: string;
}

async function readReceipt(receiptPath: string): Promise<ReceiptReading> {
  let text: string;
  try {
    text = await fs.readFile(receiptPath, "utf8");
  } catch {
    return { exists: false, observed: `no receipt at ${receiptPath}` };
  }
  try {
    const parsed = JSON.parse(text) as { state?: string; url?: string };
    return {
      exists: true,
      state: parsed.state,
      url: parsed.url,
      raw: text.trim(),
      observed: `receipt state=${parsed.state ?? "?"} url=${parsed.url ?? "?"}`,
    };
  } catch {
    return { exists: true, raw: text.trim(), observed: `receipt at ${receiptPath} is not JSON` };
  }
}

export interface ClosingReport {
  closing: ClosingStageProof[];
  drift: string[];
  owedActions: string[];
}

/**
 * Run all five proofs for one episode folder, read-only, and name any drift
 * shape found in the reconciler's vocabulary. This is Tool 6's whole behaviour
 * and the tail of Tool 4's.
 */
export async function proveClosing(
  config: VoiceMcpConfig,
  folder: string,
): Promise<ClosingReport> {
  const relative = `${path.basename(config.chronicleRoot)}/${folder}`;
  const vesselPath = path.join(config.chronicleRoot, folder);
  const receiptPath = path.join(vesselPath, ".mw-registration.json");
  const nodeId = `chronicle:${folder}`;

  const closing: ClosingStageProof[] = [];
  const drift: string[] = [];
  const owedActions: string[] = [];

  // 1 — created
  const yamlPath = path.join(vesselPath, "episode.yaml");
  let created = false;
  try {
    await fs.access(yamlPath);
    created = true;
  } catch {
    created = false;
  }
  closing.push({
    stage: "created",
    state: created ? "proven" : "failed",
    probe: `ls "${yamlPath}"`,
    observed: created ? yamlPath : `no such file: ${yamlPath}`,
  });

  // 4 first in execution order (2/3 read git; the wheel answer also feeds 5 and
  // the GHOST-NODE reading when the vessel is missing on disk).
  const wheel = await readWheel(config.wheelUrl, nodeId);
  if (!created && wheel.status === 200) drift.push("GHOST-NODE");

  // 2 — committed
  const committed = await observe("git", [
    "-C",
    config.chronicleGitRoot,
    "log",
    "-1",
    "--oneline",
    "--",
    relative,
  ]);
  const isCommitted = committed.ok && committed.out.length > 0;
  closing.push({
    stage: "committed",
    state: isCommitted ? "proven" : "owed",
    probe: `git -C ${config.chronicleGitRoot} log -1 --oneline -- "${relative}"`,
    observed: committed.out || "(no commit touches this vessel)",
  });
  if (created && !isCommitted) {
    drift.push("UNCOMMITTED-VESSEL");
    owedActions.push(
      `git -C ${config.chronicleGitRoot} add "${relative}/episode.yaml" "${relative}/.mw-registration.json"`,
      `git -C ${config.chronicleGitRoot} commit -m "<name the episode>"`,
    );
  }

  // dirty? (not a stage; a drift shape)
  if (isCommitted) {
    const dirty = await observe("git", [
      "-C",
      config.chronicleGitRoot,
      "status",
      "--porcelain",
      "--",
      relative,
    ]);
    if (dirty.ok && dirty.out.length > 0) drift.push("DIRTY-VESSEL");
  }

  // 3 — pushed
  const unpushed = await observe("git", [
    "-C",
    config.chronicleGitRoot,
    "rev-list",
    "--count",
    "origin/main..main",
  ]);
  const isPushed = isCommitted && unpushed.ok && unpushed.out === "0";
  closing.push({
    stage: "pushed",
    state: isPushed ? "proven" : "owed",
    probe: `git -C ${config.chronicleGitRoot} rev-list --count origin/main..main`,
    observed: unpushed.out,
  });
  if (isCommitted && !isPushed) {
    drift.push("UNPUSHED-VESSEL");
    owedActions.push(`git -C ${config.chronicleGitRoot} push origin main`);
  }

  // 4 — registered
  const isRegistered = wheel.status === 200;
  closing.push({
    stage: "registered",
    state: isRegistered ? "proven" : wheel.status === null ? "owed" : "failed",
    probe: `curl -sf -o /dev/null -w '%{http_code}' "${config.wheelUrl}/api/nodes/${nodeId}"`,
    observed: wheel.observed,
  });

  // 5 — receipt-verified: the receipt's state and url match what the wheel
  // just said. A pending or lying receipt is a debt, never a record.
  const receipt = await readReceipt(receiptPath);
  let receiptState: ClosingStageProof["state"];
  let receiptObserved = receipt.observed;

  if (!receipt.exists) {
    receiptState = created ? "failed" : "owed";
    if (created && isCommitted && !isRegistered) drift.push("UNREGISTERED-VESSEL");
    if (created) {
      receiptObserved += " — born invisible: registration never ran (MIADI_CHRONICLE_MW_URL law)";
    }
  } else if (receipt.url?.includes(POISONED_WHEEL_HOST)) {
    receiptState = "failed";
    drift.push("POISONED-RECEIPT");
  } else if (receipt.state === "pending") {
    receiptState = "failed";
    drift.push("PENDING-RECEIPT");
  } else if (
    (receipt.state === "registered" || receipt.state === "already-registered") &&
    !isRegistered
  ) {
    receiptState = "failed";
    if (wheel.status !== null) drift.push("LYING-RECEIPT");
    else receiptObserved += " — wheel did not answer; the receipt cannot be verified right now";
  } else if (
    (receipt.state === "registered" || receipt.state === "already-registered") &&
    isRegistered
  ) {
    receiptState = "proven";
  } else {
    receiptState = "failed";
    receiptObserved += ` — unrecognised state "${receipt.state ?? "?"}"`;
  }
  closing.push({
    stage: "receipt-verified",
    state: receiptState,
    probe: `cat "${receiptPath}"  # state and url must match the registered probe`,
    observed: receiptObserved,
  });
  if (drift.includes("PENDING-RECEIPT") || drift.includes("LYING-RECEIPT") || drift.includes("POISONED-RECEIPT")) {
    // The redeem script ships beside the chronicle-episode skill in the
    // orchestration kit; the former /etc/claude-code/skills/chronicle-episode-closing
    // directory no longer exists (measured 2026-09-04).
    const kitRoot = process.env.MIADI_ORCHESTRATION_KIT_ROOT;
    owedActions.push(
      kitRoot
        ? `${kitRoot}/skills/chronicle-episode/redeem-receipt.sh ${folder}`
        : `redeem-receipt.sh ${folder}  # from the chronicle-episode skill directory`,
    );
  }

  return { closing, drift, owedActions };
}

/**
 * Which episode numbers are taken, over the union of the local tree and
 * `origin/main` — never the local root alone
 * ([episode-addressing spec § Number Allocation]).
 */
export async function numberIsFree(
  config: VoiceMcpConfig,
  number: number,
): Promise<{ free: boolean; observed: string }> {
  const chronicleDir = path.basename(config.chronicleRoot);
  await observe("git", ["-C", config.chronicleGitRoot, "fetch", "origin", "--quiet"]);
  const remote = await observe("git", [
    "-C",
    config.chronicleGitRoot,
    "ls-tree",
    "--name-only",
    `origin/main:${chronicleDir}`,
  ]);
  let local: string[] = [];
  try {
    local = await fs.readdir(config.chronicleRoot);
  } catch {
    local = [];
  }
  const union = new Set([...local, ...(remote.ok ? remote.out.split("\n") : [])]);
  const pattern = new RegExp(`-episode-0*${number}-`);
  const taken = [...union].filter((name) => pattern.test(name));
  return {
    free: taken.length === 0,
    observed: taken.length
      ? `episode ${number} already resolves: ${taken.join(", ")}`
      : `episode ${number} is free over ${union.size} names (local ∪ origin/main${remote.ok ? "" : "; origin unreadable, local only"})`,
  };
}

export interface MintResult {
  folder: string;
  vesselPath: string;
  stdout: string;
}

/** Invoke mkepisode with the wheel set, and read the folder it made. */
export async function mintEpisode(
  config: VoiceMcpConfig,
  input: CreateEpisodeInput,
): Promise<MintResult> {
  refusePoisonedWheel(config.wheelUrl);

  // The PATH-installed `mkepisode` (npm passages), or the entry point a host
  // configured when it can be read.
  let cmd = "mkepisode";
  let lead: string[] = [];
  if (config.mkepisodePath) {
    try {
      await fs.access(config.mkepisodePath);
      cmd = "node";
      lead = [config.mkepisodePath];
    } catch {
      // Not readable here: the installed command mints.
    }
  }

  const args = [
    ...lead,
    "-n",
    String(input.number),
    "-t",
    input.title,
    "-g",
    input.goal,
    ...input.references.flatMap((r) => ["-r", r]),
    // Always said: a mkepisode too old to know it refuses, and mints nothing open to everyone.
    "--audience",
    input.audience ?? "community",
  ];

  const result = await observe(cmd, args, {
    env: {
      ...process.env,
      // Both names, because the resolved wheel must win over whatever this
      // process inherited: mkepisode reads MIADI_CHRONICLE_MW_URL first, and
      // older installs still on the legacy name read MW_API_URL.
      MIADI_CHRONICLE_MW_URL: config.wheelUrl,
      MW_API_URL: config.wheelUrl,
      MIADI_CHRONICLE_ROOT: config.chronicleRoot,
    },
  });
  if (!result.ok) {
    throw new Error(`mkepisode refused: ${result.out}`);
  }

  const createdLine = result.out.split("\n").find((l) => l.startsWith("created:"));
  const vesselPath = createdLine?.slice("created:".length).trim();
  if (!vesselPath) {
    throw new Error(`mkepisode exited 0 but announced no vessel:\n${result.out}`);
  }
  return { folder: path.basename(vesselPath), vesselPath, stdout: result.out };
}
