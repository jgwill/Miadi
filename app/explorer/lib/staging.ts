// The staging root on this host, and an answer's way into the chronicle and the circle.
// What is read and how it is kept safe: lib/staging-read.mjs. Ref: jgwill/Miadi#966.
import path from "node:path"
import { chronicleGitRoot, landPaths, preflightChronicle, withChronicleLock } from "@miadi/inquiry-weave"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { ANSWERS_FILE, STAGING_FOLDER, appendAnswer } from "@/lib/staging-read.mjs"
import { explorerCeremony } from "@/lib/explorer-host.mjs"
import { canReadCeremony } from "@/lib/ceremony-access"
import { audit, may, type Identity } from "@/lib/identity"
import { wheel } from "@/lib/wheel"

export const stagingRoot = () => path.join(chronicleRoot(), STAGING_FOLDER)

export type Heard = { state: "spoken"; ceremony: string; entry: string } | { state: "owed"; reason: string }
export type Landing = { state: "landed"; sha?: string } | { state: "owed"; observed: string }

const WHEEL_PATIENCE_MS = 15_000

/** The answer as the person's own turn in the staging ceremony. Whatever happens here, the words stay in the folder. */
export async function speakInTheCircle(identity: Identity, what: { slug: string; file: string; part: string; text: string }): Promise<Heard> {
  const id = explorerCeremony()
  if (!id) return { state: "owed", reason: "No ceremony is named on this host." }
  const attempt = async (): Promise<Heard> => {
    if (!(await may(identity, "create_beats"))) return { state: "owed", reason: "Speaking in a ceremony takes the right to speak." }
    const ceremony = await wheel().ceremonies.get(id)
    if (!ceremony) return { state: "owed", reason: "The ceremony was not found." }
    if (!(await canReadCeremony(identity, ceremony))) return { state: "owed", reason: "The ceremony is open to its circle's members." }
    const source = `${STAGING_FOLDER}/${what.slug}/${what.file}#${what.part}`
    const entry = await wheel().diary.create({
      participant: identity.person.id,
      agent: "miadi",
      phase: "nindokendaan",
      entryType: "reflection",
      content: what.text,
      ceremony_id: id,
      metadata: { participant_name: identity.person.name, source, tags: ["explorer"] },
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

/** Append the line and land that one path. The words are on disk before anything can fail. */
export async function keepAndLand(dir: string, slug: string, person: string, answer: Record<string, unknown>): Promise<Landing> {
  const owed = (observed: string): Landing => {
    console.warn(`[explorer] landing owed for ${slug}/${ANSWERS_FILE}: ${observed}`)
    return { state: "owed", observed }
  }
  const gitRoot = await chronicleGitRoot(chronicleRoot())
  return withChronicleLock(gitRoot, async () => {
    appendAnswer(dir, answer)
    try {
      const preflight = await preflightChronicle(gitRoot)
      if (!preflight.ok) return owed(preflight.message ?? `the chronicle checkout is not ready (${preflight.code ?? preflight.branch})`)
      const result = await landPaths({
        gitRoot,
        paths: [path.relative(gitRoot, path.join(dir, ANSWERS_FILE))],
        subject: `staging ${slug}: ${person} answered`,
        body: `The explorer host keeps a person's answer exact, with who and when, in ${STAGING_FOLDER}/${slug}/${ANSWERS_FILE}. Ref: jgwill/Miadi#966.`,
      })
      if (result.commit.state === "committed" && result.push.state === "pushed") return { state: "landed", ...(result.commit.sha ? { sha: result.commit.sha } : {}) }
      return owed(`${result.integration.state}: ${result.commit.observed}; ${result.push.observed}`)
    } catch (error) {
      return owed((error as Error).message)
    }
  })
}
