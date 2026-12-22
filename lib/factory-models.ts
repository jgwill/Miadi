/**
 * The models a session may start on, read at each request (jgwill/Miadi#1338).
 *
 * The list is `models.json` beside the teams list (lib/factory-teams.ts) in
 * jgwill/miadi-orchestration-kit, the file `mct models` reads. A model added there is offered by
 * the cockpit's New session tab and the companion openers with no build. Without the file, a
 * session starts on its launcher's own model.
 */

import fs from "node:fs"
import path from "node:path"
import { teamsFile } from "./factory-teams"
import { parseSessionModels, type SessionModel } from "./tide-team-session"

export function loadSessionModels(env: NodeJS.ProcessEnv = process.env): SessionModel[] {
  const teams = teamsFile(env)
  if (!teams) return []
  const file = path.join(path.dirname(teams), "models.json")
  try {
    return parseSessionModels(JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8")))
  } catch (err) {
    console.error(`[factory-models] ${file} was not read`, err)
    return []
  }
}
