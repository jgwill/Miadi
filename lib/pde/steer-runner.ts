/**
 * Runs `miaco steer` for the /pde workbench and tracks the run as a job.
 *
 * WHY A JOB AND NOT A PLAIN REQUEST. A steer resumes an engine session and
 * waits for a model to answer — seconds at best, minutes when the prompt is
 * real. A request that blocks that long dies in a proxy, so POST starts the run
 * and answers with a job id, and GET reports on it until the artifact lands.
 *
 * WHY MIACO AND NOT AN ENGINE CALL FROM HERE. `miaco steer` owns the contract:
 * it resolves the PDE folder, recovers a missing session id, updates
 * `meta.json`, and writes `steers/<YYMMDDHHMMSS>.md` in the format the workbench
 * reads back. Reimplementing any of that here would put two writers on the same
 * folder. This module only supplies argv and collects output.
 *
 * NO SHELL. The prompt is arbitrary prose from a text box; it is passed as one
 * argv element to `spawn`, never through `sh -c`.
 *
 * PATH. The systemd unit pins a narrow PATH on purpose and names the binaries
 * it needs (TIDE_BIN, TIDE_HERDR_BIN). This follows that: `MIACO_BIN` names the
 * CLI, and the child gets its directory prepended to PATH so the engines
 * installed beside it (codex, copilot, gemini…) resolve for the child alone.
 *
 * SINGLE PROCESS. Jobs live in a module-level map. This portal runs as one
 * `next start` process (systemd `miadi-server`), so that is the whole registry.
 *
 * Ref: jgwill/Miadi#286
 */

import { spawn } from "child_process"
import fs from "fs"
import path from "path"
import { randomUUID } from "crypto"
import { getFsDecomposition } from "@/lib/pde/fs-store"
import { trace } from "@/lib/tracer"

export type SteerJobStatus = "running" | "done" | "failed"

export interface SteerJob {
  id: string
  uuid: string
  prompt: string
  persist: boolean
  status: SteerJobStatus
  startedAt: string
  finishedAt: string | null
  engine: string | null
  model: string | null
  sessionId: string | null
  response: string | null
  /** Basename of the artifact miaco wrote, once it exists. */
  artifact: string | null
  /** Absolute PDE folder the steer ran against. */
  folderPath: string
  error: string | null
  /** Last lines the CLI printed while working — what the UI shows as progress. */
  progress: string
}

const DEFAULT_TIMEOUT_MS = 15 * 60 * 1000
const MAX_JOBS = 50
const PROGRESS_LINES = 6
const OUTPUT_CAP = 256 * 1024

const jobs = new Map<string, SteerJob>()
/** uuid → job id, for the jobs still running. One steer per PDE at a time. */
const running = new Map<string, string>()

function timeoutMs(): number {
  const raw = Number(process.env.MIADI_PDE_STEER_TIMEOUT_MS)
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_TIMEOUT_MS
}

// ---------------------------------------------------------------------------
// Locating miaco
// ---------------------------------------------------------------------------

function isExecutable(p: string): boolean {
  try {
    fs.accessSync(p, fs.constants.X_OK)
    return fs.statSync(p).isFile()
  } catch {
    return false
  }
}

/** Newest miaco under `~/.nvm/versions/node/<version>/bin`, or null. */
function nvmMiaco(): string | null {
  const home = process.env.HOME
  if (!home) return null
  const versions = path.join(home, ".nvm", "versions", "node")
  let entries: string[]
  try {
    entries = fs.readdirSync(versions)
  } catch {
    return null
  }
  const found = entries
    .sort()
    .reverse()
    .map((v) => path.join(versions, v, "bin", "miaco"))
    .find(isExecutable)
  return found ?? null
}

/**
 * The `miaco` executable, or null when this host has none reachable.
 * `MIACO_BIN` wins; then PATH; then the newest nvm install.
 */
export function resolveMiacoBin(): string | null {
  const named = process.env.MIACO_BIN?.trim()
  if (named) return isExecutable(named) ? named : null

  for (const dir of (process.env.PATH ?? "").split(path.delimiter)) {
    if (!dir) continue
    const candidate = path.join(dir, "miaco")
    if (isExecutable(candidate)) return candidate
  }
  return nvmMiaco()
}

/** PATH for the child: miaco's own directory first, so its engines resolve. */
function childPath(bin: string): string {
  const dirs = [path.dirname(bin)]
  const home = process.env.HOME
  if (home) dirs.push(path.join(home, ".local", "bin"))
  for (const dir of (process.env.PATH ?? "").split(path.delimiter)) {
    if (dir && !dirs.includes(dir)) dirs.push(dir)
  }
  return dirs.join(path.delimiter)
}

// ---------------------------------------------------------------------------
// Jobs
// ---------------------------------------------------------------------------

export function getSteerJob(id: string): SteerJob | null {
  return jobs.get(id) ?? null
}

/** The running job for this PDE, when one is in flight. */
export function runningSteerJob(uuid: string): SteerJob | null {
  const id = running.get(uuid)
  return id ? jobs.get(id) ?? null : null
}

