/**
 * Compositions another platform delivers to an episode (rispecs/events/03-platform-deliveries.spec.md).
 *
 * A composer's platform (for op-021 on 2026-11-16: JamAI, Jerry's atelier on eury) sends one CloudEvent
 * `miadi.composition.delivered` that names the episode, the purpose in the composer's words and each file
 * by size and sha256, with the files beside it in one multipart request (`@miadi/platform-events`
 * `deliverComposition`). The factory:
 *
 *   1. reads the event again with `@miadi/hooks-core` `normalizeCompositionDelivery`;
 *   2. answers a resend as a duplicate before touching any file;
 *   3. keeps the files only when every declared file arrived once, at its size and sha256, and nothing else did;
 *   4. writes them whole into their own folder, then records the fact with that folder as `stored`;
 *   5. hands the fact to the `deliveries` inbox, where a person or a reception places it in the episode.
 *
 * The factory never writes into a chronicle vessel itself: the vessel is a shared git tree with its own
 * commit discipline, so placing a delivery there stays a person's or a seat's act.
 *
 * Folders:
 *   MIADI_DELIVERIES_DIR (default /srv/miadi/deliveries)/<episode>/<slug>--<event id>/   the files and delivery.json
 *   MIADI_EVENTS_DIR (default /srv/miadi/events)/ledger, inbox/deliveries/                the fact
 */

import { createHash, randomUUID } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { COMPOSITION_DELIVERED_EVENT, compositionDeliveredOf, normalizeCompositionDelivery } from "@miadi/hooks-core"
import { JsonlLedger, inboxPublisher, receiveEnvelope, type Subscription } from "@miadi/hooks-gateway"

export const DELIVERY_SUBSCRIPTIONS: readonly Subscription[] = [{ name: "deliveries", events: [COMPOSITION_DELIVERED_EVENT] }]

/** A delivery is a few files that carry one piece; 256 MiB holds a long video and its sources. */
export const MAX_COMPOSITION_DELIVERY_BYTES = 256 * 1024 * 1024

export function deliveriesDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_DELIVERIES_DIR || "/srv/miadi/deliveries"
}

function eventsDir(env: NodeJS.ProcessEnv): string {
  return env.MIADI_EVENTS_DIR || "/srv/miadi/events"
}

export type IncomingFile = { name: string; bytes: Uint8Array }

export type ReceivedDelivery =
  | { status: "accepted" | "duplicate"; id: string; idempotency_key: string; attempts: number; trace_id?: string; stored?: string; dryRun?: true }
  | { error: string }

/** Every declared file arrived once, at its size and sha256, and nothing undeclared came with them. */
function filesProblem(declared: { name: string; bytes: number; sha256: string }[], files: IncomingFile[]): string | null {
  const byName = new Map<string, IncomingFile>()
  for (const f of files) {
    if (byName.has(f.name)) return `the file ${f.name} arrived twice`
    byName.set(f.name, f)
  }
  for (const d of declared) {
    const f = byName.get(d.name)
    if (!f) return `the event names ${d.name}, which did not arrive`
    if (f.bytes.byteLength !== d.bytes) return `${d.name} is ${f.bytes.byteLength} bytes, the event says ${d.bytes}`
    if (createHash("sha256").update(f.bytes).digest("hex") !== d.sha256) return `${d.name} does not match its sha256`
    byName.delete(d.name)
  }
  const extra = [...byName.keys()]
  return extra.length ? `files the event does not name arrived: ${extra.join(", ")}` : null
}

export async function receiveCompositionDelivery(
  rawEvent: unknown,
  files: IncomingFile[],
  { dryRun = false, env = process.env, now = Date.now() }: { dryRun?: boolean; env?: NodeJS.ProcessEnv; now?: number } = {},
): Promise<ReceivedDelivery> {
  const receivedAt = new Date(now).toISOString()
  const first = normalizeCompositionDelivery(rawEvent, { received_at: receivedAt, now })
  if ("error" in first) return { error: first.error }
  const key = first.envelope.idempotency_key
  const ledger = new JsonlLedger(path.join(eventsDir(env), "ledger"))
  const known = await ledger.get(key)
  const knownStored = known ? compositionDeliveredOf(known.envelope)?.stored : undefined
  if (dryRun) {
    return { status: known ? "duplicate" : "accepted", id: known?.envelope.id ?? first.envelope.id, idempotency_key: key, attempts: (known?.attempts ?? 0) + 1, trace_id: first.envelope.trace_id, ...(knownStored ? { stored: knownStored } : {}), dryRun: true }
  }

  let stored = knownStored
  if (!known) {
    const delivered = compositionDeliveredOf(first.envelope)
    if (!delivered) return { error: "the event could not be read as a delivery" }
    const problem = filesProblem(delivered.cloudevent.data.files, files)
    if (problem) return { error: problem }
    const { data, id } = delivered.cloudevent
    const target = path.join(deliveriesDir(env), String(data.episode), `${data.composition.slug}--${id.replace(/:/g, "_")}`)
    if (!fs.existsSync(target)) {
      // Written whole in a sibling folder, then renamed: a reader never sees half a delivery.
      const staging = `${target}.tmp-${randomUUID()}`
      fs.mkdirSync(staging, { recursive: true, mode: 0o750 })
      for (const f of files) fs.writeFileSync(path.join(staging, f.name), f.bytes, { mode: 0o640 })
      fs.writeFileSync(path.join(staging, "delivery.json"), `${JSON.stringify(delivered.cloudevent, null, 2)}\n`, { mode: 0o640 })
      try {
        fs.renameSync(staging, target)
      } catch (error) {
        fs.rmSync(staging, { recursive: true, force: true })
        if (!fs.existsSync(target)) throw error
      }
    }
    stored = target
  }

  const envelope = normalizeCompositionDelivery(rawEvent, { received_at: receivedAt, now, stored })
  if ("error" in envelope) return { error: envelope.error }
  const received = await receiveEnvelope(envelope.envelope, {
    ledger,
    publishers: [inboxPublisher(path.join(eventsDir(env), "inbox"), DELIVERY_SUBSCRIPTIONS)],
    now: () => receivedAt,
  })
  if ("problems" in received) return { error: received.problems.join("; ") }
  return { ...received.receipt, trace_id: envelope.envelope.trace_id, ...(stored ? { stored } : {}) }
}
