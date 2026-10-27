import { redirect } from "next/navigation"
import { currentEditor, ownerActor } from "@/lib/review-editors"
import { ensureWorkflowSchema } from "@/lib/workflow"

export default async function ReviewEditRedirect({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  await ensureWorkflowSchema()
  if (!(await ownerActor()) && /^[0-9a-f-]{36}$/i.test(id) && await currentEditor(id)) redirect(`/review/${id}/editor`)
  redirect(`/review/manage?selected=${encodeURIComponent(id)}`)
}
