"use server"
import { revalidatePath } from "next/cache"
import { requirePortalAuthorization } from "@/lib/portal-auth"
import { ensureWorkflowSchema, ownerName, saveReviewKindSelection, saveReviewStatusSelection, setReviewWorkflow } from "@/lib/workflow"
import { addReviewEditor, revokeReviewEditor } from "@/lib/review-editors"
import { setTranscriptSpeakers } from "@/lib/transcript-speakers"

function refresh(id: string) {
  revalidatePath("/review/manage")
  revalidatePath(`/review/${id}`)
  revalidatePath(`/review/${id}/editor`)
}
export async function saveKind(form: FormData) {
  await requirePortalAuthorization()
  await ensureWorkflowSchema()
  const id = String(form.get("id"))
  const result = await saveReviewKindSelection(id, form.get("kind"))
  if (result.ok) refresh(id)
  return result
}
export async function saveStatus(form: FormData) {
  await requirePortalAuthorization()
  const id = String(form.get("id"))
  const result = await saveReviewStatusSelection(id, form.get("status"))
  if (result.ok) refresh(id)
  return result
}
export async function sendWorkflow(form: FormData) {
  await requirePortalAuthorization()
  await ensureWorkflowSchema()
  const id = String(form.get("id"))
  await setReviewWorkflow(id, { start: form.get("start") === "true", version: form.get("version") ? Number(form.get("version")) : undefined, by: ownerName(), kind: "person" })
  refresh(id)
}
export async function addEditor(_previous: unknown, form: FormData) {
  await requirePortalAuthorization()
  await ensureWorkflowSchema()
  const id = String(form.get("id"))
  try {
    const result = await addReviewEditor(id, form.get("name"), form.getAll("abilities"), ownerName())
    refresh(id)
    return { ...result, error: "" }
  } catch (error) { return { key: "", name: "", error: error instanceof Error ? error.message : "Could not add editor." } }
}
export async function revokeEditor(form: FormData) {
  await requirePortalAuthorization()
  await ensureWorkflowSchema()
  const id = String(form.get("id"))
  await revokeReviewEditor(id, String(form.get("editorId")))
  refresh(id)
}
export async function saveSpeakerNames(form: FormData) {
  await requirePortalAuthorization()
  await ensureWorkflowSchema()
  const id = String(form.get("id"))
  const speakers = Object.fromEntries([...form.entries()].filter(([name]) => name.startsWith("speaker:")).map(([name, value]) => [name.slice(8), value]))
  await setTranscriptSpeakers(id, speakers, ownerName())
  refresh(id)
}
