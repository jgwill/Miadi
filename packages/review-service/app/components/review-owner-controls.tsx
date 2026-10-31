import type { ReviewRow } from "@/lib/db"
import { ensureWorkflowSchema, getReviewKinds } from "@/lib/workflow"
import { listReviewEditors } from "@/lib/review-editors"
import { saveKind, sendWorkflow } from "@/app/review/manage/workflow-actions"
import { ReviewKindControl, ReviewWorkflowControl } from "@/components/review-workflow-controls"
import { ReviewEditorAccess } from "@/components/review-editor-access"
export async function ReviewOwnerControls({ review, manage = false }: { review: ReviewRow; manage?: boolean }) {
  await ensureWorkflowSchema()
  const catalog = await getReviewKinds()
  return <div className="flex flex-col gap-3">
    <ReviewKindControl review={review} kinds={catalog.kinds} fallback={catalog.fallback} action={saveKind} />
    <ReviewWorkflowControl review={review} action={sendWorkflow} />
    {manage && <ReviewEditorAccess id={review.id} editors={await listReviewEditors(review.id)} />}
  </div>
}
