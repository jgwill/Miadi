// Where the factory reads teachings, and a request's way into the chronicle and the circle.
// What a teaching is: packages/teachings and Episode 573, rispecs/teachings/teachings.rispec.md.
// The request's route follows the explorer's answer (app/explorer/lib/staging.ts, jgwill/Miadi#966).
import path from "node:path"
import { chronicleGitRoot, landPaths, preflightChronicle, withChronicleLock } from "@miadi/inquiry-weave"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { keepTeachingRequest, REQUESTS_FILE, TEACHINGS_FOLDER, type TeachingRequest } from "@/packages/teachings/src/index"
import { canReadCeremony } from "@/lib/ceremony-access"
import { audit, may, type Identity } from "@/lib/identity"
import { wheel } from "@/lib/wheel"

/** The episode that keeps requests for teachings, and whose circle hears them. Episode 573 holds the practice. */
export const teachingsHome = () => process.env.MIADI_TEACHINGS_EPISODE || "2026-11-07-episode-573-closing-a-cycle-the-person-answers-the-agents-continue"
export const teachingsCeremony = () => process.env.MIADI_TEACHINGS_CEREMONY || "40af90ab-ffe7-4096-9bb6-b3804a7656ff"
export const teachingsRoot = () => chronicleRoot()
export const homeDir = () => path.join(chronicleRoot(), teachingsHome())
export const homeNumber = () => teachingsHome().match(/-episode-(\d+)-/)?.[1] ?? null

export type Heard = { state: "spoken"; ceremony: string; entry: string } | { state: "owed"; reason: string }
export type Landing = { state: "landed"; sha?: string } | { state: "owed"; observed: string }

const WHEEL_PATIENCE_MS = 15_000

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

/** Append the request's line and land that one path. The words are on disk before anything can fail. */
export async function keepAndLandRequest(request: TeachingRequest & Record<string, unknown>): Promise<Landing> {
  const owed = (observed: string): Landing => {
    console.warn(`[teachings] landing owed for ${teachingsHome()}/${TEACHINGS_FOLDER}/${REQUESTS_FILE}: ${observed}`)
    return { state: "owed", observed }
  }
  const gitRoot = await chronicleGitRoot(chronicleRoot())
  return withChronicleLock(gitRoot, async () => {
    const file = keepTeachingRequest(homeDir(), request)
    try {
      const preflight = await preflightChronicle(gitRoot)
      if (!preflight.ok) return owed(preflight.message ?? `the chronicle checkout is not ready (${preflight.code ?? preflight.branch})`)
      const result = await landPaths({
        gitRoot,
        paths: [path.relative(gitRoot, file)],
        subject: `teachings: ${request.person.name} asked for a teaching`,
        body: `A request for a teaching is kept exact, with who and when, in ${teachingsHome()}/${TEACHINGS_FOLDER}/${REQUESTS_FILE}, and said in the episode's circle.`,
      })
      if (result.commit.state === "committed" && result.push.state === "pushed") return { state: "landed", ...(result.commit.sha ? { sha: result.commit.sha } : {}) }
      return owed(`${result.integration.state}: ${result.commit.observed}; ${result.push.observed}`)
    } catch (error) {
      return owed((error as Error).message)
    }
  })
}
