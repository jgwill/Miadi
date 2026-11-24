/**
 * One comparison of references, for every read (jgwill/Miadi#1093; W1 and C1 of
 * rispecs/episode-participants/SPEC.md).
 *
 * The ledger keeps a reference as its author wrote it, and one episode has
 * several written forms: `miadi-chronicle://92`, `miadi-chronicle://092`,
 * `miadi-chronicle:92`, `chronicle:<folder>`. Miadi reads them as one episode
 * (`matchSegment` in @miadi/inquiry-weave's chronicle-dsl). A read here does the
 * same: a chronicle address is compared by the episode it names and by what
 * follows the episode, never by its spelling. Every other reference is
 * compared as written. Nothing in the ledger is rewritten.
 */
import { episodeNumberOf } from "./episode-files.js";

export interface ChronicleAddress {
  /** The episode's number: from a numeric form, or from the folder's own name. */
  number: number | null;
  /** The folder, when the address names the episode by it. */
  folder: string | null;
  /** What follows the episode (a file path, a query, a fragment), as written. */
  rest: string;
}

const CHRONICLE = /^(?:miadi-chronicle|chronicle):(?:\/\/)?([^/?#\s]+)\/?(\S*)$/i;
/** The numeric forms Miadi's file door takes: 92, 092, ep92, episode-092. */
const NUMBERED = /^(?:ep(?:isode)?[-_]?)?0*(\d{1,5})$/i;

/** A chronicle address as the episode it names and what follows; null for any other reference. */
export function parseChronicleAddress(ref: string): ChronicleAddress | null {
  const m = CHRONICLE.exec(ref.trim());
  if (!m) return null;
  const head = m[1]!;
  const rest = m[2]!.replace(/\/$/, "");
  const numbered = NUMBERED.exec(head);
  if (numbered) return { number: Number.parseInt(numbered[1]!, 10), folder: null, rest };
  return { number: episodeNumberOf(head), folder: head, rest };
}

/**
 * A test for "this reference names the same thing as `ref`". Two folders are
 * compared as folders, because numbers collide and the folder is the key.
 * A number and a folder agree when the folder carries that number.
 */
export function refMatcher(ref: string): (other: string) => boolean {
  const wanted = parseChronicleAddress(ref);
  if (!wanted) return (other) => other === ref;
  return (other) => {
    if (other === ref) return true;
    const found = parseChronicleAddress(other);
    if (!found || found.rest !== wanted.rest) return false;
    if (wanted.folder && found.folder) return wanted.folder === found.folder;
    return wanted.number !== null && wanted.number === found.number;
  };
}

export function sameRef(a: string, b: string): boolean {
  return refMatcher(a)(b);
}

/** True when a record cites `ref`, in what it is about or in its evidence. */
export function cites(record: { refs: readonly string[]; evidence_refs: readonly string[] }, ref: string | ((other: string) => boolean)): boolean {
  const is = typeof ref === "string" ? refMatcher(ref) : ref;
  return record.refs.some(is) || record.evidence_refs.some(is);
}
