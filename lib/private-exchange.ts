/**
 * What a companion and a person say to each other is read by people signed in.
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
 * Nothing changes for a person signed in, nor for a caller `requireApiAccess`
 * already lets read the whole ledger.
 */

import { requireApiAccess } from "@/lib/api-access"
import { requestIsSignedIn } from "@/lib/chronicle-audience"
import { currentIdentity, trustedTailnetReader } from "@/lib/session"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { teachingsOf } from "@/packages/teachings/src/index"

/** For a page: may whoever is reading see what a companion and a person said? */
export async function readerReadsExchange(): Promise<boolean> {
  return (await currentIdentity()) !== null || (await trustedTailnetReader())
}

/** For a route: may the caller see it? */
export async function requestReadsExchange(request: Request): Promise<boolean> {
  return (await requestIsSignedIn(request)) || (await requireApiAccess(request)) === null
}

/** The ledger voices this episode's files name as the reading of one of its texts. None when they cannot be read. */
export function readingVoices(episode: string): Set<string> {
  try {
    return new Set(teachingsOf(chronicleRoot(), episode).flatMap((teaching) => (teaching.voice ? [teaching.voice] : [])))
  } catch {
    return new Set()
  }
}
