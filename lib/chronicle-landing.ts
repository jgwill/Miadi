/**
 * What a door of the app writes in the chronicle, the factory commits (jgwill/Miadi#1229).
 *
 * A door that wrote files names them here, and they are committed and pushed through the one landing
 * mechanism (`@miadi/inquiry-weave`, git-landing.ts): those files, never the whole tree. The person's
 * words are already on disk, so nothing here throws and no door refuses because of git. The answer says
 * `landing: { state: "landed" | "owed" | "landing" }`, what is owed is kept with its reason, and the
 * next landing by any door takes it.
 *
 * A caller that lands its own work later asks with `land: false`: `{ state: "written" }`.
 */

import path from "node:path"
import { landWritten, type WrittenLanding } from "@miadi/inquiry-weave"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"

/** A person waits for the door, not for a slow network: past this the landing goes on after the answer. */
const ANSWER_WITHIN_MS = 10_000

export type DoorLanding = WrittenLanding | { state: "written"; observed: string }

export interface DoorWrite {
  /** The route, as `METHOD /path`: what the list of uncommitted files names. */
  door: string
  /** The episode's folder name. */
  episode: string
  /** The files written, from the episode's folder. */
  files: string[]
  /** What was done, in a few words, after `ep<N>: `. Never a person's words. */
  what: string
  by?: string | null
  /** `land: false` in the request's body: the files stay in the checkout, and the caller lands them. */
  land?: unknown
}

const oneLine = (value: string) => value.replace(/\s+/g, " ").trim()

export async function landDoorWrite(write: DoorWrite): Promise<DoorLanding> {
  if (write.land === false) return { state: "written", observed: "kept in the episode's folder and not committed: land: false" }
  const root = chronicleRoot()
  const number = /-episode-0*(\d+)/.exec(write.episode)?.[1]
  const by = write.by ? oneLine(write.by).slice(0, 80) : ""
  const landing = await landWritten({
    chronicleRoot: root,
    files: [...new Set(write.files)].map((file) => path.join(/*turbopackIgnore: true*/ root, write.episode, file)),
    door: write.door,
    ...(by ? { by } : {}),
    subject: `${number ? `ep${number}` : write.episode}: ${oneLine(write.what).slice(0, 120)}`,
    body: [`Written through ${write.door}${by ? ` by ${by}` : ""}.`, "", "Ref: jgwill/Miadi#1229"].join("\n"),
    answerWithinMs: ANSWER_WITHIN_MS,
  })
  if (landing.state === "owed") console.warn(`[chronicle-landing] owed: ${write.door} ${write.episode}/${write.files.join(" ")}: ${landing.observed}`)
  return landing
}

/** The same, for a door that holds the files' places on disk. Undefined when they are no episode's: another repository holds them. */
export async function landDoorFiles(write: Omit<DoorWrite, "episode">): Promise<DoorLanding | undefined> {
  const held = write.files.map(episodeFileOf).filter((one) => one !== null)
  if (!held.length) return undefined
  const { episode } = held[0]
  return landDoorWrite({ ...write, episode, files: held.filter((one) => one.episode === episode).map((one) => one.file) })
}

/** The episode a file on disk belongs to, and its path there. Null when it is not an episode's file. */
function episodeFileOf(file: string): { episode: string; file: string } | null {
  const inside = path.relative(chronicleRoot(), file)
  const [episode, ...rest] = inside.split(path.sep)
  if (!episode || episode === ".." || path.isAbsolute(inside) || !/-episode-\d+/.test(episode) || !rest.length) return null
  return { episode, file: rest.join("/") }
}
