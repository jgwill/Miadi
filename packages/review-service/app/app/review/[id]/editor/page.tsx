import { notFound } from "next/navigation"
import { currentEditor, ownerActor, editorAbilities } from "@/lib/review-editors"
import { ensureWorkflowSchema, getReviewKinds, getWorkflowReview, WorkflowError } from "@/lib/workflow"
import { getLatestVersion } from "@/lib/reviews-store"
import { ReviewEditorLogin } from "@/components/review-editor-login"
import { ReviewManagerEditor } from "@/components/review-manager-editor"
import { ReviewKindControl, ReviewWorkflowControl } from "@/components/review-workflow-controls"
import { DiverReadyControl } from "@/components/diver-ready-control"
import { ReviewStatusControl } from "@/components/review-status-control"
import { saveEditorStatus, saveEditorKind, sendEditorWorkflow, saveEditorReview, updateEditorDiver } from "./actions"
export const dynamic = "force-dynamic"
export default async function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  await ensureWorkflowSchema()
  const { id } = await params
  let review
  try { review = await getWorkflowReview(id) } catch (error) { if (error instanceof WorkflowError) notFound(); throw error }
  const owner = await ownerActor()
  const editor = await currentEditor(id)
  if (!owner && !editor) return <main className="min-h-screen bg-background px-4 py-10 text-foreground"><ReviewEditorLogin id={id} /></main>
  const abilities = owner ? [...editorAbilities] : editor!.abilities
  const catalog = await getReviewKinds()
  const latest = await getLatestVersion(id)
  const controls = (abilities.includes("kind") || abilities.includes("workflow")) && <div className="flex flex-col gap-3">
    {abilities.includes("kind") && <ReviewKindControl review={review} kinds={catalog.kinds} action={saveEditorKind} />}
    {abilities.includes("kind") && <ReviewStatusControl key={id} id={id} saved={review.review_status ?? ""} action={saveEditorStatus} />}
    {abilities.includes("workflow") && <ReviewWorkflowControl review={review} action={sendEditorWorkflow} />}
  </div>
  return <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-5 bg-background px-4 py-8 text-foreground">
    <p className="text-sm text-muted-foreground">Editing as {owner ?? editor!.name}</p>
    {abilities.includes("edit") ? <ReviewManagerEditor id={id} title={latest?.title ?? review.title ?? "Untitled review"} version={latest?.version ?? 0} markdown={latest?.markdown ?? ""} videoUrl={review.video_url} diverState={review} controls={controls} editorOnly allowDiver={abilities.includes("diver")} saveAction={saveEditorReview} diverAction={updateEditorDiver} /> : <>
      <h1 className="text-2xl font-semibold">{review.title}</h1>{controls}
      {abilities.includes("diver") && <DiverReadyControl id={id} state={review} action={updateEditorDiver} />}
    </>}
  </main>
}
