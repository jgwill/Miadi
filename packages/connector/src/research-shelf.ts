/**
 * Reading what is on the inquiry shelf (jgwill/Miadi#879). save_research and the agents who work
 * on the shelf write here, and this reads it back from a later conversation without another mission.
 *
 * Who may read: the folder's owner, a person the owner shared it with, a member of a talking circle
 * the owner shared it with (for as long as they sit in it), or Miadi's write tier. A folder with no
 * owner recorded is the write tier's alone. The legacy `visibility: circle` names one of the five
 * accountable circles and admits no one; shares do (jgwill/Miadi#1005). Each answer says by which
 * route the reader was admitted.
 *
 * What can be read: the text files the episode doors read, by their path in the folder. Hidden
 * paths, links, and anything outside the folder are never served. Each answer says whether the
 * bytes are still the bytes saved and which commit holds them.
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { promisify } from "node:util";
import { activeShares, artefactVisibility, readArtefactWeave, type ArtefactShare, type ArtefactWeave } from "@miadi/inquiry-weave";
import { FileRefusal, checkRelativePath, extensionOf, pageOf, TEXT_TYPES } from "./episode-files.js";
import { digestReport, folderTitle, type ReportDigest } from "./research-digest.js";

const run = promisify(execFile);
const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const REPORT_FILE = "report.md";
/** A saved report may be 1 MB of characters; several times that is not a document anyone reads through a tool. */
export const MAX_SHELF_FILE_BYTES = 4 * 1024 * 1024;
const MAX_LISTED_FILES = 200;

export class ShelfRefusal extends Error {
  constructor(
    readonly code: "invalid_ref" | "not_found" | "forbidden",
    message: string,
  ) {
    super(message);
  }
}

/** A reader: their id, their API tier, and the talking circles they sit in now, when known. */
export interface ShelfReader {
  id: string;
  api_tier: string | null;
  circles?: Iterable<string>;
}

/** The circles a reader sits in, read only when a folder is shared with a circle. Each door reads them its own way. */
export type CircleLoader = () => Promise<Iterable<string>>;

/** One way a share reaches the reader: through a circle they sit in, or to them directly. */
export interface ShareRoute {
  via: "circle" | "person";
  /** The circle's node id, for a circle route. */
  circle?: string;
  /** The circle's name as it was shared, for a circle route. */
  circle_name?: string;
  by: { person_id: string; name?: string };
  at: string;
}

/** How a reader is admitted: as the owner, through shares (`routes`), or as Miadi's write tier. */
export interface ShelfAccess {
  as: "owner" | "shared" | "write_tier";
  routes: ShareRoute[];
}

const routeOf = (s: ArtefactShare): ShareRoute => ({
  via: s.circle ? "circle" : "person",
  ...(s.circle ? { circle: s.circle, ...(s.name ? { circle_name: s.name } : {}) } : {}),
  by: { person_id: s.by.person_id, ...(s.by.name ? { name: s.by.name } : {}) },
  at: s.at,
});

/** Whether a folder is shared with a circle, so its reader's circles are worth reading. */
export function sharedWithACircle(weave: ArtefactWeave | undefined): boolean {
  return activeShares(weave).some((s) => s.circle);
}

/** How a reader is admitted to a folder, or null. Direct shares come before circle shares. `weave` is undefined for a folder no one saved through a door. */
export function shelfAccess(weave: ArtefactWeave | undefined, reader: ShelfReader): ShelfAccess | null {
  if (weave?.owner?.person_id === reader.id) return { as: "owner", routes: [] };
  const circles = new Set(reader.circles ?? []);
  const shares = activeShares(weave);
  const routes = [...shares.filter((s) => s.person_id === reader.id), ...shares.filter((s) => s.circle && circles.has(s.circle))].map(routeOf);
  if (routes.length) return { as: "shared", routes };
  if (reader.api_tier === "write") return { as: "write_tier", routes: [] };
  return null;
}

/** Who may read a folder. */
export function canReadShelf(weave: ArtefactWeave | undefined, person: ShelfReader): boolean {
  return shelfAccess(weave, person) !== null;
}

