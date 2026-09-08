"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import {
  createReviewRow,
  deleteReview,
  findReviewByVideoId,
  generateAndStoreVersion,
  getLatestVersion,
  getReview,
  importMarkdownVersion,
  storeEditedVersion,
} from "@/lib/reviews-store"
import { extractFirstLineTitle, extractMarkdownTitle } from "@/lib/manual-import"
import { parseVideoId, findVideoIdInText, shortUrl } from "@/lib/youtube"
import { requirePortalAuthorization } from "@/lib/portal-auth"

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export async function createReview(formData: FormData) {
  await requirePortalAuthorization()

  const url = String(formData.get("url") ?? "").trim()
  const markdown = String(formData.get("markdown") ?? "")

  // Path A — no manual content: generate the review with the same Gemini
  // workflow used by POST /api/reviews (dedupe, create row, generate, roll
  // back the empty row on failure so no orphan is left behind).
  if (!markdown.trim()) {
    const videoId = url ? parseVideoId(url) : null
    if (!videoId) {
      redirect("/review/manage?error=missing-video")
    }

    // Same video already reviewed -> reuse it instead of regenerating.
    const existing = await findReviewByVideoId(videoId)
    if (existing) {
      const latest = await getLatestVersion(existing.id)
      revalidatePath("/review/manage")
      redirect(
        `/review/manage?selected=${existing.id}&saved=${latest?.version ?? existing.latest_version}#editor`,
      )
    }

    const review = await createReviewRow(shortUrl(videoId))
    let version
    try {
      version = await generateAndStoreVersion(review)
    } catch (genErr) {
      await deleteReview(review.id).catch(() => {})
      console.log("[v0] manager generation failed:", (genErr as Error).message)
      redirect("/review/manage?error=generation-failed")
    }

    revalidatePath("/review/manage")
    revalidatePath(`/review/${review.id}`)
    redirect(
      `/review/manage?selected=${review.id}&saved=${version.version}#editor`,
    )
  }

  // Path B — manual markdown provided: import it as a new/updated version.
  // Resolve the video id: prefer the URL field, otherwise scan only the first
  // few lines of the markdown so a video linked later in the body is ignored.
  const videoId = (url ? parseVideoId(url) : null) ?? findVideoIdInText(markdown, 5)

  if (!videoId) {
    redirect("/review/manage?error=missing-video")
  }

  // First line is the title by convention; fall back to any H1, then a default.
  const title =
    extractFirstLineTitle(markdown) ??
    extractMarkdownTitle(markdown) ??
    "Untitled review"

  const { review, version } = await importMarkdownVersion({
    videoUrl: shortUrl(videoId),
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
  const fullscreen = formData.get("fullscreen") === "1"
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

  const fullscreenQuery = fullscreen ? "&fullscreen=1" : ""

  // Don't create an identical version. If neither the markdown nor the title
  // differ from the current latest version, skip the insert and report that
  // nothing changed.
  const latest = await getLatestVersion(id)
  if (
    latest &&
    latest.markdown.trim() === markdown.trim() &&
    (latest.title ?? "").trim() === title.trim()
  ) {
    redirect(
      `/review/manage?selected=${id}&unchanged=${latest.version}${fullscreenQuery}#editor`,
    )
  }

  const version = await storeEditedVersion({ review, markdown, title })

  revalidatePath("/review/manage")
  revalidatePath(`/review/${id}`)
  redirect(
    `/review/manage?selected=${id}&saved=${version.version}${fullscreenQuery}#editor`,
  )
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
