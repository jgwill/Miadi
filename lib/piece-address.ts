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

/** One spelling for each piece named, so two spellings of one address are asked once. */
export function pieceAddressKey(a: PieceAddress): string {
  return "digest" in a ? `miadi-media:${a.digest}` : `https://media.sanctuaireagentique.com/${a.episode}/${a.name}${a.version ? `/${a.version}` : ""}`;
}

/** The text with a piece's address on a line of its own, ready for the next words, or as it is when it names that piece. */
export function addPieceAddress(text: string, address: string): string {
  if (pieceAddressesIn(text, Infinity).includes(address)) return text;
  return `${text.trim() ? `${text.trimEnd()}\n` : ""}${address}\n`;
}

/** The pieces a text names, each once, in the order they are said. */
export function pieceAddressesIn(text: string, most = 6): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(new RegExp(`(?:${ADDRESS})${END}`, "g"))) {
    found.add(pieceAddressKey(pieceAddress(m)));
    if (found.size === most) break;
  }
  return [...found];
}
