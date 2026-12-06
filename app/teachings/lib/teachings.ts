// Where the factory reads teachings, and a request's way into the chronicle and the circle.
// What a teaching is: packages/teachings and Episode 573, rispecs/teachings/teachings.rispec.md.
// The request's route follows the explorer's answer (app/explorer/lib/staging.ts, jgwill/Miadi#966), with one
// difference: the words are on disk before the circle is asked (REVIEW-261107.md, F4).
import path from "node:path"
import { circleFromNode, membersOf, membershipEdge } from "@medicine-wheel/community-identity"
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
  type RequestLine,
  type Teaching,
  type TeachingRequest,
} from "@/packages/teachings/src/index"
import { canReadCeremony } from "@/lib/ceremony-access"
import { audit, may, type Identity } from "@/lib/identity"
import { wheel } from "@/lib/wheel"

/** The episode that keeps requests for teachings, and whose circle hears them. Episode 573 holds the practice. */
export const teachingsHome = () => process.env.MIADI_TEACHINGS_EPISODE || "2026-11-07-episode-573-closing-a-cycle-the-person-answers-the-agents-continue"
export const teachingsCeremony = () => process.env.MIADI_TEACHINGS_CEREMONY || "40af90ab-ffe7-4096-9bb6-b3804a7656ff"
export const teachingsRoot = () => chronicleRoot()
export const homeDir = () => path.join(/*turbopackIgnore: true*/ chronicleRoot(), teachingsHome())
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
export const keepLine = (line: RequestLine): string => keepTeachingRequest(homeDir(), line)

/** The seat a person takes by speaking in the teachings' circle: on by default, `MIADI_TEACHINGS_SEATING=off` turns it off. */
export const seatsOnSpeaking = () => (process.env.MIADI_TEACHINGS_SEATING ?? "on").toLowerCase() !== "off"

type CeremonyRef = { id: string; circle_id?: string | null; participants: string[] }

/**
 * Seat a person in the circle a ceremony is held in, as a member, so they can speak in it. Asking for a teaching,
 * answering a paragraph and a steward's turn are said in the teachings' circle, which is held by the factory and
 * is not any episode's to guard: a person who speaks there takes a seat there, and the page says so before they
 * send. Answers `null` when seated (now or already), else the reason, in words a person can read.
 */
export async function seatToSpeak(identity: Identity, ceremony: CeremonyRef, why: string, person: { id: string } = identity.person): Promise<string | null> {
  if (person.id.startsWith("system:")) return "Sign in as a person to speak in a circle."
  if (!ceremony.circle_id) return "The ceremony has no circle to take a seat in, so only its participants may speak in it."
  const [node, edges] = await Promise.all([wheel().nodes.get(ceremony.circle_id).catch(() => null), wheel().edges.list({ limit: "all" })])
  const circle = circleFromNode(node)
  if (!circle) return "The circle of the ceremony is not on the wheel."
  const members = membersOf(circle.id, edges.items)
  if (members.some((m) => m.person_id === person.id)) return null
  if (!circle.active) return `${circle.name} is inactive, so nobody takes a seat in it.`
  if (circle.capacity !== undefined && members.length >= circle.capacity) return `${circle.name} is full.`
  const edge = membershipEdge(person.id, circle.id, "member")
  await wheel().edges.create({ from_id: edge.from_id, to_id: edge.to_id, relationship_type: edge.relationship_type, strength: edge.strength, ceremony_honored: edge.ceremony_honored, obligations: edge.obligations })
  await audit(identity, "circle.joined", { type: "circle", id: circle.id }, { as: why, ceremony_id: ceremony.id, ...(person.id !== identity.person.id ? { person_id: person.id } : {}) })
  return null
}

const OWED_PATIENCE = { state: "owed", reason: "The wheel did not answer in time." } as const

/**
 * One turn said as the person's own words in a ceremony of the wheel. The person's seat is taken first when the
 * ceremony is closed to them and seating is on (`seatsOnSpeaking`), because a refusal here left a request unheard
 * for no reason the person could act on. The words stay in their file whatever happens: this only answers
 * whether the circle heard them, and if not why, in words that say what happens next.
 */
