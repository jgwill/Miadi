/**
 * The vessel-file door: shared resolution and gating.
 *
 * Ref: jgwill/Miadi#653 (child of jgwill/Miadi#583).
 *
 * Two decisions are made here rather than in each route.
 *
 * **The reference is resolved cheaply.** The sibling routes call
 * `episodeDoorStatus`, which proves five stages against git and the wheel —
 * right for minting and landing, far too heavy for listing files on a page
 * render. A number, `epNNN` or a folder name resolves here against the shelf
 * `@miadi/episode-vessel` already reads, with no git and no network.
 *
 * **Reads stay as public as the room.** `/chronicle/**` is public today
 * (`middleware.ts` enforces nothing), so gating the listing behind
 * `requireReader` would hand an anonymous visitor a 401 card — the regression
 * jgwill/Miadi#648 just fixed. So: listing and text reads are public, exactly
 * as the room's own server-rendered content is; writes take the writer gate
 * AND the role capability.
 */

import { NextResponse } from "next/server";
import {
  EpisodeConflictError,
  EpisodePathError,
  listEpisodes,
  parseEpisodeFolder,
} from "@miadi/episode-vessel";
import {
  capabilitiesFor,
  type EpisodeCapabilities,
} from "@miadi/episode-vessel/permissions";
import { identityOf } from "@/lib/identity";
import { mayWrite } from "@/lib/api-access";
import { chronicleRoot } from "@/app/chronicle/lib/getManifest";

export type FilesRouteContext = { params: Promise<{ ref: string; path?: string[] }> };

export function noStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
}

export function vesselOptions() {
  return { root: chronicleRoot() };
}

// The room rule lives in lib/chronicle-room.ts, shared with /v (jgwill/Miadi#712).
export { isExchangeFile, isOutsideTheRoom } from "@/lib/chronicle-room";

/**
 * A folder name, a number, or `epNNN` → the episode's folder name.
 * Null when nothing on the shelf answers to it.
 */
export function resolveEpisodeName(ref: string): string | null {
  const value = decodeURIComponent(ref ?? "").trim();
  if (!value) return null;
  if (parseEpisodeFolder(value)) return value;

  const numeric = /^(?:ep(?:isode)?[-_ ]?)?0*(\d{1,5})$/i.exec(value);
  if (!numeric) return null;
  const wanted = Number.parseInt(numeric[1], 10);
  const matches = listEpisodes(vesselOptions()).filter((episode) => episode.number === wanted);
  // Two folders claiming one number is a real condition in this chronicle; the
  // caller is told rather than handed an arbitrary one.
  if (matches.length !== 1) return null;
  return matches[0]!.episodePath;
}

/**
 * What this caller is offered. The role says what a person of that role may
 * do; the write gate says whether this request may write at all. A role that
 * holds `edit` or `upload` without the gate would be shown Save and Add images
 * and refused on every press, so those two follow the gate here, the same
 * check PUT and POST make (jgwill/Miadi#735).
 */
export async function callerCapabilities(request: Request): Promise<EpisodeCapabilities> {
  const identity = await identityOf(request).catch(() => null);
  const capabilities = capabilitiesFor(identity?.person.role ?? null);
  if ((capabilities.edit || capabilities.upload) && !(await mayWrite(request))) {
    return { ...capabilities, edit: false, upload: false };
  }
  return capabilities;
}

/** Map the vessel's error taxonomy onto HTTP, once. */
export function vesselError(error: unknown) {
  if (error instanceof EpisodeConflictError) {
    return noStore(
      { error: error.code, message: error.message, currentRevision: error.currentRevision },
      409,
    );
  }
  if (error instanceof EpisodePathError) {
    const status =
      error.code === "ENOENT" || error.code === "NO_ROOT" ? 404 : error.code === "EXISTS" ? 409 : 400;
    return noStore({ error: error.code, message: error.message }, status);
  }
  const message = error instanceof Error ? error.message : String(error);
  console.error("[chronicle/episodes/files]", error);
  return noStore({ error: "vessel_failed", message }, 500);
}
