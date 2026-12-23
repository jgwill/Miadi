/**
 * Shared pieces of the Chronicle episode door (/api/chronicle/episodes/**).
 *
 * The filesystem is never addressed by the caller. Everything below hands a
 * reference (a number, epNNN, or a directory name) to @miadi/inquiry-weave,
 * which owns minting, landing, lineage, inquiry weaving, registration, and the
 * five-stage proof. Reads are public; every write passes the writer gate.
 *
 * Ref: jgwill/Miadi#621, jgwill/miadi-orchestration-kit#41.
 */

import { NextResponse } from "next/server";
import {
  AmbiguousEpisodeError,
  EpisodeResolutionError,
  EpisodeServiceError,
  LineageError,
  WeaveError,
  resolveDoorContext,
  withoutHost,
  type EpisodeDoorContext,
} from "@miadi/inquiry-weave";
import { mayWrite } from "@/lib/api-access";
import { holdingCapabilities } from "@/lib/chronicle-holdings";
import { chronicleRoot } from "@/app/chronicle/lib/getManifest";

export function noStore(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

/** One context per request: the app's chronicle root, the door's wheel rule. */
export function doorContext(): EpisodeDoorContext {
  return resolveDoorContext({ chronicleRoot: chronicleRoot() });
}

/**
 * What this caller may do at the door. `mint` makes episodes and stays with
 * writers; `hold.<kind>` says which kinds of holding they may attach, change
 * or remove (lib/chronicle-holdings.ts, jgwill/Miadi#830).
 */
export async function capabilities(request: Request) {
  const mint = await mayWrite(request);
  return { view: true, mint, hold: await holdingCapabilities(request, mint) };
}

const STATUS_BY_CODE: Record<EpisodeServiceError["code"], number> = {
  identity_required: 422,
  invalid_number: 422,
  invalid_date: 422,
  invalid_field: 422,
  invalid_branch: 422,
  invalid_audience: 422,
  chapter_not_episode: 409,
  invalid_ref: 422,
  invalid_artefact: 422,
  invalid_reference: 422,
  number_taken: 409,
  number_unverifiable: 409,
  wheel_refused: 409,
  chronicle_not_main: 409,
  chronicle_busy: 409,
  chronicle_integration_refused: 409,
  manifest_missing: 409,
  weave_error: 409,
  invalid_review: 422,
  review_not_found: 404,
  review_unreachable: 502,
  invalid_media: 422,
  media_conflict: 409,
  invalid_foundation: 422,
  foundation_not_found: 404,
  foundation_unreachable: 502,
  invalid_notebook: 422,
  invalid_prototype: 422,
  invalid_tracing: 422,
  invalid_rispec: 422,
  invalid_pde: 422,
};

export function errorResponse(error: unknown) {
  if (error instanceof EpisodeServiceError) {
    const body: Record<string, unknown> = { error: error.code, message: error.message };
    if (error.detail !== undefined) body.detail = error.detail;
    return noStore(body, STATUS_BY_CODE[error.code] ?? 409);
  }
  if (error instanceof AmbiguousEpisodeError) {
    // No folder names: a candidate may be a community episode, and these doors
    // answer visitors (#713 verification, V5). The folder name resolves uniquely.
    return noStore({ error: "episode_ambiguous", message: "Several episodes answer to that reference; name the episode by its folder name" }, 409);
  }
  if (error instanceof EpisodeResolutionError) {
    // The same words a hidden episode gets, and no server path: a visitor
    // cannot tell a community episode from a missing one (#713 review, F7).
    return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
  }
  if (error instanceof LineageError) {
    return noStore({ error: "manifest_missing", message: error.message }, 409);
  }
  if (error instanceof WeaveError) {
    return noStore({ error: "weave_error", message: error.message }, 409);
  }
  const message = error instanceof Error ? error.message : String(error);
  console.error("[chronicle/episodes]", error);
  // A file error names the host's folders, and these doors answer visitors. The log keeps it whole (jgwill/Miadi#1361).
  return noStore({ error: "episode_failed", message: withoutHost(message) }, 500);
}

/** Parse a JSON object body, or answer the 400 the attention door answers. */
export async function readJsonBody(request: Request): Promise<{ body: Record<string, unknown> } | { denied: Response }> {
  let parsed: unknown;
  try {
    parsed = await request.json();
  } catch {
    return { denied: noStore({ error: "invalid_json", message: "request body must be JSON" }, 400) };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { denied: noStore({ error: "invalid_json", message: "request body must be a JSON object" }, 400) };
  }
  return { body: parsed as Record<string, unknown> };
}

export type RefRouteContext = { params: Promise<{ ref: string }> };

export async function refOf(context: RefRouteContext): Promise<string> {
  const { ref } = await context.params;
  return decodeURIComponent(ref ?? "").trim();
}

export function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

export function optionalBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}