export async function speakInCeremony(
  identity: Identity,
  turn: { ceremony?: string; content: string; source: string; tags: string[]; metadata?: Record<string, unknown>; why: string; for?: { id: string; name: string } },
): Promise<Heard> {
  const id = turn.ceremony ?? teachingsCeremony()
  // `for`: a steward says a request for the person who asked, in the words kept exact, and the turn says so.
  const speaker = turn.for ?? identity.person
  const attempt = async (): Promise<Heard> => {
    if (!(await may(identity, "create_beats"))) return { state: "owed", reason: "Speaking in a ceremony takes the right to speak, which your role does not carry." }
    const ceremony = await wheel().ceremonies.get(id)
    if (!ceremony) return { state: "owed", reason: "The ceremony was not found on the wheel." }
    // Only a seat counts for the person the turn is said for: the steward's own role does not open it for them.
    const reader: Identity = turn.for ? { ...identity, system: undefined, grants: [], person: { ...identity.person, id: turn.for.id, name: turn.for.name, role: "participant" as const } } : identity
    if (!(await canReadCeremony(reader, ceremony))) {
      if (!seatsOnSpeaking()) return { state: "owed", reason: "The ceremony is open to its circle's members, and seating on speaking is off here." }
      const refused = await seatToSpeak(identity, ceremony, turn.why, speaker)
      if (refused) return { state: "owed", reason: refused }
    }
    const entry = await wheel().diary.create({
      participant: speaker.id,
      agent: "miadi",
      phase: "nindokendaan",
      entryType: "reflection",
      content: turn.content,
      ceremony_id: id,
      metadata: {
        participant_name: speaker.name,
        source: turn.source,
        ...(turn.metadata ?? {}),
        ...(turn.for ? { said_by: { id: identity.person.id, name: identity.person.name } } : {}),
        tags: turn.tags,
      },
    })
    await audit(identity, "diary.written", { type: "diary", id: entry.id }, { ceremony_id: id, phase: "nindokendaan", entryType: "reflection", source: turn.source })
    return { state: "spoken", ceremony: `miadi-ceremony:${id}`, entry: entry.id }
  }
  try {
    return await Promise.race([attempt(), new Promise<Heard>((resolve) => setTimeout(() => resolve({ ...OWED_PATIENCE }), WHEEL_PATIENCE_MS))])
  } catch (error) {
    return { state: "owed", reason: `The wheel refused: ${(error as Error).message}`.slice(0, 300) }
  }
}

/** The request said as the person's own words in the circle of the teachings' episode, or in the ceremony a steward chose for it. */
export function speakRequest(identity: Identity, request: TeachingRequest, options: { ceremony?: string; asAsker?: boolean } = {}): Promise<Heard> {
  return speakInCeremony(identity, {
    ceremony: options.ceremony ?? request.held?.ceremony,
    ...(options.asAsker ? { for: request.person } : {}),
    content: request.question,
    source: `${teachingsHome()}/${TEACHINGS_FOLDER}/${REQUESTS_FILE}#${request.at}`,
    tags: ["teaching-request"],
    metadata: { about: request.about, ...(request.revises ? { revises: request.revises } : {}) },
    why: "asking for a teaching",
  })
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
export function speakAnswer(identity: Identity, teaching: Teaching, answer: ParagraphAnswer): Promise<Heard> {
  return speakInCeremony(identity, {
    content: answer.note ?? ANSWER_STANCE_LABEL[answer.stance],
    source: `${teaching.episode}/${TEACHINGS_FOLDER}/${teaching.slug}.md#p${answer.paragraph + 1}`,
    tags: ["teaching-answer"],
    metadata: { stance: answer.stance, teaching: `${teaching.episode}/${teaching.slug}`, paragraph: answer.paragraph + 1, quote: answer.quote },
    why: "answering a paragraph of a teaching",
  })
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
