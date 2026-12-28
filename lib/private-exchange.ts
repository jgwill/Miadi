/**
 * What a companion and a person say to each other is read by the people its conversation opens to.
 *
 * Guillaume, 2026-12-23 (take 261223073803 of Episode 587), about the episodes open
 * to the public: "what we say to each other should remain private". Until then one
 * public episode's voices and replies were as public as its room (jgwill/Miadi#712).
 * A visitor now gets none of it, at every door it came out of (jgwill/Miadi#1367):
 * the room and its conversation page, the voices of the ledger, their audio, a
 * reply's audio, and the marks on a drawing, which hold a person's words and the
 * seat's answers.
 *
 * A ledger voice says which session spoke, never what it reads. So a visitor hears
 * one only when the episode's own files name it: a teaching's `voice:` line. Any
 * other voice is held back, a companion's or not, because nothing says it is a
 * reading. The recordings kept as files in the episode's folder are not in the
 * ledger and stay as they were.
 *
 * Since jgwill/Miadi#1427 a conversation opens to a seat, and from one moment on
 * (`rispecs/companion-access/SPEC.md`). These doors follow the same answer: signing in opens
 * the room and its other recordings, and no word of a conversation. A caller
 * `requireApiAccess` lets read the whole ledger reads everything, as before.
 */

import { requireApiAccess } from "@/lib/api-access"
import { canReadCeremony } from "@/lib/ceremony-access"
import { SEAT_READS_FROM } from "@/lib/companion-access"
import { episodeOpensTo } from "@/lib/companion-place"
import { identityOf, type Identity } from "@/lib/identity"
import { currentIdentity, currentTier, trustedTailnetReader } from "@/lib/session"
import { wheel } from "@/lib/wheel"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { teachingsOf } from "@/packages/teachings/src/index"

/** Read from its first word. */
export const FROM_THE_START = ""

/**
 * From when a person reads what was said in a place, an episode's folder or the path of a conversation held in one of
 * its ceremonies: the moment a seat reads from, or null when nothing opens it. A wheel that does not answer opens nothing.
 */
async function seatReadsFrom(identity: Identity | null, place: string): Promise<string | null> {
  if (!identity) return null
  if (identity.system) return FROM_THE_START
  try {
    const [episode, ...inside] = place.split("/")
    if (inside.length === 0) return (await episodeOpensTo(identity, episode!)) ? SEAT_READS_FROM : null
    const ceremony = inside[0] === "ceremonies" && inside[1] ? await wheel().ceremonies.get(inside[1]) : null
    return ceremony && (await canReadCeremony(identity, ceremony)) ? SEAT_READS_FROM : null
  } catch {
    return null
  }
}

/** Is something said at this moment read by whoever reads from `from`? */
export const readFrom = (from: string | null, at: string): boolean => from !== null && (from === FROM_THE_START || Date.parse(at) >= Date.parse(from))

/** For a page: from when does whoever is reading see what a companion and a person said here? Null: they see none of it. */
export async function readerExchangeFrom(place: string): Promise<string | null> {
  if (await trustedTailnetReader()) return FROM_THE_START
  const identity = await currentIdentity()
  return (await currentTier(identity)) ? FROM_THE_START : seatReadsFrom(identity, place)
}

/** For a route: the same answer for the caller. */
export async function requestExchangeFrom(request: Request, place: string): Promise<string | null> {
  if ((await requireApiAccess(request)) === null) return FROM_THE_START
  return seatReadsFrom(await identityOf(request).catch(() => null), place)
}

/** The ledger voices this episode's files name as the reading of one of its texts. None when they cannot be read. */
export function readingVoices(episode: string): Set<string> {
  try {
    return new Set(teachingsOf(chronicleRoot(), episode).flatMap((teaching) => (teaching.voice ? [teaching.voice] : [])))
  } catch {
    return new Set()
  }
}
