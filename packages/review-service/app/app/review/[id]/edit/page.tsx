import { redirect } from "next/navigation"
import { ensureWorkflowSchema } from "@/lib/workflow"
import { currentEditor, ownerActor } from "@/lib/review-editors"

export default async function ReviewEditRedirect({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await ensureWorkflowSchema()
  const { id } = await params
  if (!(await ownerActor()) && /^[0-9a-f-]{36}$/i.test(id) && await currentEditor(id)) redirect(`/review/${id}/editor`)
  redirect(`/review/manage?selected=${encodeURIComponent(id)}`)
}