/**
 * The reader with their circles read, when a folder needs them and the door can read them. The write
 * tier reads every folder, so for it the circles only name the route: when they cannot be read it is
 * still admitted, as the write tier, unless `strict` (listing what is shared with them, where the
 * circles are the whole answer).
 */
async function withCircles(reader: ShelfReader, weave: ArtefactWeave | undefined, load?: CircleLoader, strict = false): Promise<ShelfReader> {
  if (reader.circles || !load || !sharedWithACircle(weave) || weave?.owner?.person_id === reader.id) return reader;
  if (reader.api_tier === "write" && !strict) {
    try {
      return { ...reader, circles: await load() };
    } catch {
      return { ...reader, circles: [] };
    }
  }
  return { ...reader, circles: await load() };
}

function folderOf(root: string, name: string): string {
  if (!/^[\w.-]+$/.test(name) || name.startsWith(".")) throw new ShelfRefusal("invalid_ref", "Give the shelf folder's name, inquiry-artefact:<name> or the research_artifact record id.");
  const dir = join(root, name);
  let st;
  try {
    st = lstatSync(dir);
  } catch {
    throw new ShelfRefusal("not_found", `No folder ${name} on the inquiry shelf.`);
  }
  if (!st.isDirectory()) throw new ShelfRefusal("not_found", `No folder ${name} on the inquiry shelf.`);
  return dir;
}

function listFiles(dir: string): { files: { path: string; bytes: number; sha256?: string; readable: boolean }[]; truncated: boolean } {
  const files: { path: string; bytes: number; sha256?: string; readable: boolean }[] = [];
  let truncated = false;
  const walk = (at: string) => {
    for (const entry of readdirSync(at, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name.startsWith(".") || entry.isSymbolicLink()) continue;
      const full = join(at, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!entry.isFile()) continue;
      if (files.length >= MAX_LISTED_FILES) {
        truncated = true;
        return;
      }
      const path = relative(dir, full).split(sep).join("/");
      const bytes = lstatSync(full).size;
      const readable = extensionOf(path) in TEXT_TYPES && bytes <= MAX_SHELF_FILE_BYTES;
      files.push({ path, bytes, readable, ...(readable ? { sha256: sha256(readFileSync(full)) } : {}) });
    }
  };
  walk(dir);
  return { files, truncated };
}

/** The bytes of one file in the folder, refusing anything that leaves it. */
function readInside(dir: string, file: string): Buffer {
  let segments: string[];
  try {
    segments = checkRelativePath(file);
  } catch {
    throw new FileRefusal("invalid_path", "Name a file by its path in the folder, as files lists it. Hidden, absolute and '..' paths are not read.");
  }
  if (!(extensionOf(file) in TEXT_TYPES)) throw new FileRefusal("unsupported", `Only text files are read here (${Object.keys(TEXT_TYPES).join(", ")}).`);
  let walked = dir;
  for (const segment of segments) {
    walked = join(walked, segment);
    let st;
    try {
      st = lstatSync(walked);
    } catch {
      throw new ShelfRefusal("not_found", `No file ${file} in that folder.`);
    }
    if (st.isSymbolicLink()) throw new FileRefusal("invalid_path", `${file} passes through a link; shelf files are read by their own path only.`);
  }
  const final = lstatSync(walked);
  if (!final.isFile()) throw new ShelfRefusal("not_found", `No file ${file} in that folder.`);
  if (final.size > MAX_SHELF_FILE_BYTES) throw new FileRefusal("unsupported", `${file} is ${final.size} bytes, more than the ${MAX_SHELF_FILE_BYTES} this door reads.`);
  if (!realpathSync(walked).startsWith(realpathSync(dir) + sep)) throw new FileRefusal("invalid_path", `${file} is outside its folder.`);
  return readFileSync(walked);
}

