// Where the factory reads teachings, and a request's way into the chronicle and the circle.
// What a teaching is: packages/teachings and Episode 573, rispecs/teachings/teachings.rispec.md.
// The request's route follows the explorer's answer (app/explorer/lib/staging.ts, jgwill/Miadi#966), with one
// difference: the words are on disk before the circle is asked (REVIEW-261107.md, F4).
import path from "node:path"
import { chronicleGitRoot, landPaths, preflightChronicle, withChronicleLock } from "@miadi/inquiry-weave"
import { readEpisodeSummary } from "@miadi/episode-vessel"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import {
  keepTeachingRequest,
  readTeachingRequests,
  REQUESTS_FILE,
  requestsFile,
  TEACHINGS_FOLDER,
  answersFile,
  ANSWER_STANCE_LABEL,
  type CircleHeard,
  type ParagraphAnswer,
  type SaidLine,
  type Teaching,
  type StageLine,
  type TeachingRequest,
} from "@/packages/teachings/src/index"
import { canReadCeremony } from "@/lib/ceremony-access"
import { audit, may, type Identity } from "@/lib/identity"
import { wheel } from "@/lib/wheel"

/** The episode that keeps requests for teachings, and whose circle hears them. Episode 573 holds the practice. */
export const teachingsHome = () => process.env.MIADI_TEACHINGS_EPISODE || "2026-11-07-episode-573-closing-a-cycle-the-person-answers-the-agents-continue"
export const teachingsCeremony = () => process.env.MIADI_TEACHINGS_CEREMONY || "40af90ab-ffe7-4096-9bb6-b3804a7656ff"
export const teachingsRoot = () => chronicleRoot()
export const homeDir = () => path.join(chronicleRoot(), teachingsHome())
export const homeNumber = () => teachingsHome().match(/-episode-(\d+)-/)?.[1] ?? null

export type Heard = CircleHeard
export type Landing = { state: "landed"; sha?: string } | { state: "owed"; observed: string }

const WHEEL_PATIENCE_MS = 15_000

/** The title of an episode, by its folder, or null when the folder has no readable manifest. */
export function episodeTitle(folder: string): string | null {
  try {
    return readEpisodeSummary(folder, { root: chronicleRoot() }).title || null
  } catch {
    return null
  }
}

/** The requests kept in the teachings' episode, oldest first, each with what later lines said of it. */
export const readRequests = (): TeachingRequest[] => readTeachingRequests(homeDir())

/** One line into `teachings/requests.jsonl`: on disk at once, before anything slow is tried. */
export const keepLine = (line: TeachingRequest | SaidLine | StageLine): string => keepTeachingRequest(homeDir(), line)

/** The request said as the person's own words in the circle of the teachings' episode. The words stay in the file whatever happens. */
export async function speakRequest(identity: Identity, request: TeachingRequest): Promise<Heard> {
  const id = teachingsCeremony()
  const attempt = async (): Promise<Heard> => {
    if (!(await may(identity, "create_beats"))) return { state: "owed", reason: "Speaking in a ceremony takes the right to speak." }
    const ceremony = await wheel().ceremonies.get(id)
    if (!ceremony) return { state: "owed", reason: "The ceremony was not found." }
    if (!(await canReadCeremony(identity, ceremony))) return { state: "owed", reason: "The ceremony is open to its circle's members." }
    const source = `${teachingsHome()}/${TEACHINGS_FOLDER}/${REQUESTS_FILE}#${request.at}`
    const entry = await wheel().diary.create({
      participant: identity.person.id,
      agent: "miadi",
      phase: "nindokendaan",
      entryType: "reflection",
      content: request.question,
      ceremony_id: id,
      metadata: { participant_name: identity.person.name, source, about: request.about, tags: ["teaching-request"] },
    })
    await audit(identity, "diary.written", { type: "diary", id: entry.id }, { ceremony_id: id, phase: "nindokendaan", entryType: "reflection", source })
    return { state: "spoken", ceremony: `miadi-ceremony:${id}`, entry: entry.id }
  }
  try {
    return await Promise.race([
      attempt(),
      new Promise<Heard>((resolve) => setTimeout(() => resolve({ state: "owed", reason: "The wheel did not answer in time." }), WHEEL_PATIENCE_MS)),
    ])
  } catch (error) {
    return { state: "owed", reason: `The wheel refused: ${(error as Error).message}`.slice(0, 300) }
  }
}

