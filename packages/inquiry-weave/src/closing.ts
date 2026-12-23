/**
 * The five-stage closing gate for one Chronicle vessel — created, committed,
 * pushed, registered, receipt-verified — each proven by running its probe and
 * reporting what the command ACTUALLY said.
 *
 * Mirrored from packages/voice-mcp/src/closing.ts (proveClosing), probe for
 * probe and drift name for drift name, because that package cannot be imported
 * here (it is a consumer of this one and carries the voice stack). One
 * deliberate difference: William's word of 2026-09-04 gives stages 2 and 3
 * (committed, pushed) to the API, so the owed actions name the door's verb
 * before the raw git commands. voice-mcp's copy is the coordinator's to retire.
 *
 * Ref: jgwill/Miadi#621.
 */

import { access, readFile } from "node:fs/promises"
import { basename, join, relative } from "node:path"
import { observeGit } from "./git-landing.js"

/** The retired ceremony wheel. A card registered there is lost; refuse the host. */
export const POISONED_WHEEL_HOST = "tail3b11eb"

export const WHEEL_PROBE_TIMEOUT_MS = 5_000

export class RefusedWheelError extends Error {
  constructor(url: string) {
    super(
      `refusing wheel ${url}: that host is Gaia's ceremony wheel, offline since 2026-07-29 — ` +
        `a Chronicle episode registered there is lost. The chronicle wheel is http://127.0.0.1:8040.`,
    )
    this.name = "RefusedWheelError"
  }
}

export function refusePoisonedWheel(wheelUrl: string): void {
  if (wheelUrl.includes(POISONED_WHEEL_HOST)) throw new RefusedWheelError(wheelUrl)
}

export type ClosingStage = "created" | "committed" | "pushed" | "registered" | "receipt-verified"

export interface ClosingStageProof {
  stage: ClosingStage
  /** `owed` is a first-class state — the honest word for "not proven yet". */
  state: "proven" | "owed" | "failed"
  /** The command run, verbatim, so a human can re-run it. */
  probe: string
  /** What that command actually said. Never a summary of what it should say. */
  observed: string
}

export interface ClosingReport {
  episode: string
  closing: ClosingStageProof[]
  drift: string[]
  owedActions: string[]
}

export interface ClosingConfig {
  chronicleRoot: string
  /** The git root holding the chronicle — measure it with chronicleGitRoot(). */
  gitRoot: string
  wheelUrl: string
  fetchImpl?: typeof fetch
}

export const MW_RECEIPT_BASENAME = ".mw-registration.json"

interface WheelReading {
  status: number | null
  observed: string
}