/** Which commit last held the folder, and whether what is on disk differs from it. Unknown when git cannot say, never guessed. */
async function gitStateOf(dir: string, path = "."): Promise<{ commit?: string; committed_at?: string; uncommitted_changes?: boolean; state: "known" | "unknown" }> {
  try {
    const log = (await run("git", ["-C", dir, "log", "-1", "--format=%H%n%cI", "--", path], { timeout: 5000 })).stdout.trim().split("\n");
    const status = (await run("git", ["-C", dir, "status", "--porcelain", "--", path], { timeout: 5000 })).stdout;
    return { state: "known", ...(log[0] ? { commit: log[0], committed_at: log[1] } : {}), uncommitted_changes: status.trim().length > 0 };
  } catch {
    return { state: "unknown" };
  }
}

/** What a folder opens on: its saved report, its README, or its one document. Agent instructions are not what a folder is about. */
function defaultFile(files: { path: string; readable: boolean }[], saved?: string): string | undefined {
  const has = (path: string | undefined) => (path && files.some((f) => f.path === path && f.readable) ? path : undefined);
  const documents = files.filter((f) => f.readable && !/^(AGENTS|CLAUDE)\.md$/i.test(f.path));
  return has(saved) ?? has(REPORT_FILE) ?? has("README.md") ?? (documents.length === 1 ? documents[0]!.path : files.length === 1 && files[0]!.readable ? files[0]!.path : undefined);
}

export interface ShelfReadOptions {
  file?: string;
  offset?: number;
  revision?: string;
  maxBytes?: number;
}

/** The folder's manifest, and one file's page when a file is named or the folder holds its report. */
export async function readShelfArtefact(root: string, name: string, person: ShelfReader, opts: ShelfReadOptions & { circles?: CircleLoader } = {}) {
  const dir = folderOf(root, name);
  const weave = await readArtefactWeave(dir).catch(() => undefined);
  const access = shelfAccess(weave, await withCircles(person, weave, opts.circles));
  if (!access) {
    throw new ShelfRefusal("forbidden", weave ? "That folder belongs to another person and is not shared with you or a circle you sit in." : "No owner is recorded for that folder, so only a person with Miadi's write tier can read it.");
  }
  const { files, truncated } = listFiles(dir);
  const manifest = {
    artefact: name,
    ...(weave?.owner ? { owner: { person_id: weave.owner.person_id, name: weave.owner.name } } : {}),
    access,
    // Whom it is shared with is its owner's to see, and the write tier's; a reader sees their own routes in access.
    ...(access.as !== "shared" && weave?.shares?.length ? { shares: weave.shares } : {}),
    visibility: artefactVisibility(weave),
    ...(weave?.circle ? { circle: weave.circle } : {}),
    ...(weave?.issue ? { issue: weave.issue, issue_url: weave.issue_url } : {}),
    ...(weave?.source ? { saved: { file: weave.source.file, sha256: weave.source.sha256, bytes: weave.source.bytes, saved_at: weave.source.saved_at, via: weave.source.via, refs: weave.source.refs ?? [], ...(weave.source.bibliography ? { bibliography: weave.source.bibliography } : {}) } } : {}),
    episodes: (weave?.episodes ?? []).map((e) => (e.number !== undefined ? `miadi-chronicle://${e.number}` : e.path)),
    git: await gitStateOf(dir),
    files,
    ...(truncated ? { files_truncated: `Only the first ${MAX_LISTED_FILES} files are listed.` } : {}),
  };
  const wanted = opts.file ?? defaultFile(files, weave?.source?.file);
  if (!wanted) return { ...manifest, note: "Name a file from files to read it." };

  const bytes = readInside(dir, wanted);
  let content: string;
  try {
    content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new FileRefusal("unsupported", `${wanted} is not valid UTF-8 text.`);
  }
  const whole = sha256(bytes);
  const page = pageOf({ episode: name, file: wanted, content, size: bytes.byteLength, revision: { sha256: whole, bytes: bytes.byteLength } }, opts);
  const savedHash = weave?.source?.file === wanted ? weave.source.sha256 : undefined;
  return {
    ...manifest,
    file: wanted,
    content_type: TEXT_TYPES[extensionOf(wanted)],
    integrity: savedHash ? (savedHash === whole ? "matches_saved_sha256" : "differs_from_saved_sha256") : "no_saved_sha256",
    // git above is the whole folder; this is the one file read.
    file_git: await gitStateOf(dir, wanted),
    ...page,
  };
}

