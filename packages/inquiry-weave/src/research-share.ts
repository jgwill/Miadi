/**
 * Share a folder on the inquiry shelf with a talking circle or with one
 * account, or withdraw the share: its owner records it in the folder's
 * `.weave.yaml`, and the file is committed and pushed in the shelf's own
 * repository, so its history holds every share. Who reads through a share is
 * the reader's work (`@miadi/connector/research-shelf`), not this door's.
 * jgwill/Miadi#1005.
 */

import { existsSync, realpathSync } from "node:fs"
import { join, relative } from "node:path"
import { landPaths, observeGit, preflightChronicle } from "./git-landing.js"
import type { ShelfLanding } from "./open.js"
import {
  addArtefactShare,
  artefactWeavePath,
  readArtefactWeave,
  withdrawArtefactShare,
  writeArtefactWeave,
  WeaveError,
  type ArtefactOwner,
  type ArtefactShare,
  type ArtefactShareTarget,
} from "./weave.js"

export interface ShareResearchInput {
  inquiryRoot: string
  /** The shelf folder's name. */
  artefact: string
  target: ArtefactShareTarget
  /** Who shares. Only the folder's owner may. */
  by: ArtefactOwner
  /** true: withdraw the share instead of making it. */
  withdraw?: boolean
  /** false: leave `.weave.yaml` uncommitted. */
  land?: boolean
  now?: () => Date
}

export interface ShareResearchResult {
  /** `shared`, `already_shared`, `withdrawn`, or `not_shared` (nothing to withdraw). */
  status: "shared" | "already_shared" | "withdrawn" | "not_shared"
  artefact: string
  share?: ArtefactShare
  /** Every share recorded, withdrawn ones included. */
  shares: ArtefactShare[]
  shelf: ShelfLanding
}

export class ShareRefusal extends WeaveError {
  constructor(
    readonly code: "invalid_input" | "not_found" | "forbidden",
    message: string,
  ) {
    super(message)
  }
}

function checkTarget(target: ArtefactShareTarget): ArtefactShareTarget {
  const circle = "circle" in target ? target.circle?.trim() : undefined
  const person = "person_id" in target ? target.person_id?.trim() : undefined
  if (circle && person) throw new ShareRefusal("invalid_input", "A share reaches one circle or one person, not both.")
  if (!circle && !person) throw new ShareRefusal("invalid_input", "Name the circle or the person the folder is shared with.")
  const name = target.name?.trim()
  return circle ? { circle, ...(name ? { name } : {}) } : { person_id: person!, ...(name ? { name } : {}) }
}

/** Commit and push the folder's `.weave.yaml` alone, so nothing else in the folder rides along. */
async function landWeave(dir: string, subject: string, body: string): Promise<ShelfLanding> {
  const top = await observeGit(dir, ["rev-parse", "--show-toplevel"])
  if (!top.ok || !top.out) return { state: "skipped", observed: `${dir} is not inside a git repository: ${top.out}` }
  const gitRoot = top.out
  const path = relative(realpathSync(gitRoot), realpathSync(artefactWeavePath(dir)))
  const preflight = await preflightChronicle(gitRoot)
  if (!preflight.ok) return { gitRoot, path, state: "owed", observed: preflight.message ?? "the shelf repository is not ready to land" }
  const landing = await landPaths({ gitRoot, paths: [path], subject, body })
  const landed = landing.commit.state !== "owed" || /already committed/.test(landing.commit.observed)
  return {
    gitRoot,
    path,
    state: landed && landing.push.state === "pushed" ? "landed" : "owed",
    observed: `${landing.commit.observed}; ${landing.push.observed}`.replace(/\s*\n\s*/g, " "),
    landing,
  }
}

export async function shareResearchArtefact(input: ShareResearchInput): Promise<ShareResearchResult> {
  const name = input.artefact.replace(/^inquiry-artefact:/, "").trim()
  if (!/^[\w.-]+$/.test(name) || name.startsWith(".")) throw new ShareRefusal("invalid_input", "Give the shelf folder's name.")
  const dir = join(input.inquiryRoot, name)
  if (!existsSync(artefactWeavePath(dir))) throw new ShareRefusal("not_found", `No folder ${name} with a weave on the inquiry shelf.`)
  const weave = await readArtefactWeave(dir)
  if (!weave) throw new ShareRefusal("not_found", `No folder ${name} with a weave on the inquiry shelf.`)
  if (!input.by?.person_id || weave.owner?.person_id !== input.by.person_id) {
    throw new ShareRefusal("forbidden", weave.owner ? "Only the folder's owner shares it." : "No owner is recorded for that folder, so no one shares it.")
  }
  const target = checkTarget(input.target)
  const at = (input.now ?? (() => new Date()))().toISOString()

  let status: ShareResearchResult["status"]
  let share: ArtefactShare | undefined
  if (input.withdraw) {
    share = withdrawArtefactShare(weave, target, input.by, at)
    status = share ? "withdrawn" : "not_shared"
  } else {
    const made = addArtefactShare(weave, target, input.by, at)
    share = made.share
    status = made.added ? "shared" : "already_shared"
  }

  const changed = status === "shared" || status === "withdrawn"
  if (changed) await writeArtefactWeave(dir, weave)
  const id = "circle" in target ? target.circle : target.person_id
  const whom = `${"circle" in target ? "circle" : "person"} ${target.name ? `${target.name} (${id})` : id}`
  const shelf: ShelfLanding = !changed
    ? { state: "skipped", observed: "nothing changed" }
    : input.land === false
      ? { state: "skipped", observed: "landing not requested" }
      : await landWeave(dir, `research ${name}: ${status === "shared" ? "shared with" : "share withdrawn from"} ${whom}`, [
          `${input.by.name ?? input.by.person_id} ${status === "shared" ? "shared" : "withdrew"} it through inquiry-weave shareResearchArtefact.`,
          "",
          "Ref: jgwill/Miadi#1005",
        ].join("\n"))

  return { status, artefact: name, ...(share ? { share } : {}), shares: weave.shares ?? [], shelf }
}

