/**
 * GET  /api/chronicle/episodes/{ref}/inquiry — the inquiries the episode holds
 * (its inquiry/weave.yaml), and for a caller who may manage inquiries (a
 * writer, or "What episodes hold → Inquiries", jgwill/Miadi#830), the artefact
 * folders on the shelf that could be woven into it. An inquiry whose weave
 * records no issue may carry a `suggested_issue`. `capabilities.weave` says
 * whether the caller may weave; `attach` repeats it for clients written
 * before 2026-10-06. jgwill/Miadi#722.
 *
 * POST /api/chronicle/episodes/{ref}/inquiry — relate and sync an inquiry
 * artefact that already exists on the server's shelf (by bare directory name),
 * register the weave on the wheel, and land the copy. The artefact-side writes
 * live in another repository and are reported, not committed, by this door.
 * Ref: jgwill/Miadi#621.
 */

import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import {
  episodeStatus,
  readArtefactWeave,
  resolveChronicleEnv,
  resolveEpisode,
  weaveEpisodeInquiry,
} from "@miadi/inquiry-weave";
import { mayHold, requireHolding } from "@/lib/chronicle-holdings";
import { personAccess } from "@/lib/api-access";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";
import { sharedWithCircles } from "@/lib/research";
import { readerEpisodeCircles } from "@/lib/research-shares";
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

interface SuggestedIssue {
  issue: string;
  issue_url: string;
  /** The file the suggestion was read from, relative to the inquiry folder. */
  file: string;
  /** `weave`: the shelf folder's .weave.yaml records it. `hch`: a CLI's side file names it. */
  source: "weave" | "hch";
}

interface ShelfItem {
  artefact: string;
  modified: string;
  issue?: string;
  issue_url?: string;
  suggested_issue?: SuggestedIssue;
  episodes: number[];
  woven_here: boolean;
}

/**
 * An issue to suggest for an inquiry whose weave records none. The `hch` CLI
 * leaves `.hch/issue_<N>.env` beside the issue it created. That file is a
 * side effect of one tool, not a record: some folders hold two, many name no
 * repository. So it is offered only when exactly one names a GitHub issue,
 * and a person confirms it before the weave records it.
 */
async function suggestedIssue(inquiryDir: string): Promise<SuggestedIssue | undefined> {
  let names: string[];
  try {
    names = (await readdir(join(inquiryDir, ".hch"))).filter((n) => /^issue_\d*\.env$/.test(n));
  } catch {
    return undefined;
  }
  const found = new Map<string, SuggestedIssue>();
  for (const name of names) {
    const text = await readFile(join(inquiryDir, ".hch", name), "utf8").catch(() => "");
    const match = /^issue_url=\s*"?https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/issues\/(\d+)/m.exec(text);
    if (!match) continue;
    const issue = `${match[1]}/${match[2]}#${match[3]}`;
    found.set(issue, { issue, issue_url: `https://github.com/${match[1]}/${match[2]}/issues/${match[3]}`, file: `.hch/${name}`, source: "hch" });
  }
  return found.size === 1 ? [...found.values()][0] : undefined;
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
    const suggestion = weave?.issue ? undefined : await suggestedIssue(join(root, name));
    items.push({
      artefact: name,
      modified: new Date(mtime).toISOString(),
      ...(weave?.issue ? { issue: weave.issue } : {}),
      ...(weave?.issue_url ? { issue_url: weave.issue_url } : {}),
      ...(suggestion ? { suggested_issue: suggestion } : {}),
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
    const env = resolveChronicleEnv();
    const episode = await resolveEpisode(chronicleRoot(), await refOf(context));
    // A community episode is not named to a visitor (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, episode.name)) {
      return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
    }
    const [status, reader] = await Promise.all([episodeStatus(env, episode), personAccess(request)]);
    // A circle share is a live relation. Its metadata follows the same membership as the report.
    const circleIds = reader ? await readerEpisodeCircles(reader.identity.person.id, episode.name).catch(() => []) : [];
    const shared = (await sharedWithCircles(circleIds)).filter((report) => !status.inquiries.some((entry) => entry.artefact === report.artefact));
    const woven = await Promise.all(
      status.inquiries.map(async (i) => {
        // An issue the shelf artefact's .weave.yaml records (`inquiry-weave issue`
        // writes it there) comes first; a sync or a record carries it here.
        // Then a CLI's side file, in the episode's copy before the shelf's.
        const shelfWeave = i.issue ? undefined : await readArtefactWeave(i.artefactDir).catch(() => undefined);
        const suggestion: SuggestedIssue | undefined = i.issue
          ? undefined
          : shelfWeave?.issue
            ? {
                issue: shelfWeave.issue,
                issue_url: shelfWeave.issue_url ?? `https://github.com/${shelfWeave.issue.replace("#", "/issues/")}`,
                file: ".weave.yaml",
                source: "weave",
              }
            : ((await suggestedIssue(join(episode.dir, "inquiry", i.artefact))) ?? (await suggestedIssue(i.artefactDir)));
        return {
          artefact: i.artefact,
          artefact_exists: i.artefactExists,
          ...(i.issue ? { issue: i.issue } : {}),
          ...(i.issue_url ? { issue_url: i.issue_url } : {}),
          ...(suggestion ? { suggested_issue: suggestion } : {}),
          freshness: i.freshness,
        };
      }),
    );
    const attach = await mayHold(request, "inquiry");
    const shelf = attach ? await listShelf(env.inquiryRoot, query, limit, new Set(woven.map((w) => w.artefact))) : undefined;
    return noStore({
      episode: { path: episode.name, number: episode.number },
      woven,
      shared,
      count: woven.length,
      capabilities: { weave: attach, attach },
      ...(shelf ? { shelf } : {}),
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: RefRouteContext) {
  const denied = await requireHolding(request, "inquiry");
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
