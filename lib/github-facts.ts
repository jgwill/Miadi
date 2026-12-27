/**
 * What GitHub's repository webhook says, kept as a fact and handed to the companions' seats that asked for it
 * (jgwill/Miadi#1461, rispecs/events/04-a-seat-hears-its-ceremony.spec.md).
 *
 * The door that calls this (app/api/workflow/webhook/route.ts) has checked the signature. The fact is recorded in
 * the event ledger first (`MIADI_EVENTS_DIR`, lib/factory-events.ts), then handed to each seat whose own file names
 * its event, its subject and the account that acted. Nothing here names a companion, a ceremony or an account.
 *
 * The seats' folder is `MIADI_SEAT_EVENTS_DIR`, or `.companion-events` beside the chronicle, where the companion's
 * listener (jgwill/miadi-orchestration-kit, `mia-listen.mjs subscribe`) makes it. With no such folder, the fact is
 * recorded and handed to nobody.
 *
 * It never throws: the door has other reactions, which must not stop because a fact could not be kept. The answer
 * says `failed` then, and the reason is in the log.
 */

import fs from "node:fs"
import path from "node:path"
import { normalizeGitHubPullRequest } from "@miadi/hooks-core"
import { JsonlLedger, receiveEnvelope, seatPublisher } from "@miadi/hooks-gateway"
import { eventsDir } from "@/lib/factory-events"

const DEFAULT_CHRONICLE_ROOT = "/srv/miadi/episodes/miadi-chronicle"

export function seatEventsDir(env: NodeJS.ProcessEnv = process.env): string {
  if (env.MIADI_SEAT_EVENTS_DIR) return env.MIADI_SEAT_EVENTS_DIR
  let root = env.MIADI_CHRONICLE_ROOT || DEFAULT_CHRONICLE_ROOT
  try {
    root = fs.realpathSync(/*turbopackIgnore: true*/ root)
  } catch {
    /* a host with no chronicle: the folder is absent too */
  }
  return path.join(/*turbopackIgnore: true*/ path.dirname(root), ".companion-events")
}

export type GitHubFact =
  | { state: "recorded" | "duplicate"; canonical_event: string; idempotency_key: string }
  | { state: "none"; why: string }
  | { state: "failed"; why: string }

export async function recordGitHubFact(
  headers: Headers,
  body: unknown,
  { env = process.env, now = Date.now(), log = (line: string) => console.error(line) }: { env?: NodeJS.ProcessEnv; now?: number; log?: (line: string) => void } = {},
): Promise<GitHubFact> {
  try {
    const at = () => new Date(now).toISOString()
    const read = normalizeGitHubPullRequest(body, { event: headers.get("x-github-event"), delivery: headers.get("x-github-delivery"), received_at: at() })
    if ("ignored" in read) return { state: "none", why: read.ignored }
    if ("error" in read) {
      log(`github-facts: a pull request was not recorded: ${read.error}`)
      return { state: "failed", why: read.error }
    }
    const received = await receiveEnvelope(read.envelope, {
      ledger: new JsonlLedger(path.join(/*turbopackIgnore: true*/ eventsDir(env), "ledger")),
      publishers: [seatPublisher(seatEventsDir(env), { now: () => now, onProblem: (problem) => log(`github-facts: ${problem}`) })],
      now: at,
    })
    if ("problems" in received) throw new Error(received.problems.join("; "))
    return {
      state: received.receipt.status === "accepted" ? "recorded" : "duplicate",
      canonical_event: String(read.envelope.canonical_event),
      idempotency_key: received.receipt.idempotency_key,
    }
  } catch (error) {
    log(`github-facts: ${error instanceof Error ? error.message : String(error)}`)
    return { state: "failed", why: "the fact could not be kept or handed on; the reason is in the site's log" }
  }
}