const MAIN_DOCUMENTS = ["report.md", "README.md", "readme.md"];
const AGENT_NOTES = /^(AGENTS|CLAUDE)\.md$/i;

/** One thing on the shelf, as its own files say it is: computed from them, never summarised. */
export interface ShelfListing extends ReportDigest {
  ref: string;
  artefact: string;
  /** `report`: saved through a door, with its hash. `folder`: anything else with a document. `notes`: agent instructions or unreadable files only. */
  kind: "report" | "folder" | "notes";
  /** The document its title and opening come from, the one a reader opens on. */
  main?: string;
  files: number;
  /** Saved, or last woven, or its main document's last change. */
  at?: string;
  owner?: { person_id: string; name?: string };
  visibility: string;
  circle?: string;
  issue?: string;
  issue_url?: string;
  episodes: { number?: number; title: string }[];
  saved?: { sha256: string; bytes: number; saved_at: string; via?: string; refs: string[] };
  /** How the reader it was listed for is admitted, when listed for a reader. */
  access?: ShelfAccess;
  /** The shares that admit someone now, for its owner and the write tier. */
  shares?: ArtefactShare[];
}

/** A listing as one reader may see it: how they are admitted and, for the owner or the write tier, whom it is shared with. */
export function listingFor(listing: ShelfListing, weave: ArtefactWeave | undefined, access: ShelfAccess): ShelfListing {
  const shares = access.as === "shared" ? [] : activeShares(weave);
  return { ...listing, access, ...(shares.length ? { shares } : {}) };
}

/** One folder's listing. A folder that cannot be read is listed by its name. */
export function shelfListing(root: string, name: string, weave: ArtefactWeave | undefined): ShelfListing {
  const dir = join(root, name);
  let files = 0;
  const documents: { path: string; size: number; mtime: number }[] = [];
  const walk = (at: string, depth: number) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      if (entry.name.startsWith(".") || entry.isSymbolicLink()) continue;
      const full = join(at, entry.name);
      if (entry.isDirectory()) {
        if (depth < 3) walk(full, depth + 1);
      } else if (entry.isFile()) {
        files++;
        if (depth === 0 && /\.md$/i.test(entry.name) && !AGENT_NOTES.test(entry.name)) {
          const st = statSync(full);
          documents.push({ path: entry.name, size: st.size, mtime: st.mtimeMs });
        }
      }
    }
  };
  try {
    walk(dir, 0);
  } catch {
    // Listed by its name.
  }
  const saved = weave?.source;
  const main =
    (saved ? documents.find((d) => d.path === saved.file) : undefined) ??
    MAIN_DOCUMENTS.map((n) => documents.find((d) => d.path === n)).find(Boolean) ??
    [...documents].sort((a, b) => b.size - a.size)[0];
  let digest: ReportDigest = { title: folderTitle(name), titled: false, words: 0, minutes: 0, headings: [], sections: 0, sources: 0 };
  let words = 0;
  for (const d of documents) {
    if (d.size > MAX_SHELF_FILE_BYTES) continue;
    try {
      const read = digestReport(readFileSync(join(dir, d.path), "utf8"), name);
      words += read.words;
      if (d === main) digest = read;
    } catch {
      // Listed by its name.
    }
  }
  const woven = (weave?.episodes ?? []).map((e) => e.related_at).filter(Boolean).sort().at(-1);
  const at = saved?.saved_at ?? woven ?? (main ? new Date(main.mtime).toISOString() : undefined);
  return {
    ...digest,
    words,
    minutes: Math.max(words ? 1 : 0, Math.round(words / 230)),
    ref: `inquiry-artefact:${name}`,
    artefact: name,
    kind: saved ? "report" : main ? "folder" : "notes",
    ...(main ? { main: main.path } : {}),
    files,
    ...(at ? { at } : {}),
    ...(weave?.owner ? { owner: { person_id: weave.owner.person_id, name: weave.owner.name } } : {}),
    visibility: artefactVisibility(weave),
    ...(weave?.circle ? { circle: weave.circle } : {}),
    ...(weave?.issue ? { issue: weave.issue } : {}),
    ...(weave?.issue_url ? { issue_url: weave.issue_url } : {}),
    episodes: (weave?.episodes ?? []).map((e) => ({
      ...(e.number !== undefined ? { number: e.number } : {}),
      title: folderTitle(String(e.path ?? "").split("/").filter(Boolean).at(-1)?.replace(/^\d{4}-\d{2}-\d{2}-episode-\d+-/, "") ?? ""),
    })),
    ...(saved ? { saved: { sha256: saved.sha256, bytes: saved.bytes, saved_at: saved.saved_at, ...(saved.via ? { via: saved.via } : {}), refs: saved.refs ?? [] } } : {}),
  };
}

