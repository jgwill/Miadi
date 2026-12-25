/**
 * GET  /api/e/file?p=<abs>  the text of a file /v shows, with its revision
 * PUT  /api/e/file?p=<abs>  { content, expectedRevision } → the new state, or
 *                           409 with `currentRevision` when the file moved
 *
 * The /e editor's door (jgwill/Miadi#710). It answers the contract
 * `httpEpisodeFiles` from `@miadi/episode-ui` speaks, so the chronicle's editor
 * mounts on it unchanged. Both verbs need a signed-in person holding
 * `miadi_edit_file`: admins through their role's `*`, anyone else through a
 * grant from /admin. Reading is gated too, because this door serves the file
 * whole to an editor; /v stays the reading door.
 */

import path from "node:path"
import { NextResponse } from "next/server"
import { EpisodeConflictError, EpisodePathError } from "@miadi/episode-vessel"
import { landDoorFiles } from "@/lib/chronicle-landing"
import { requireIdentity } from "@/lib/identity"
import { EDIT_PERMISSION, readEditable, writeEditable, type EditableText } from "@/app/e/file-editor"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

function noStore(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })
}

function requestedPath(request: Request): string | null {
  const params = new URL(request.url).searchParams
  return params.get("p") ?? params.get("path")
}

function view(text: EditableText) {
  return {
    filePath: text.filePath,
    content: text.content,
    contentType: text.contentType,
    size: text.size,
    revision: text.revision,
  }
}

function refusal(error: unknown) {
  if (error instanceof EpisodeConflictError) {
    return noStore({ error: error.code, message: error.message, currentRevision: error.currentRevision }, 409)
  }
  if (error instanceof EpisodePathError) {
    const status =
      error.code === "OUTSIDE" || error.code === "DOT_SEGMENT"
        ? 403
        : error.code === "ENOENT"
          ? 404
          : error.code === "NOT_EDITABLE"
            ? 415
            : error.code === "TOO_LARGE"
              ? 413
              : 400
    return noStore({ error: error.code, message: error.message }, status)
  }
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : ""
  if (code === "EACCES" || code === "EPERM") {
    return noStore({ error: "not_writable", message: "The service may not write this file on disk." }, 403)
  }
  console.error("[api/e/file]", error)
  return noStore({ error: "edit_failed", message: error instanceof Error ? error.message : String(error) }, 500)
}

export async function GET(request: Request) {
  const gate = await requireIdentity(request, { permission: EDIT_PERMISSION })
  if (gate.response) return gate.response
  try {
    return noStore(view(await readEditable(requestedPath(request))))
  } catch (error) {
    return refusal(error)
  }
}

export async function PUT(request: Request) {
  const gate = await requireIdentity(request, { permission: EDIT_PERMISSION })
  if (gate.response) return gate.response
  let body: { content?: unknown; expectedRevision?: unknown }
  try {
    body = await request.json()
  } catch {
    return noStore({ error: "bad_json", message: "Send { content, expectedRevision } as JSON." }, 400)
  }
  try {
    const written = await writeEditable(requestedPath(request), body.content, body.expectedRevision)
    // The community audit log has no file action; the server log keeps who saved what.
    console.info(
      `[api/e/file] ${gate.identity.person.name} (${gate.identity.person.id}) saved ${written.filePath} → ${written.revision.sha256.slice(0, 12)}`,
    )
    // An episode's file is committed as every other door's is; a file elsewhere has its own repository.
    const landing = await landDoorFiles({ door: "PUT /api/e/file", files: [written.filePath], what: `${path.basename(written.filePath)} edited`, by: gate.identity.person.name })
    return noStore({ ...view(written), ...(landing ? { landing } : {}) })
  } catch (error) {
    return refusal(error)
  }
}
