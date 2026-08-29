"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import {
  deleteReview,
  getReview,
  importMarkdownVersion,
  storeEditedVersion,
} from "@/lib/reviews-store"
import { extractMarkdownTitle } from "@/lib/manual-import"
import { parseVideoId, canonicalUrl } from "@/lib/youtube"
import { requirePortalAuthorization } from "@/lib/portal-auth"

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function createReview(formData: FormData) {
  await requirePortalAuthorization()

  const url = String(formData.get("url") ?? "")
  const markdown = String(formData.get("markdown") ?? "")
  const videoId = parseVideoId(url)

  if (!videoId || !markdown.trim()) {
    redirect("/review/manage?error=invalid-create")
  }

  const title = extractMarkdownTitle(markdown) ?? "Untitled review"
  const { review, version } = await importMarkdownVersion({
    videoUrl: canonicalUrl(videoId),
    videoId,
    markdown,
    title,
  })

  revalidatePath("/review/manage")
  revalidatePath(`/review/${review.id}`)
  redirect(`/review/manage?selected=${review.id}&saved=${version.version}#editor`)
}

export async function saveReviewEdit(formData: FormData) {
  await requirePortalAuthorization()

  const id = String(formData.get("id") ?? "")
  const markdown = String(formData.get("markdown") ?? "")
  if (!UUID_PATTERN.test(id) || !markdown.trim()) {
    redirect("/review/manage?error=invalid-edit")
  }

  const review = await getReview(id)
  if (!review) redirect("/review/manage?error=not-found")

  const submittedTitle = String(formData.get("title") ?? "").trim()
  const title =
    submittedTitle ||
    extractMarkdownTitle(markdown) ||
    review.title ||
    "Untitled review"
  const version = await storeEditedVersion({ review, markdown, title })

  revalidatePath("/review/manage")
  revalidatePath(`/review/${id}`)
  redirect(`/review/manage?selected=${id}&saved=${version.version}`)
}

export async function deleteManagedReview(formData: FormData) {
  await requirePortalAuthorization()

  const id = String(formData.get("id") ?? "")
  if (!UUID_PATTERN.test(id)) redirect("/review/manage?error=invalid-id")

  const deleted = await deleteReview(id)
  if (!deleted) redirect("/review/manage?error=not-found")

  revalidatePath("/review/manage")
  redirect(`/review/manage?deleted=${deleted.versionsDeleted}`)
}