function remember(job: SteerJob): void {
  jobs.set(job.id, job)
  if (jobs.size <= MAX_JOBS) return
  for (const [id, j] of jobs) {
    if (jobs.size <= MAX_JOBS) break
    if (j.status !== "running") jobs.delete(id)
  }
}

function tail(text: string, lines: number): string {
  return text.split("\n").filter((l) => l.trim() !== "").slice(-lines).join("\n")
}

/** `miaco steer --format json` prints one object; find it in the captured stdout. */
function parseCliJson(stdout: string): Record<string, unknown> | null {
  const start = stdout.indexOf("{")
  const end = stdout.lastIndexOf("}")
  if (start < 0 || end <= start) return null
  try {
    const parsed = JSON.parse(stdout.slice(start, end + 1))
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export type StartFailure =
  | { ok: false; reason: "not-found" }
  | { ok: false; reason: "no-miaco" }
  | { ok: false; reason: "busy"; job: SteerJob }

export type StartResult = { ok: true; job: SteerJob } | StartFailure

/**
 * Start a steer. Resolves once the process is spawned, not once it finishes —
 * poll `getSteerJob` for the outcome.
 */
export async function startSteer(options: {
  uuid: string
  prompt: string
  persist: boolean
}): Promise<StartResult> {
  const { uuid, prompt, persist } = options

  const inFlight = runningSteerJob(uuid)
  if (inFlight) return { ok: false, reason: "busy", job: inFlight }

  const found = await getFsDecomposition(uuid)
  if (!found) return { ok: false, reason: "not-found" }

  const bin = resolveMiacoBin()
  if (!bin) return { ok: false, reason: "no-miaco" }

  // miaco resolves `--pde` by scanning `<workdir>/.pde`, so the workdir is the
  // folder holding `.pde`, not the PDE folder itself.
  const marker = `${path.sep}.pde${path.sep}`
  const cut = found.folderPath.indexOf(marker)
  const workdir = cut > 0 ? found.folderPath.slice(0, cut) : path.dirname(found.folderPath)

  const args = [
    "steer",
    "--pde", uuid,
    "--workdir", workdir,
    "--prompt", prompt,
    "--format", "json",
  ]
  if (!persist) args.push("--no-persist")

  const job: SteerJob = {
    id: randomUUID(),
    uuid,
    prompt,
    persist,
    status: "running",
    startedAt: new Date().toISOString(),
    finishedAt: null,
    engine: null,
    model: null,
    sessionId: null,
    response: null,
    artifact: null,
    folderPath: found.folderPath,
    error: null,
    progress: "",
  }
  remember(job)
  running.set(uuid, job.id)

  const child = spawn(/*turbopackIgnore: true*/ bin, args, {
    cwd: workdir,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PATH: childPath(bin) },
  })

  let stdout = ""
  let stderr = ""
  const cap = (buf: string, chunk: string) =>
    (buf + chunk).slice(-OUTPUT_CAP)

  // Progress is what the CLI says while it works, which is stderr: `--format
  // json` holds stdout back until the end, so echoing stdout here would only
  // ever show the finished payload as if it were progress.
  child.stdout.on("data", (d) => { stdout = cap(stdout, String(d)) })
  child.stderr.on("data", (d) => {
    stderr = cap(stderr, String(d))
    job.progress = tail(stderr, PROGRESS_LINES)
  })

  const killer = setTimeout(() => {
    job.error = `miaco steer exceeded ${Math.round(timeoutMs() / 1000)}s and was stopped`
    child.kill("SIGTERM")
  }, timeoutMs())

  const finish = (status: SteerJobStatus) => {
    clearTimeout(killer)
    job.status = status
    job.finishedAt = new Date().toISOString()
    if (running.get(uuid) === job.id) running.delete(uuid)
    trace("pde.steer.finished", { uuid, jobId: job.id, status, artifact: job.artifact })
  }

  child.on("error", (err) => {
    job.error = `cannot run ${bin}: ${err.message}`
    finish("failed")
  })

  child.on("close", (code) => {
    const parsed = parseCliJson(stdout)
    if (parsed) {
      job.engine = typeof parsed.engine === "string" ? parsed.engine : null
      job.model = typeof parsed.model === "string" ? parsed.model : null
      job.sessionId = typeof parsed.sessionId === "string" ? parsed.sessionId : null
      job.response = typeof parsed.response === "string" ? parsed.response : null
      const artifactPath = typeof parsed.artifactPath === "string" ? parsed.artifactPath : null
      job.artifact = artifactPath ? path.basename(artifactPath) : null
    }
    if (code === 0 && parsed) {
      job.progress = "" // the run is over; the artifact below is the record now
      return finish("done")
    }
    job.error =
      job.error ??
      (tail(stderr, 4) || tail(stdout, 4) || `miaco steer exited with code ${code}`)
    finish("failed")
  })

  trace("pde.steer.started", { uuid, jobId: job.id, workdir, persist })
  return { ok: true, job }
}
