/**
 * Iggy's Portal, a walk's asset manifest, server side (jgwill/Miadi#1240, parent jgwill/Miadi#1239). It reads the
 * registration and its asset log (`captures/screenwalk-<id>/assets.jsonl`), looks on this host at the files the record
 * places here (a testimony's recording, a stored transcript), and computes a digest when a custody is to be verified.
 * The rules are the pure module's (`packages/episodic-memory-schema/src/screenwalk-assets.ts`). Who may read and act is
 * the portal's (`lib/screenwalk-portal.ts`): no permission is added here.
 *
 * No medium is put or fetched from a provider: the media provider and its agent upload door are held
 * (jgwill/Miadi#1218, specification merged as PR jgwill/Miadi#1220). A custody outside this host stays asserted.
 *
 * Server only.
 */

import { createHash } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import type { FoundRegistration } from "@/lib/screenwalk-registry"
import { portalErrorResponse, portalFile, portalJson, readLog } from "@/lib/screenwalk-portal"
import {
  AssetError,
  SCREENWALK_ASSET_FILE,
  assetManifest,
  type AssetEvent,
  type AssetManifest,
  type CustodyCheck,
  type HostCheck,
} from "@/packages/episodic-memory-schema/src/screenwalk-assets"

/** The name this factory host holds custody under: `gaia` on gaia. */
export function factoryHost(): string {
  return (process.env.MIADI_FACTORY_HOST || os.hostname() || "this host").trim()
}

/** The asset log of a walk, beside its registration. */
export function assetLogFile(found: Pick<FoundRegistration, "file">): string {
  return portalFile(found, SCREENWALK_ASSET_FILE)
}

export function readAssetLog(found: Pick<FoundRegistration, "file">): AssetEvent[] {
  return readLog<AssetEvent>(assetLogFile(found))
}

/** The files the record places on this host, by asset id; only inside the episode's `captures/`. */
function recordFiles(found: Pick<FoundRegistration, "episodeDir" | "record">): Record<string, string> {
  const captures = path.join(found.episodeDir, "captures") + path.sep
  const inside = (relative: string) => {
    const file = path.resolve(found.episodeDir, relative)
    return file.startsWith(captures) ? file : null
  }
  const out: Record<string, string> = {}
  for (const t of found.record.testimonies ?? []) {
    const file = t.file ? inside(t.file) : null
    if (file) out[`testimony-${t.id}`] = file
  }
  const transcript = found.record.knowledge.transcript
  if (transcript.state === "stored" && transcript.file) {
    const file = inside(transcript.file)
    if (file) out.transcript = file
  }
  return out
}

/** What is on this host now for those files: present or not, and the size. */
export function hostCheck(found: Pick<FoundRegistration, "episodeDir" | "record">, now = new Date()): HostCheck {
  const files: HostCheck["files"] = {}
  for (const [id, file] of Object.entries(recordFiles(found))) {
    try {
      const stat = fs.statSync(file)
      files[id] = stat.isFile() ? { present: true, bytes: stat.size } : { present: false }
    } catch {
      files[id] = { present: false }
    }
  }
  return { host: factoryHost(), now: now.toISOString(), files }
}

/** The walk's manifest, read now. */
export function manifestOf(found: FoundRegistration, events: AssetEvent[] = readAssetLog(found), now = new Date()): AssetManifest {
  return assetManifest(found.record, events, hostCheck(found, now))
}

/**
 * Read an asset's bytes on this host and compute their digest. Only where the factory holds them itself: a Dropbox or
 * R2 custody waits for the media provider's adapters, and stays asserted until then.
 */
export async function checkCustody(found: FoundRegistration, id: string): Promise<CustodyCheck> {
  const file = recordFiles(found)[id]
  const holder = factoryHost()
  if (!file) {
    throw new AssetError(
      "conflict",
      `The factory verifies a custody only where it holds the bytes itself, and ${id} has no file on ${holder}. A Dropbox or R2 custody stays asserted until the media provider has its adapters (jgwill/Miadi#1218).`,
    )
  }
  if (!fs.existsSync(file)) return { provider: "host", holder, found: false }
  const hash = createHash("sha256")
  let bytes = 0
  await new Promise<void>((resolve, reject) => {
    fs.createReadStream(file)
      .on("data", (chunk) => {
        hash.update(chunk)
        bytes += chunk.length
      })
      .on("end", () => resolve())
      .on("error", reject)
  })
  return { provider: "host", holder, found: true, sha256: hash.digest("hex"), bytes }
}

/** A refusal in the manifest's words: a bad input 400, an act the asset's state refuses 409, an unknown id 404. */
export function assetErrorResponse(error: unknown) {
  if (error instanceof AssetError) {
    return portalJson({ error: error.code, message: error.message }, error.code === "conflict" ? 409 : error.code === "not_found" ? 404 : 400)
  }
  return portalErrorResponse(error)
}
