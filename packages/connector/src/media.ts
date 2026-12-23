/**
 * The media an episode holds, read from its own records (jgwill/Miadi#1218, jgwill/Miadi#1390): the films it made, each with its
 * versions and the one in force (`film/<folder>/film.json`, schema miadi.film.v1), and the pieces its
 * `episode.yaml` lists under `media:`. The bytes are kept by the factory's media door (packages/media-door),
 * which checks the sign-in of whoever opens an address. Nothing here reads the storage, signs a link or creates
 * a share.
 *
 * Takes, captures, what is said in a ceremony and a companion's voice are never listed: only these two records
 * are read, and an entry that names itself a take is left out.
 */
import { parse } from "yaml";

export const DEFAULT_MEDIA_DOOR = "https://media.sanctuaireagentique.com";

const ADDRESS = /^miadi-media:(?:\/\/)?([0-9a-f]{64})$/;
/** The names and versions the media door opens by a short address (packages/media-door/src/pages.ts). */
const PIECE_NAME = /^[a-z0-9][a-z0-9-]{0,79}$/;
const VERSION = /^v\d{1,3}$/;
const FILM_RECORD = /^film\/[^/]+\/film\.json$/;

const str = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);
const num = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** The digest of a `miadi-media:` address, or null for anything else. */
export function mediaDigest(address: unknown): string | null {
  return typeof address === "string" ? (ADDRESS.exec(address.trim())?.[1] ?? null) : null;
}

export function isFilmRecord(path: string): boolean {
  return FILM_RECORD.test(path);
}

/**
 * The one place an address a person opens is made. A film opens by its episode's number and its name, a version of
 * it by its version after them. Anything without a short address opens by its digest.
 */
export function openAddress(o: { door: string; digest: string; episode?: number | null; name?: string; version?: string }): string {
  const door = o.door.replace(/\/+$/, "");
  if (typeof o.episode === "number" && o.name && PIECE_NAME.test(o.name) && (o.version === undefined || VERSION.test(o.version))) {
    return `${door}/${o.episode}/${o.name}${o.version ? `/${o.version}` : ""}`;
  }
  return `${door}/o/${o.digest}`;
}

export interface FilmVersion {
  version: string;
  in_force: boolean;
  state?: string;
  seconds?: number;
  made_at?: string;
  /** Whether the factory's storage holds it. False: the file is only where it was made, and no address opens it. */
  stored: boolean;
  address?: string;
  open?: string;
}

export interface Film {
  name: string;
  /** Its short name, which the door opens too. */
  short?: string;
  title: string;
  /** The film's own record in the episode, which read_episode_file reads. */
  record: string;
  in_force: string | null;
  /** Opens the version in force, whichever it becomes. Absent while that version is not stored. */
  open?: string;
  versions: FilmVersion[];
}

export interface Piece {
  title: string;
  name?: string;
  mime?: string;
  bytes?: number;
  stage?: string;
  /** The chapter the piece belongs to, when the episode names one. */
  segment?: string;
  address: string;
  open: string;
}

const order = (v: string) => Number(/^v(\d+)$/.exec(v)?.[1] ?? -1);

/** A film's record as an answer: the version in force first, then the others, newest first. Throws what is wrong with it. */
export function filmOf(text: string, record: string, o: { door: string; episode: number | null }): Film {
  const raw = JSON.parse(text) as Record<string, unknown> | null;
  if (raw?.schema !== "miadi.film.v1") throw new Error("not a miadi.film.v1 record");
  const name = str(raw.name);
  if (!name) throw new Error("the record has no name");
  const inForce = str((raw.in_force as Record<string, unknown> | undefined)?.version) ?? null;
  const versions = (Array.isArray(raw.versions) ? raw.versions : []).flatMap((v: Record<string, unknown> | null): FilmVersion[] => {
    const version = str(v?.version);
    if (!v || !version) return [];
    const digest = mediaDigest(v.media);
    const state = str(v.state);
    const seconds = num(v.seconds);
    const madeAt = str(v.at);
    return [
      {
        version,
        in_force: version === inForce,
        ...(state ? { state } : {}),
        ...(seconds !== undefined ? { seconds } : {}),
        ...(madeAt ? { made_at: madeAt } : {}),
        stored: digest !== null,
        ...(digest ? { address: `miadi-media:${digest}`, open: openAddress({ door: o.door, digest, episode: o.episode, name, version }) } : {}),
      },
    ];
  });
  versions.sort((a, b) => Number(b.in_force) - Number(a.in_force) || order(b.version) - order(a.version));
  const current = mediaDigest(versions.find((v) => v.in_force)?.address);
  const short = str(raw.short);
  return {
    name,
    ...(short && short !== name ? { short } : {}),
    title: str(raw.title) ?? name,
    record,
    in_force: inForce,
    ...(current ? { open: openAddress({ door: o.door, digest: current, episode: o.episode, name }) } : {}),
    versions,
  };
}

/** The pieces `episode.yaml` lists under `media:`, in the order written. Throws when the manifest does not parse. */
export function piecesOf(manifest: string, o: { door: string; episode: number | null; films?: readonly Film[] }): Piece[] {
  const media = (parse(manifest) as { media?: unknown } | null)?.media;
  if (!Array.isArray(media)) return [];
  const entries = media.flatMap((e: Record<string, unknown> | null) => {
    const digest = mediaDigest(e?.address);
    return e && digest && !(str(e.nature) && str(e.nature) !== "rendering") ? [{ e, digest, name: str(e.name) }] : [];
  });
  // The door opens a name as the film's when a film has it, else as the last entry that carries it.
  const filmNames = new Set((o.films ?? []).flatMap((f) => [f.name, ...(f.short ? [f.short] : [])]));
  const filmed = new Set((o.films ?? []).flatMap((f) => f.versions.flatMap((v) => (v.address ? [v.address] : []))));
  return entries.flatMap(({ e, digest, name }, i): Piece[] => {
    const address = `miadi-media:${digest}`;
    if (filmed.has(address)) return [];
    const named = name && !filmNames.has(name) && !entries.slice(i + 1).some((later) => later.name === name) ? name : undefined;
    const mime = str(e.mime);
    const bytes = num(e.bytes);
    const stage = str(e.stage);
    const segment = str(e.segment);
    return [
      {
        title: str(e.title) ?? name ?? address.slice(0, 24),
        ...(name ? { name } : {}),
        ...(mime ? { mime } : {}),
        ...(bytes !== undefined ? { bytes } : {}),
        ...(stage ? { stage } : {}),
        ...(segment ? { segment } : {}),
        address,
        open: openAddress({ door: o.door, digest, episode: o.episode, name: named }),
      },
    ];
  });
}
