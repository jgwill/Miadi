/**
 * GET  /api/chronicle/episodes/{ref}/inquiry — the inquiries the episode holds
 * (its inquiry/weave.yaml), and for a caller who may write, the artefact
 * folders on the shelf that could be woven into it. jgwill/Miadi#722.
 *
 * POST /api/chronicle/episodes/{ref}/inquiry — relate and sync an inquiry
 * artefact that already exists on the server's shelf (by bare directory name),
 * register the weave on the wheel, and land the copy. The artefact-side writes
 * live in another repository and are reported, not committed, by this door.
 * Ref: jgwill/Miadi#621.
 */

import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import {
  episodeStatus,
  readArtefactWeave,
  resolveEnv,
  resolveEpisode,
  weaveEpisodeInquiry,
} from "@miadi/inquiry-weave";
import { mayWrite, requireApiAccess } from "@/lib/api-access";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";
import { chronicleRoot } from "@/app/chronicle/lib/getManifest";
import {
  doorContext,
  errorResponse,
  noStore,
  optionalBoolean,
  optionalString,
  readJsonBody,
  refOf,
  type RefRouteContext,
} from "../../shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface ShelfItem {
  artefact: string;
  modified: string;
  issue?: string;
  issue_url?: string;
  episodes: number[];
  woven_here: boolean;
}

/**
 * The shelf holds research folders, some from private work, so it is listed
 * only to a caller who may attach one. Newest first, filtered by name, capped.
 * Only the folders returned have their .weave.yaml read.
 */
async function listShelf(root: string, query: string, limit: number, wovenHere: Set<string>) {
  let entries;
  try {
    entries = await readdir(root, { withFileTypes: true });
  } catch {
    return { total: 0, items: [] as ShelfItem[], unavailable: true };
  }
  const folders = entries.filter((e) => e.isDirectory() && !e.name.startsWith(".") && (!query || e.name.toLowerCase().includes(query)));
  const dated = await Promise.all(
    folders.map(async (e) => {
      try {
        return { name: e.name, mtime: (await stat(join(root, e.name))).mtimeMs };
      } catch {
        return { name: e.name, mtime: 0 };
      }
    }),
  );
  dated.sort((a, b) => b.mtime - a.mtime);
  const items: ShelfItem[] = [];
  for (const { name, mtime } of dated.slice(0, limit)) {
    const weave = await readArtefactWeave(join(root, name)).catch(() => undefined);
    items.push({
      artefact: name,
      modified: new Date(mtime).toISOString(),
      ...(weave?.issue ? { issue: weave.issue } : {}),
      ...(weave?.issue_url ? { issue_url: weave.issue_url } : {}),
      episodes: (weave?.episodes ?? []).map((e) => e.number).filter((n): n is number => typeof n === "number"),
      woven_here: wovenHere.has(name),
    });
  }
  return { total: dated.length, items, unavailable: false };
}

export async function GET(request: Request, context: RefRouteContext) {
  try {
    const params = new URL(request.url).searchParams;
    const query = (params.get("q") ?? "").trim().toLowerCase();
    const limit = Math.min(Math.max(Number(params.get("limit")) || 40, 1), 200);
    const env = resolveEnv();
    const episode = await resolveEpisode(chronicleRoot(), await refOf(context));
    // A community episode is not named to a visitor (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, episode.name)) {
      return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
    }
    const status = await episodeStatus(env, episode);
    const woven = status.inquiries.map((i) => ({
      artefact: i.artefact,
      artefact_exists: i.artefactExists,
      ...(i.issue ? { issue: i.issue } : {}),
      ...(i.issue_url ? { issue_url: i.issue_url } : {}),
      freshness: i.freshness,
    }));
    const attach = await mayWrite(request);
    const shelf = attach ? await listShelf(env.inquiryRoot, query, limit, new Set(woven.map((w) => w.artefact))) : undefined;
    return noStore({
      episode: { path: episode.name, number: episode.number },
      woven,
      count: woven.length,
      capabilities: { attach },
      ...(shelf ? { shelf } : {}),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: RefRouteContext) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  const read = await readJsonBody(request);
  if ("denied" in read) return read.denied;
  const body = read.body;
  try {
    const result = await weaveEpisodeInquiry(doorContext(), await refOf(context), {
      artefact: typeof body.artefact === "string" ? body.artefact : "",
      issue: optionalString(body.issue),
      land: optionalBoolean(body.land, true),
      dryRun: optionalBoolean(body.dryRun, false),
    });
    return noStore(result);
  } catch (error) {
    return errorResponse(error);
  }
}