export type ShelfSort = "newest" | "oldest" | "longest" | "title";

export function sortListings(items: ShelfListing[], sort: ShelfSort = "newest"): ShelfListing[] {
  const by: Record<ShelfSort, (a: ShelfListing, b: ShelfListing) => number> = {
    newest: (a, b) => (b.at ?? "").localeCompare(a.at ?? ""),
    oldest: (a, b) => (a.at ?? "").localeCompare(b.at ?? ""),
    longest: (a, b) => b.words - a.words,
    title: (a, b) => a.title.localeCompare(b.title),
  };
  return [...items].sort(by[sort]);
}

/**
 * The shelf as this person may read it. `mine` is what they own. `all` is every folder, the write
 * tier's alone, because a folder another person owns or no one owns is theirs to read and no one else's.
 */
export async function listShelfArtefacts(
  root: string,
  person: ShelfReader,
  opts: { scope?: "mine" | "shared" | "all"; query?: string; kind?: ShelfListing["kind"]; sort?: ShelfSort; limit?: number; offset?: number; circles?: CircleLoader } = {},
) {
  const scope = opts.scope ?? "mine";
  if (scope === "all" && person.api_tier !== "write") throw new ShelfRefusal("forbidden", "Listing the whole shelf needs Miadi's write tier. scope mine lists what you own, scope shared what is shared with you.");
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200);
  const offset = Math.max(opts.offset ?? 0, 0);
  const q = opts.query?.trim().toLowerCase();
  const items: ShelfListing[] = [];
  let reader = person;
  for (const entry of existsSync(root) ? readdirSync(root, { withFileTypes: true }) : []) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    const weave = await readArtefactWeave(join(root, entry.name)).catch(() => undefined);
    if (scope === "mine" && weave?.owner?.person_id !== person.id) continue;
    // The reader's circles are read once, at the first folder shared with a circle.
    reader = await withCircles(reader, weave, opts.circles, scope === "shared");
    const access = shelfAccess(weave, reader);
    if (!access || (scope === "shared" && access.as !== "shared")) continue;
    const item = listingFor(shelfListing(root, entry.name, weave), weave, access);
    if (opts.kind && item.kind !== opts.kind) continue;
    if (q && ![item.title, item.excerpt, item.artefact, ...item.headings].some((t) => t?.toLowerCase().includes(q))) continue;
    items.push(item);
  }
  const sorted = sortListings(items, opts.sort ?? "newest");
  return {
    scope,
    total: sorted.length,
    offset,
    limit,
    items: sorted.slice(offset, offset + limit),
    next_offset: offset + limit < sorted.length ? offset + limit : null,
    read_with: "read_research_artifact takes an item's artefact, and its main file opens first",
  };
}

/**
 * What is shared with this reader: every folder another person shared with them or with a circle
 * they sit in, each with the routes it reaches them by. Their own folders are not listed here.
 */
export async function sharedWithReader(root: string, reader: ShelfReader, circles?: CircleLoader): Promise<ShelfListing[]> {
  const items: ShelfListing[] = [];
  for (let offset: number | null = 0; offset !== null; ) {
    const page = await listShelfArtefacts(root, reader, { scope: "shared", limit: 200, offset, ...(circles ? { circles } : {}) });
    items.push(...page.items);
    offset = page.next_offset;
  }
  return items;
}
