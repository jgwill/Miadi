"use server"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { authenticateEditor, createEditorToken, EDITOR_COOKIE, EDITOR_MAX_AGE, requireChange } from "@/lib/review-editors"
import { ensureWorkflowSchema, getWorkflowReview, saveReviewKindSelection, saveReviewStatusSelection, setReviewWorkflow } from "@/lib/workflow"
import { setDiverReady } from "@/lib/diver"
import { getLatestVersion, storeEditedVersion, updateReviewVideo } from "@/lib/reviews-store"
import { extractMarkdownTitle } from "@/lib/manual-import"
import { parseVideoId, shortUrl } from "@/lib/youtube"
import type { InlineSaveResult } from "@/app/review/manage/actions"
function refresh(id: string) { revalidatePath(`/review/${id}`); revalidatePath(`/review/${id}/editor`); revalidatePath("/review/manage") }
export async function signInEditor(_previous: unknown, form: FormData) {
  await ensureWorkflowSchema()
  const id = String(form.get("id"))
  await getWorkflowReview(id)
  const editorId = await authenticateEditor(id, String(form.get("key") ?? "").trim())
  if (!editorId) return { error: "That key opens nothing here." }
  ;(await cookies()).set(EDITOR_COOKIE, createEditorToken(editorId), { httpOnly: true, secure: true, sameSite: "lax", path: `/review/${id}`, maxAge: EDITOR_MAX_AGE })
  redirect(`/review/${id}/editor`)
}
export async function saveEditorKind(form: FormData) {
  await ensureWorkflowSchema()
  const id = String(form.get("id"))
  await requireChange(id, "kind")
  const result = await saveReviewKindSelection(id, form.get("kind"))
  if (result.ok) refresh(id)
  return result
}
export async function saveEditorStatus(form: FormData) {
  const id = String(form.get("id"))
  await requireChange(id, "kind")
  const result = await saveReviewStatusSelection(id, form.get("status"))
  if (result.ok) refresh(id)
  return result
}
export async function sendEditorWorkflow(form: FormData) {
  await ensureWorkflowSchema()
  const id = String(form.get("id"))
  const actor = await requireChange(id, "workflow")
  await setReviewWorkflow(id, { start: form.get("start") === "true", version: form.get("version") ? Number(form.get("version")) : undefined, by: actor.name, kind: "person" })
  refresh(id)
}
export async function updateEditorDiver(_previous: unknown, form: FormData) {
  await ensureWorkflowSchema()
  const id = String(form.get("id"))
  const actor = await requireChange(id, "diver")
  try {
    const state = await setDiverReady(id, { ready: form.getAll("ready").at(-1) === "true", by: actor.name, kind: "person", force: form.get("retry") === "true" })
    refresh(id)
    return { ok: true as const, state, message: `Saved · factory response: ${state.diver_webhook_status}` }
  } catch (error) { return { ok: false as const, message: error instanceof Error ? error.message : "Could not save Deep Diver status." } }
}
export async function saveEditorReview(form: FormData): Promise<InlineSaveResult> {
  await ensureWorkflowSchema()
  const id = String(form.get("id"))
  await requireChange(id, "edit")
  const review = await getWorkflowReview(id)
  const markdown = String(form.get("markdown") ?? "")
  if (!markdown.trim()) return { tone: "error", message: "Nothing to save" }
  const title = String(form.get("title") ?? "").trim() || extractMarkdownTitle(markdown) || review.title || "Untitled review"
  const submitted = String(form.get("videoUrl") ?? "").trim()
  let videoUrl: string | undefined
  let videoId: string | undefined
  if (submitted) {
    const parsed = parseVideoId(submitted)
    if (!parsed) return { tone: "error", message: "That YouTube URL could not be parsed" }
    if (shortUrl(parsed) !== review.video_url || parsed !== review.video_id) { videoId = parsed; videoUrl = shortUrl(parsed) }
  }
  const latest = await getLatestVersion(id)
  const unchanged = latest && latest.markdown.trim() === markdown.trim() && (latest.title ?? "").trim() === title.trim()
  if (unchanged) {
    if (videoUrl && videoId) { await updateReviewVideo(id, videoUrl, videoId); refresh(id); return { tone: "success", message: "Source video URL updated", version: latest.version } }
    return { tone: "info", message: `No changes — still on version ${latest.version}`, version: latest.version }
  }
  const version = await storeEditedVersion({ review, markdown, title, videoUrl, videoId })
  refresh(id)
  return { tone: "success", message: `Saved — now on version ${version.version}`, version: version.version }
}
