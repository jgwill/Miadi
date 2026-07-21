/**
 * Server-only catalog access for the Chronicle surface (jgwill/Miadi#506).
 *
 * The web layer NEVER scrapes episode folders for the index. The catalog is the
 * package-owned read-model: `buildChronicleCatalog` walks the chronicle root
 * into a `ChronicleManifest`. `getManifest` caches that per request.
 */

import { cache } from "react"
import { buildChronicleCatalog } from "@miadi/inquiry-weave"
import type { ChronicleManifest } from "@miadi/episodic-memory-schema"

const DEFAULT_CHRONICLE_ROOT = "/srv/miadi/episodes/miadi-chronicle"

export function chronicleRoot(): string {
  return process.env.MIADI_CHRONICLE_ROOT ?? DEFAULT_CHRONICLE_ROOT
}

/** Build (and per-request cache) the chronicle catalog manifest. */
export const getManifest = cache(async (): Promise<ChronicleManifest> => {
  return buildChronicleCatalog(chronicleRoot())
})
