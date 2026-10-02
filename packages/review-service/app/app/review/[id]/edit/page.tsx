import { redirect } from "next/navigation"

export default async function ReviewEditRedirect({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  redirect(`/review/manage?selected=${encodeURIComponent(id)}`)
}