/** GET the episode card off the wheel. `null` means the wheel did not answer at all. */
export async function readWheelCard(
  wheelUrl: string,
  nodeId: string,
  fetchImpl: typeof fetch = fetch,
): Promise<WheelReading> {
  const url = `${wheelUrl.replace(/\/+$/, "")}/api/nodes/${nodeId}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), WHEEL_PROBE_TIMEOUT_MS)
  try {
    const response = await fetchImpl(url, { signal: controller.signal })
    return { status: response.status, observed: `HTTP ${response.status} from ${url}` }
  } catch (error) {
    return {
      status: null,
      observed: `wheel unreachable at ${url}: ${error instanceof Error ? error.message : String(error)}`,
    }
  } finally {
    clearTimeout(timer)
  }
}

interface ReceiptReading {
  exists: boolean
  state?: string
  url?: string
  raw?: string
  observed: string
}

async function readReceipt(receiptPath: string): Promise<ReceiptReading> {
  let text: string
  try {
    text = await readFile(receiptPath, "utf8")
  } catch {
    return { exists: false, observed: `no receipt at ${receiptPath}` }
  }
  try {
    const parsed = JSON.parse(text) as { state?: string; url?: string }
    return {
      exists: true,
      state: parsed.state,
      url: parsed.url,
      raw: text.trim(),
      observed: `receipt state=${parsed.state ?? "?"} url=${parsed.url ?? "?"}`,
    }
  } catch {
    return { exists: true, raw: text.trim(), observed: `receipt at ${receiptPath} is not JSON` }
  }
}

/**
 * Run all five proofs for one episode folder, read-only.
 * `folder` is the directory name under the chronicle root.
 */
export async function proveEpisodeClosing(config: ClosingConfig, folder: string): Promise<ClosingReport> {
  const vesselPath = join(config.chronicleRoot, folder)
  const rel = relative(config.gitRoot, vesselPath) || `${basename(config.chronicleRoot)}/${folder}`
  const receiptPath = join(vesselPath, MW_RECEIPT_BASENAME)
  const nodeId = `chronicle:${folder}`
  const fetchImpl = config.fetchImpl ?? fetch

  const closing: ClosingStageProof[] = []
  const drift: string[] = []
  const owedActions: string[] = []

  // 1 — created
  const yamlPath = join(vesselPath, "episode.yaml")
  let created = false
  try {
    await access(yamlPath)
    created = true
  } catch {
    created = false
  }
  closing.push({
    stage: "created",
    state: created ? "proven" : "failed",
    probe: `ls "${yamlPath}"`,
    observed: created ? yamlPath : `no such file: ${yamlPath}`,
  })

  // 4 first in execution order (the wheel answer also feeds 5 and GHOST-NODE).
  const wheel = await readWheelCard(config.wheelUrl, nodeId, fetchImpl)
  if (!created && wheel.status === 200) drift.push("GHOST-NODE")

  // 2 — committed
  const committed = await observeGit(config.gitRoot, ["log", "-1", "--oneline", "--", rel])
  const isCommitted = committed.ok && committed.out.length > 0
  closing.push({
    stage: "committed",
    state: isCommitted ? "proven" : "owed",
    probe: `git -C ${config.gitRoot} log -1 --oneline -- "${rel}"`,
    observed: committed.out || "(no commit touches this vessel)",
  })
  if (created && !isCommitted) {
    drift.push("UNCOMMITTED-VESSEL")
    owedActions.push(
      `POST /api/chronicle/episodes/${folder}/land`,
      `git -C ${config.gitRoot} add "${rel}/episode.yaml" "${rel}/${MW_RECEIPT_BASENAME}"`,
      `git -C ${config.gitRoot} commit -m "<name the episode>" -- "${rel}"`,
    )
  }

  // dirty? (not a stage; a drift shape)
  if (isCommitted) {
    const dirty = await observeGit(config.gitRoot, ["status", "--porcelain", "--", rel])
    if (dirty.ok && dirty.out.length > 0) drift.push("DIRTY-VESSEL")
  }

  // 3 — pushed
  const unpushed = await observeGit(config.gitRoot, ["rev-list", "--count", "origin/main..main"])
  const isPushed = isCommitted && unpushed.ok && unpushed.out === "0"
  closing.push({
    stage: "pushed",
    state: isPushed ? "proven" : "owed",
    probe: `git -C ${config.gitRoot} rev-list --count origin/main..main`,
    observed: unpushed.out,
  })
  if (isCommitted && !isPushed) {
    drift.push("UNPUSHED-VESSEL")
    owedActions.push(
      `POST /api/chronicle/episodes/${folder}/land`,
      `git -C ${config.gitRoot} push origin main`,
    )
  }

  // 4 — registered
  const isRegistered = wheel.status === 200
  closing.push({
    stage: "registered",
    state: isRegistered ? "proven" : wheel.status === null ? "owed" : "failed",
    probe: `curl -sf -o /dev/null -w '%{http_code}' "${config.wheelUrl}/api/nodes/${nodeId}"`,
    observed: wheel.observed,
  })

  // 5 — receipt-verified: the receipt's state and url match what the wheel said.
  const receipt = await readReceipt(receiptPath)
  let receiptState: ClosingStageProof["state"]
  let receiptObserved = receipt.observed

  if (!receipt.exists) {
    receiptState = created ? "failed" : "owed"
    if (created && isCommitted && !isRegistered) drift.push("UNREGISTERED-VESSEL")
    if (created) receiptObserved += " — born invisible: registration never ran"
  } else if (receipt.url?.includes(POISONED_WHEEL_HOST)) {
    receiptState = "failed"
    drift.push("POISONED-RECEIPT")
  } else if (receipt.state === "pending") {
    receiptState = "failed"
    drift.push("PENDING-RECEIPT")
  } else if ((receipt.state === "registered" || receipt.state === "already-registered") && !isRegistered) {
    receiptState = "failed"
    if (wheel.status !== null) drift.push("LYING-RECEIPT")
    else receiptObserved += " — wheel did not answer; the receipt cannot be verified right now"
  } else if ((receipt.state === "registered" || receipt.state === "already-registered") && isRegistered) {
    receiptState = "proven"
  } else {
    receiptState = "failed"
    receiptObserved += ` — unrecognised state "${receipt.state ?? "?"}"`
  }
  closing.push({
    stage: "receipt-verified",
    state: receiptState,
    probe: `cat "${receiptPath}"  # state and url must match the registered probe`,
    observed: receiptObserved,
  })
  if (
    drift.includes("PENDING-RECEIPT") ||
    drift.includes("LYING-RECEIPT") ||
    drift.includes("POISONED-RECEIPT") ||
    drift.includes("UNREGISTERED-VESSEL") ||
    (created && !receipt.exists)
  ) {
    owedActions.push(`POST /api/chronicle/episodes/${folder}/register`)
  }

  return { episode: folder, closing, drift, owedActions }
}