/** Land `teachings/requests.jsonl` of the teachings' episode, by path, as one commit. The lines are already on disk. */
export async function landRequests(subject: string): Promise<Landing> {
  const relative = `${teachingsHome()}/${TEACHINGS_FOLDER}/${REQUESTS_FILE}`
  const owed = (observed: string): Landing => {
    console.warn(`[teachings] landing owed for ${relative}: ${observed}`)
    return { state: "owed", observed }
  }
  try {
    const gitRoot = await chronicleGitRoot(chronicleRoot())
    return await withChronicleLock(gitRoot, async () => {
      const preflight = await preflightChronicle(gitRoot)
      if (!preflight.ok) return owed(preflight.message ?? `the chronicle checkout is not ready (${preflight.code ?? preflight.branch})`)
      const result = await landPaths({
        gitRoot,
        paths: [path.relative(gitRoot, requestsFile(homeDir()))],
        subject,
        body: `A request for a teaching is kept exact, with who and when, in ${relative}, and said in the episode's circle. Specification: Episode 573, rispecs/teachings/teachings.rispec.md.`,
      })
      if (result.commit.state === "committed" && result.push.state === "pushed") return { state: "landed", ...(result.commit.sha ? { sha: result.commit.sha } : {}) }
      return owed(`${result.integration.state}: ${result.commit.observed}; ${result.push.observed}`)
    })
  } catch (error) {
    return owed((error as Error).message)
  }
}

/**
 * A reader's answer to one paragraph, said in the circle of the teachings' episode so the teacher hears it. The
 * content is the reader's note when there is one, else the answer's words. The answer stays in its file whatever
 * happens. Episode 573, the practice the first teaching teaches.
 */
export async function speakAnswer(identity: Identity, teaching: Teaching, answer: ParagraphAnswer): Promise<Heard> {
  const id = teachingsCeremony()
  const attempt = async (): Promise<Heard> => {
    if (!(await may(identity, "create_beats"))) return { state: "owed", reason: "Speaking in a ceremony takes the right to speak." }
    const ceremony = await wheel().ceremonies.get(id)
    if (!ceremony) return { state: "owed", reason: "The ceremony was not found." }
    if (!(await canReadCeremony(identity, ceremony))) return { state: "owed", reason: "The ceremony is open to its circle's members." }
    const source = `${teaching.episode}/${TEACHINGS_FOLDER}/${teaching.slug}.md#p${answer.paragraph + 1}`
    const entry = await wheel().diary.create({
      participant: identity.person.id,
      agent: "miadi",
      phase: "nindokendaan",
      entryType: "reflection",
      content: answer.note ?? ANSWER_STANCE_LABEL[answer.stance],
      ceremony_id: id,
      metadata: {
        participant_name: identity.person.name,
        source,
        stance: answer.stance,
        teaching: `${teaching.episode}/${teaching.slug}`,
        paragraph: answer.paragraph + 1,
        quote: answer.quote,
        tags: ["teaching-answer"],
      },
    })
    await audit(identity, "diary.written", { type: "diary", id: entry.id }, { ceremony_id: id, phase: "nindokendaan", entryType: "reflection", source })
    return { state: "spoken", ceremony: `miadi-ceremony:${id}`, entry: entry.id }
  }
  try {
    return await Promise.race([
      attempt(),
      new Promise<Heard>((resolve) => setTimeout(() => resolve({ state: "owed", reason: "The wheel did not answer in time." }), WHEEL_PATIENCE_MS)),
    ])
  } catch (error) {
    return { state: "owed", reason: `The wheel refused: ${(error as Error).message}`.slice(0, 300) }
  }
}

/** Land a teaching's answers file, by path, as one commit. The lines are already on disk. */
export async function landAnswers(teaching: Teaching, subject: string): Promise<Landing> {
  const file = answersFile(path.join(chronicleRoot(), teaching.episode), teaching.slug)
  const owed = (observed: string): Landing => {
    console.warn(`[teachings] landing owed for ${path.relative(chronicleRoot(), file)}: ${observed}`)
    return { state: "owed", observed }
  }
  try {
    const gitRoot = await chronicleGitRoot(chronicleRoot())
    return await withChronicleLock(gitRoot, async () => {
      const preflight = await preflightChronicle(gitRoot)
      if (!preflight.ok) return owed(preflight.message ?? `the chronicle checkout is not ready (${preflight.code ?? preflight.branch})`)
      const result = await landPaths({
        gitRoot,
        paths: [path.relative(gitRoot, file)],
        subject,
        body: `A reader's answer to a paragraph of a teaching is kept exact, with who and when, beside the teaching, and said in the teachings' circle. Specification: Episode 573, rispecs/teachings/teachings.rispec.md.`,
      })
      if (result.commit.state === "committed" && result.push.state === "pushed") return { state: "landed", ...(result.commit.sha ? { sha: result.commit.sha } : {}) }
      return owed(`${result.integration.state}: ${result.commit.observed}; ${result.push.observed}`)
    })
  } catch (error) {
    return owed((error as Error).message)
  }
}
