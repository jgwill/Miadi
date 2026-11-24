/**
 * The comments of an episode, read from the ledger (jgwill/Miadi#1093; P1 of
 * rispecs/episode-participants/SPEC.md). One read model for the connector's
 * tools and for Miadi's pages, so both answer the same comments.
 *
 * A comment is an observation that carries an anchor (`body.anchor`, written
 * by comment_on_episode): the episode, and optionally a media file and a
 * position in it. The first comments were published before the anchor existed,
 * by Gérico's Space « Banque d'épisodes », with append_observation: their key
 * starts with `banque-episodes-` and the media file and position are in the
 * sentence of their `intention`. They stay comments, and that one sentence is
 * read for them. Nothing is read from a comment's own text. The other
 * observations that cite an episode are reports, and are not comments.
 */
import type { ConnectorRecord } from "./records.js";
import { parseChronicleAddress } from "./refs.js";

export interface CommentAnchor {
  /** The episode as the connector resolved it when the comment was published; null on a Space's first comments. */
  episode: { folder: string | null; number: number | null } | null;
  /** The media file: its path inside the episode, or the bare name a Space stated. Null for the whole episode. */
  media: string | null;
  at_seconds: number | null;
  until_seconds: number | null;
  /** `fields`: the record carries the anchor. `intention`: read from the sentence the Space wrote. */
  stated_in: "fields" | "intention";
}

/** The turn a comment also became in the episode's Root Circle, when its author sat there. */
export interface CircleTurn {
  ceremony_id: string;
  beat_id: string;
  circle_id?: string;
  circle_name?: string;
  at?: string;
}

export interface EpisodeComment {
  id: string;
  /** When it was published. */
  at: string;
  text: string;
  author: { person_id: string; name: string };
  /** The client it came through, when that client registered a name. */
  client: string | null;
  claim_category: string | null;
  intention: string | null;
  anchor: CommentAnchor | null;
  circle_turn: CircleTurn | null;
}

export interface CommentEpisode {
  number?: number | null;
  folder?: string | null;
  /** Another folder carries the same number: a comment that names the number alone is then shown on neither. */
  number_shared?: boolean;
}

export interface CommentFilter {
  media?: string;
  from_seconds?: number;
  to_seconds?: number;
  person_id?: string;
}

/** The key Gérico's Space « Banque d'épisodes » gives a comment it publishes with append_observation. */
export const SPACE_COMMENT_KEY = /^banque-episodes-/;
/** The sentence that Space writes in `intention`: sur « <file> », à <n> s du média. */
const SPACE_SENTENCE = /sur\s+«[\s\u00a0\u202f]*(.+?)[\s\u00a0\u202f]*»,?\s+à\s+(\d+(?:[.,]\d+)?)\s*s\b/;

const finite = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Where a comment points, from its fields, else from the Space's sentence; null for the whole episode. */
export function anchorOf(r: ConnectorRecord): CommentAnchor | null {
  const a = (r.body as Record<string, unknown>).anchor;
  if (a && typeof a === "object") {
    const anchor = a as Record<string, unknown>;
    const episode = anchor.episode && typeof anchor.episode === "object" ? (anchor.episode as Record<string, unknown>) : null;
    const at = finite(anchor.at_seconds);
    const until = finite(anchor.until_seconds);
    return {
      episode: episode ? { folder: text(episode.folder), number: finite(episode.number) } : null,
      media: text(anchor.media),
      at_seconds: at,
      until_seconds: at !== null && until !== null && until > at ? until : null,
      stated_in: "fields",
    };
  }
  if (!SPACE_COMMENT_KEY.test(r.idempotency_key ?? "")) return null;
  const said = SPACE_SENTENCE.exec(r.intention ?? "");
  if (!said) return null;
  return { episode: null, media: said[1]!.trim(), at_seconds: Number(said[2]!.replace(",", ".")), until_seconds: null, stated_in: "intention" };
}

export function isComment(r: ConnectorRecord): boolean {
  if (r.kind !== "observation" || r.state === "withdrawn") return false;
  const body = r.body as Record<string, unknown>;
  if (body.reading || !text(body.text)) return false;
  return Boolean(body.anchor && typeof body.anchor === "object") || SPACE_COMMENT_KEY.test(r.idempotency_key ?? "");
}

export function commentOf(r: ConnectorRecord): EpisodeComment {
  const turn = (r.completion_receipt as Record<string, unknown> | undefined)?.circle_turn as CircleTurn | undefined;
  return {
    id: r.id,
    at: r.created_at,
    text: String((r.body as Record<string, unknown>).text ?? ""),
    author: { person_id: r.actor.person_id, name: r.actor.name },
    client: r.actor.client_name ?? null,
    claim_category: r.claim_category ?? null,
    intention: r.intention ?? null,
    anchor: anchorOf(r),
    circle_turn: turn && typeof turn.ceremony_id === "string" && typeof turn.beat_id === "string" ? turn : null,
  };
}

/** A listed path and a bare file name agree when the name is the path's last segment. */
export function sameMedia(a: string, b: string): boolean {
  if (a === b) return true;
  const last = (p: string) => p.slice(p.lastIndexOf("/") + 1);
  return (!a.includes("/") || !b.includes("/")) && last(a) === last(b);
}

function namesEpisode(r: ConnectorRecord, anchor: CommentAnchor | null, episode: CommentEpisode): boolean {
  const byNumber = (n: number | null) => !episode.number_shared && n !== null && episode.number !== null && episode.number !== undefined && n === episode.number;
  if (anchor?.episode?.folder && episode.folder) return anchor.episode.folder === episode.folder;
  if (anchor?.episode && byNumber(anchor.episode.number)) return true;
  for (const ref of r.refs) {
    const address = parseChronicleAddress(ref);
    if (!address) continue;
    if (address.folder && episode.folder) {
      if (address.folder === episode.folder) return true;
      continue;
    }
    if (byNumber(address.number)) return true;
  }
  return false;
}

/**
 * The comments on one episode, from the folded ledger (`current()`), in order
 * of media file, then position, then time. A comment on the whole episode
 * comes before the comments at a position.
 */
export function commentsOf(records: readonly ConnectorRecord[], episode: CommentEpisode, filter: CommentFilter = {}): EpisodeComment[] {
  const out: EpisodeComment[] = [];
  for (const r of records) {
    if (!isComment(r)) continue;
    const anchor = anchorOf(r);
    if (!namesEpisode(r, anchor, episode)) continue;
    if (filter.person_id && r.actor.person_id !== filter.person_id) continue;
    if (filter.media && !(anchor?.media && sameMedia(anchor.media, filter.media))) continue;
    if (filter.from_seconds !== undefined && !(anchor?.at_seconds != null && anchor.at_seconds >= filter.from_seconds)) continue;
    if (filter.to_seconds !== undefined && !(anchor?.at_seconds != null && anchor.at_seconds <= filter.to_seconds)) continue;
    out.push(commentOf(r));
  }
  // By the file's own name, so a Space's bare name and the listed path of one file read as one sequence.
  const name = (media: string) => media.slice(media.lastIndexOf("/") + 1);
  const key = (c: EpisodeComment) => [c.anchor?.media ? name(c.anchor.media) : "", c.anchor?.at_seconds ?? -1] as const;
  return out.sort((a, b) => {
    const [am, ap] = key(a);
    const [bm, bp] = key(b);
    return am < bm ? -1 : am > bm ? 1 : ap - bp || (a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
  });
}

/** 105 → "1:45", 3725 → "1:02:05". */
export function formatPosition(seconds: number): string {
  const whole = Math.floor(seconds);
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const s = whole % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}
