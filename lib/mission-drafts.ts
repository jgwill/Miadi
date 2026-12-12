import { createHash, randomUUID } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import type { MissionView } from "@miadi/llmops/missions"
import { viewRoots, viewRootsHolding } from "@/lib/tide-prepared-store"
import { readerPath } from "@/lib/tide-draft-readers"

export const DRAFT_MISSION_ID = /^mission:[0-9a-f]{32}$/

/** A factory record created explicitly from a saved version, independent of Tide's state (#1274). */
export interface DraftMission {
  id: string
  state: "draft"
  author: { id: string; name: string }
  created_at: string
  title: string
  terminal_draft: { id: string; version: number }
}

function missionsDir(env: NodeJS.ProcessEnv = process.env): string {
  const dir = env.MIADI_MISSION_DRAFTS_DIR?.trim() || path.join(env.MIADI_FACTORY_DIR?.trim() || "/srv/miadi/factory", "mission-drafts")
  if (viewRootsHolding(dir, viewRoots()).length) throw new Error("The mission drafts store must be outside the viewer's roots.")
  return dir
}

/** A stable creation key. A terminal draft alone never makes the corresponding record exist. */
function idFor(author: string, draft: string): string {
  return `mission:${createHash("sha256").update(JSON.stringify([author, draft])).digest("hex").slice(0, 32)}`
}

export function draftMissionOf(id: string, author: string): DraftMission | null {
  if (!DRAFT_MISSION_ID.test(id)) return null
  try {
    const stored = JSON.parse(fs.readFileSync(path.join(missionsDir(), `${id.slice(8)}.json`), "utf8")) as DraftMission
    return stored.id === id && stored.author.id === author && stored.state === "draft" ? stored : null
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null
    throw error
  }
}

export function missionFromTerminalDraft(author: string, draft: string): DraftMission | null {
  return draftMissionOf(idFor(author, draft), author)
}

export function createDraftMission(
  author: DraftMission["author"], terminal_draft: DraftMission["terminal_draft"], title: string,
): { mission: DraftMission; created: boolean } {
  const id = idFor(author.id, terminal_draft.id)
  const existing = draftMissionOf(id, author.id)
  if (existing) return { mission: existing, created: false }
  const dir = missionsDir()
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  if (fs.statSync(dir).mode & 0o077) fs.chmodSync(dir, 0o700)
  const mission: DraftMission = { id, state: "draft", author, created_at: new Date().toISOString(), title, terminal_draft }
  const tmp = path.join(dir, `.${randomUUID()}.tmp`)
  try {
    fs.writeFileSync(tmp, JSON.stringify(mission) + "\n", { flag: "wx", mode: 0o600 })
    // Install once across concurrent requests, after the full record is readable.
    fs.linkSync(tmp, path.join(dir, `${id.slice(8)}.json`))
    return { mission, created: true }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") {
      const winner = draftMissionOf(id, author.id)
      if (winner) return { mission: winner, created: false }
    }
    throw error
  } finally {
    fs.rmSync(tmp, { force: true })
  }
}

export function draftMissionViews(author: string): MissionView[] {
  let files: string[]
  try {
    files = fs.readdirSync(missionsDir())
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw error
  }
  return files.flatMap((file): MissionView[] => {
    if (!/^[0-9a-f]{32}\.json$/.test(file)) return []
    const mission = draftMissionOf(`mission:${file.slice(0, -5)}`, author)
    if (!mission) return []
    return [{
      id: mission.id, source: "factory", title: mission.title, goal: "", successCriteria: [],
      status: mission.state, sourceStatus: "Draft", rootSessionId: null, agentIds: [], sessions: [],
      teams: [], milestones: [], createdAt: mission.created_at, startedAt: null, endedAt: null, episodes: [],
      terminalDraftUrl: readerPath(mission.terminal_draft.id), terminalDraftVersion: mission.terminal_draft.version,
    }]
  })
}
