/**
 * POST /api/pde/[uuid]/steer — run `miaco steer` against this PDE.
 * GET  /api/pde/[uuid]/steer?job=<id> — how that run is going, plus the
 *      folder's steers so the caller can render the artifact the moment it lands.
 *
 * THE GATE. `requireMiadiAuth(write)` — the same class of gate the tide and stc
 * steering routes carry, because this is the same kind of surface: a POST here
 * resumes an engine session and lets a model act. It admits a loopback caller
 * (the workbench open on this host), a named person on the trusted tailnet, and
 * the writer token. The browser-visible reader token is NOT enough, by design —
 * see lib/api-tokens.ts.
 *
 * WHY THE UUID IS SAFE AS A KEY. It is never used to build a path. The runner
 * resolves it through the same fs-store scan the read routes use, so a steer can
 * only ever run against a PDE folder already found under a configured `.pde`
 * root; anything else answers 404.
 *
 * Ref: jgwill/Miadi#286
 */

import { NextRequest, NextResponse } from "next/server"
import { requireApiAccess } from "@/lib/api-access"
import { getFsDecomposition } from "@/lib/pde/fs-store"
import { readSteers } from "@/lib/pde/steers"
import { getSteerJob, runningSteerJob, startSteer, resolveMiacoBin } from "@/lib/pde/steer-runner"
import { trace } from "@/lib/tracer"

const PROMPT_MAX = 8000

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const denied = await requireApiAccess(request, { write: true })
  if (denied) return denied

  const { uuid } = await params

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { error: "Bad Request", message: "body must be valid JSON" },
      { status: 400 },
    )
  }

  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : ""
  if (!prompt) {
    return NextResponse.json(
      { error: "Bad Request", message: "prompt is required" },
      { status: 400 },
    )
  }
  if (prompt.length > PROMPT_MAX) {
    return NextResponse.json(
      { error: "Bad Request", message: `prompt exceeds ${PROMPT_MAX} characters` },
      { status: 400 },
    )
  }
  const persist = body.persist !== false

  trace("pde.steer.received", { uuid, persist, promptLength: prompt.length })
  const started = await startSteer({ uuid, prompt, persist })

  if (started.ok) {
    return NextResponse.json({ job: started.job }, { status: 202 })
  }
  if (started.reason === "busy") {
    return NextResponse.json(
      { error: "Conflict", message: "a steer is already running for this PDE", job: started.job },
      { status: 409 },
    )
  }
  if (started.reason === "not-found") {
    return NextResponse.json(
      { error: "Not Found", message: `Decomposition ${uuid} not found` },
      { status: 404 },
    )
  }
  return NextResponse.json(
    {
      error: "Service Unavailable",
      message:
        "miaco is not reachable from the server. Name it with MIACO_BIN in the miadi-server unit.",
    },
    { status: 503 },
  )
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ uuid: string }> },
) {
  const denied = await requireApiAccess(request, { write: true, readOnly: true })
  if (denied) return denied

  const { uuid } = await params
  const jobId = new URL(request.url).searchParams.get("job")
  const job = jobId ? getSteerJob(jobId) : runningSteerJob(uuid)

  if (jobId && !job) {
    return NextResponse.json(
      { error: "Not Found", message: `no steer job ${jobId}` },
      { status: 404 },
    )
  }
  if (job && job.uuid !== uuid) {
    return NextResponse.json(
      { error: "Bad Request", message: "job belongs to another PDE" },
      { status: 400 },
    )
  }

  const found = await getFsDecomposition(uuid)
  if (!found) {
    return NextResponse.json(
      { error: "Not Found", message: `Decomposition ${uuid} not found` },
      { status: 404 },
    )
  }

  return NextResponse.json({
    job,
    steers: await readSteers(found.folderPath),
    runner: resolveMiacoBin() ? "ready" : "missing",
  })
}
