import type { ReviewRow } from "@/lib/db"
import { ensureWorkflowSchema, getReviewKinds } from "@/lib/workflow"
import { listReviewEditors } from "@/lib/review-editors"
import { ReviewStatusControl } from "@/components/review-status-control"
import { saveKind, saveStatus, sendWorkflow } from "@/app/review/manage/workflow-actions"
import { ReviewKindControl, ReviewWorkflowControl } from "@/components/review-workflow-controls"
import { ReviewEditorAccess } from "@/components/review-editor-access"
export async function ReviewOwnerControls({ review, manage = false }: { review: ReviewRow; manage?: boolean }) {
  await ensureWorkflowSchema()
  const catalog = await getReviewKinds()
  return <div className="flex flex-col gap-3">
    <ReviewKindControl review={review} kinds={catalog.kinds} action={saveKind} />
    <ReviewStatusControl key={review.id} id={review.id} saved={review.review_status ?? ""} action={saveStatus} />
    <ReviewWorkflowControl review={review} action={sendWorkflow} />
    {manage && <ReviewEditorAccess id={review.id} editors={await listReviewEditors(review.id)} />}
  </div>
}
