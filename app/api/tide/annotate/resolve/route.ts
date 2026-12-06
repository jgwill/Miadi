import { annotateAccess } from "@/lib/tide-annotate-access"
import { NextRequest, NextResponse } from "next/server"
import { fetchReply, ANNOTATE_TARGET_PATTERN, ANNOTATE_HOSTS, TideError, type AnnotateHost } from "@miadi/tide"

/**
 * Resolve the coding agent under a tmux pane and read its LAST REPLY from its
 * transcript — not the screen. The Claude TUI draws on the alternate screen, so
 * `capture-pane` (what `/api/tide/peek` reads) holds one screenful; the reply
 * comes from the transcript through `plannotator-tui last`, and the proof that
 * it belongs to THIS pane is the review script's, not ours.
 *
 * Body:
 *   pane   tmux target — "%56", "56", or "session:win.pane"   required
 *   pick   which recent reply, 1 = latest                     optional, 1..20
 *   host   claude|codex|pi|omp|copilot|droid|hermes|opencode  optional (inferred)
 *
 * Answers the reply split into numbered blocks, the durable vessel path, and
 * the pane identity the vessel now remembers (`source`). Writes a vessel on
 * disk, hence POST.
 *
 * Gate: `annotateAccess` (lib/tide-annotate-access.ts). A person's token needs
 * `tide_annotate`; anything else passes the writer tier, the same call
 * /api/tide/peek makes. A transcript is host working state and a vessel is a
 * write; a reader-tier token does not open this route. Loopback and tailnet
 * admissions apply as everywhere else. Proven in tests/annotate-routes.test.mjs.
 */
export async function POST(req: NextRequest) {
  const access = await annotateAccess(req, "tide_annotate", "read")
  if (access.response) return access.response

  let body: { pane?: unknown; pick?: unknown; host?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 })
  }
  const { pane, pick, host } = body

  if (typeof pane !== "string" || !ANNOTATE_TARGET_PATTERN.test(pane)) {
    return NextResponse.json({ error: 'pane must be a tmux target ("%56", "56", or "session:win.pane")' }, { status: 400 })
  }
  let pickN = 1
  if (pick !== undefined) {
    if (typeof pick !== "number" || !Number.isInteger(pick) || pick < 1 || pick > 20) {
      return NextResponse.json({ error: "pick must be an integer from 1 to 20" }, { status: 400 })
    }
    pickN = pick
  }
  if (host !== undefined && !(ANNOTATE_HOSTS as readonly string[]).includes(host as string)) {
    return NextResponse.json({ error: `host must be one of ${ANNOTATE_HOSTS.join(", ")}` }, { status: 400 })
  }

  try {
    const data = await fetchReply(pane, { pick: pickN, host: host as AnnotateHost | undefined })
    return NextResponse.json(data)
  } catch (err) {
    const msg = err instanceof Error ? err.message : "annotate resolve failed"
    const status = err instanceof TideError && err.kind === "exit" ? 409 : 500
    return NextResponse.json({ error: msg }, { status })
  }
}
