/**
 * The addresses of finished pieces in what a person said or wrote (jgwill/Miadi#1430). Three forms name one:
 *
 *   https://media.sanctuaireagentique.com/587/how-do-they-know        the version in force
 *   https://media.sanctuaireagentique.com/587/how-do-they-know/v2     one version
 *   miadi-media:<sha256>, or the door's own /o/<sha256>               one exact file
 *
 * A share link (`/m/…`) is not one: it is given to a person, and a page never opens it for others. This file is
 * dependency-free, so a page and a route read the same forms. Whether a record names the address is asked of the site.
 */

export type PieceAddress = { digest: string } | { episode: number; name: string; version?: string };

/** The media host, and the same door under the app's own host. */
const DOOR = "https?://(?:media\\.sanctuaireagentique\\.com|miadi\\.sanctuaireagentique\\.com/media)";
const ADDRESS = `(?:miadi-media:(?://)?|${DOOR}/o/)([0-9a-f]{64})|${DOOR}/(\\d{1,5})/([a-z0-9][a-z0-9-]{0,79})(?:/(v\\d{1,3}))?`;
/** What may follow an address: never more of a longer word or path. */
const END = "(?![\\w-]|/[\\w-])";

function pieceAddress(m: RegExpMatchArray): PieceAddress {
  if (m[1]) return { digest: m[1] };
  return { episode: Number(m[2]), name: m[3]!, ...(m[4] ? { version: m[4] } : {}) };
}

/** One address, whole, or null when it is not a piece's. */
export function parsePieceAddress(address: string): PieceAddress | null {
  const m = new RegExp(`^(?:${ADDRESS})/?(?:[?#]\\S*)?$`).exec(address.trim());
  return m ? pieceAddress(m) : null;
}

/** The nearest name an address can hold, or an empty text when nothing of it can. */
export function plainPieceName(name: string): string {
  return name.toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-/, "").slice(0, 80).replace(/-$/, "");
}

/** One spelling for each piece named, so two spellings of one address are asked once. */
export function pieceAddressKey(a: PieceAddress): string {
  return "digest" in a ? `miadi-media:${a.digest}` : `https://media.sanctuaireagentique.com/${a.episode}/${a.name}${a.version ? `/${a.version}` : ""}`;
}

/** The text with a piece's address on a line of its own, ready for the next words, or as it is when it names that piece. */
export function addPieceAddress(text: string, address: string): string {
  if (pieceAddressesIn(text, Infinity).includes(address)) return text;
  return `${text.trim() ? `${text.trimEnd()}\n` : ""}${address}\n`;
}

/** How many pieces one turn or entry keeps and shows. The wheel's field takes no more (`MEDIA_MENTIONS_MAX`). */
export const MOST_PIECES = 12;

/** The pieces a text names, each once, in the order they are said. */
export function pieceAddressesIn(text: string, most = MOST_PIECES): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(new RegExp(`(?:${ADDRESS})${END}`, "g"))) {
    found.add(pieceAddressKey(pieceAddress(m)));
    if (found.size === most) break;
  }
  return [...found];
}

/**
 * What was said in a turn or a diary entry: its words, and the pieces the wheel keeps beside them, `media`. One written
 * before the wheel had that field (0.35.0) has only its words.
 */
export interface Said {
  text?: string;
  media?: readonly { address: string }[];
}

/** The addresses of `media` in the spelling this file gives. One that is no piece's is left out. */
function keptAddresses(media: Said["media"]): string[] {
  return (media ?? []).flatMap(({ address }) => {
    const named = parsePieceAddress(address);
    return named ? [pieceAddressKey(named)] : [];
  });
}

/** The pieces a turn or an entry speaks about, by address: those kept beside its words first, then those its words name. */
export function pieceAddressesOf({ text, media }: Said): string[] {
  return [...new Set([...keptAddresses(media), ...pieceAddressesIn(text ?? "", Infinity)])];
}

/** What this file reads of a piece the site found (`PieceView`). The version its card plays is the first. */
interface FoundPiece {
  name?: string;
  episode?: { name: string };
  versions: readonly { address?: string }[];
}

/**
 * Of the pieces found for `pieceAddressesOf`, in its order, each once. Two addresses of one file are one piece. A short
 * address opens the version in force today, and what was kept is the version it opened when it was said: so it adds
 * nothing where a version of that piece is kept.
 */
export function eachPieceOnce<P extends FoundPiece>(found: readonly { address: string; piece: P }[], media: Said["media"]): { address: string; piece: P }[] {
  const kept = new Set(keptAddresses(media));
  const files = new Set<string | undefined>();
  const keptPieces = new Set<string>();
  return found.filter(({ address, piece }) => {
    const whole = JSON.stringify([piece.episode?.name, piece.name, piece.versions.map((version) => version.address ?? "").sort()]);
    const named = parsePieceAddress(address);
    const anyVersion = named !== null && !("digest" in named) && !named.version;
    if (files.has(piece.versions[0]?.address) || (anyVersion && keptPieces.has(whole))) return false;
    files.add(piece.versions[0]?.address);
    if (kept.has(address)) keptPieces.add(whole);
    return true;
  });
}