/** True only when all five stages are proven. */
export function closingIsProven(report: Pick<ClosingReport, "closing">): boolean {
  return report.closing.every((stage) => stage.state === "proven")
}

// ── The proof, without the host ─────────────────────────────────────────────

/** One stage for a reader who is not on the host: no probe, and what was observed without the host. */
export type StageWithoutHost = Pick<ClosingStageProof, "stage" | "state" | "observed">

const EPISODE_IN_PATH = /\/(\d{4}-\d{2}-\d{2}-episode-.*)$/

/**
 * A text without the host's inside: its URLs, network addresses and absolute paths. A path into an
 * episode keeps its part from the episode's folder on. A route (`/api/…`) is not a path of the host.
 */
export function withoutHost(text: unknown, link = "a link"): string {
  return String(text ?? "")
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s"'`<>]+/gi, link)
    .replace(/\[[0-9a-f:.]*:[0-9a-f:.]*\](?::\d+)?|(?<![\w:])(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4})*)?::(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4})*)?(?![\w:])/gi, "the host")
    .replace(/\b(?:localhost|(?:[\w-]+\.)+ts\.net|\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?\b/gi, "the host")
    .replace(/(?<![\w.:/-])~?(?:\/[\w.@+:-]+){2,}\/?/g, (path) =>
      path.startsWith("/api/") ? path : (EPISODE_IN_PATH.exec(path)?.[1] ?? "a folder of the host"),
    )
}

/**
 * The five stages for a visitor and for a client agent: each stage, its state, and what was observed
 * without the host (jgwill/Miadi#1361). The probe is a command for someone on the host, so it is left
 * out. The episode door and the connector both read this, so the two cannot drift apart.
 */
export function proofWithoutHost(closing: readonly ClosingStageProof[]): StageWithoutHost[] {
  return closing.map(({ stage, state, observed }) => ({
    stage,
    state,
    observed: /^wheel unreachable at /.test(observed)
      ? "the chronicle wheel did not answer"
      : withoutHost(observed, stage === "registered" || stage === "receipt-verified" ? "the chronicle wheel" : undefined),
  }))
}
