"use server"

import { after } from "next/server"
import { announceReviewCreated } from "@/lib/review-events"
import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import {
  createReviewRow,
  createStubReview,
  deleteReview,
  findReviewByVideoId,
  generateAndStoreVersion,
  getLatestVersion,
  getReview,
  importMarkdownVersion,
  storeEditedVersion,
  updateReviewVideo,
} from "@/lib/reviews-store"
import { extractFirstLineTitle, extractMarkdownTitle } from "@/lib/manual-import"
import { typedRefusal } from "@/lib/typed-review"
import { parseVideoId, findVideoIdInText, shortUrl } from "@/lib/youtube"
import { requirePortalAuthorization } from "@/lib/portal-auth"
import { attachTranscript } from "@/lib/transcript"
import { setDiverReady } from "@/lib/diver"
import { ownerName } from "@/lib/workflow"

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
    if (existing && existing.latest_version > 0) {
      const latest = await getLatestVersion(existing.id)
      revalidatePath("/review/manage")
      redirect(
        `/review/manage?selected=${existing.id}&saved=${latest?.version ?? existing.latest_version}#editor`,
      )
    }

    // Step 1: URL + title stored first (or reuse a pending stub). Step 2: Gemini.
    const review = existing ?? (await createStubReview(shortUrl(videoId), videoId))
    let version
    try {
      version = await generateAndStoreVersion(review)
    } catch (genErr) {
      console.log("[v0] manager generation failed:", (genErr as Error).message)
      revalidatePath("/review/manage")
      redirect(`/review/manage?selected=${review.id}&error=generation-failed#editor`)
    }

    after(async () => {
      await announceReviewCreated({ ...review, title: version.title ?? review.title }, { by: "Guillaume", kind: "person" })
    })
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
  const existingReview = await findReviewByVideoId(videoId)
  const existingVersion = existingReview ? await getLatestVersion(existingReview.id) : null
  if (typedRefusal(existingVersion?.data)) {
    redirect(`/review/manage?selected=${existingReview!.id}&error=typed-review`)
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

  if (version.version === 1) {
    after(async () => { await announceReviewCreated(review, { by: "Guillaume", kind: "person" }) })
  }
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

  // Optional corrected YouTube URL. If provided it must parse to a video id;
  // an unparseable value is a user error, not a silent no-op. Only treat it as
  // a change when the canonical short form differs from what's stored.
  const submittedUrl = String(formData.get("videoUrl") ?? "").trim()
  let newVideoUrl: string | null = null
  let newVideoId: string | null = null
  if (submittedUrl) {
    const parsedVideoId = parseVideoId(submittedUrl)
    if (!parsedVideoId) {
      redirect(
        `/review/manage?selected=${id}&error=invalid-url${fullscreenQuery}#editor`,
      )
    }
    const normalized = shortUrl(parsedVideoId)
    if (normalized !== review.video_url || parsedVideoId !== review.video_id) {
      newVideoUrl = normalized
      newVideoId = parsedVideoId
    }
  }

  // Don't create an identical version. If neither the markdown nor the title
  // differ from the current latest version, skip the insert.
  const latest = await getLatestVersion(id)
  const typedBlock = typedRefusal(latest?.data)
  if (typedBlock) redirect(`/review/manage?selected=${id}&error=typed-review`)
  const contentUnchanged =
    !!latest &&
    latest.markdown.trim() === markdown.trim() &&
    (latest.title ?? "").trim() === title.trim()

  // Content identical and no URL change means there is nothing to save.
  if (contentUnchanged && !newVideoUrl) {
    redirect(
      `/review/manage?selected=${id}&unchanged=${latest!.version}${fullscreenQuery}#editor`,
    )
  }

  // A corrected source URL is metadata-only; do not spend a version on it.
  if (contentUnchanged && newVideoUrl && newVideoId) {
    await updateReviewVideo(id, newVideoUrl, newVideoId)
    revalidatePath("/review/manage")
    revalidatePath(`/review/${id}`)
    redirect(
      `/review/manage?selected=${id}&urlUpdated=1${fullscreenQuery}#editor`,
    )
  }

  const version = await storeEditedVersion({
    review,
    markdown,
    title,
    videoUrl: newVideoUrl ?? undefined,
    videoId: newVideoId ?? undefined,
  })

  revalidatePath("/review/manage")
  revalidatePath(`/review/${id}`)
  redirect(
    `/review/manage?selected=${id}&saved=${version.version}${fullscreenQuery}#editor`,
  )
}

export type InlineSaveResult = {
  tone: "success" | "info" | "error"
  message: string
  version?: number
}

// Same rules as saveReviewEdit, but returns a result instead of redirecting so
// the editor stays mounted (cursor, scroll, and unsaved UI state preserved).
export async function saveReviewEditInline(formData: FormData): Promise<InlineSaveResult> {
  await requirePortalAuthorization()

  const id = String(formData.get("id") ?? "")
  const markdown = String(formData.get("markdown") ?? "")
  if (!UUID_PATTERN.test(id) || !markdown.trim()) {
    return { tone: "error", message: "Nothing to save" }
  }

  const review = await getReview(id)
  if (!review) return { tone: "error", message: "Review not found" }

  const submittedTitle = String(formData.get("title") ?? "").trim()
  const title =
    submittedTitle ||
    extractMarkdownTitle(markdown) ||
    review.title ||
    "Untitled review"

  const submittedUrl = String(formData.get("videoUrl") ?? "").trim()
  let newVideoUrl: string | null = null
  let newVideoId: string | null = null
  if (submittedUrl) {
    const parsedVideoId = parseVideoId(submittedUrl)
    if (!parsedVideoId) {
      return { tone: "error", message: "That YouTube URL could not be parsed" }
    }
    const normalized = shortUrl(parsedVideoId)
    if (normalized !== review.video_url || parsedVideoId !== review.video_id) {
      newVideoUrl = normalized
      newVideoId = parsedVideoId
    }
  }

  const latest = await getLatestVersion(id)
  const typedBlock = typedRefusal(latest?.data)
  if (typedBlock) {
    return {
      tone: "error",
      message: `${typedBlock.error} ${typedBlock.edit_url ?? ""}`.trim(),
    }
  }
  const contentUnchanged =
    !!latest &&
    latest.markdown.trim() === markdown.trim() &&
    (latest.title ?? "").trim() === title.trim()

  if (contentUnchanged && !newVideoUrl) {
    return {
      tone: "info",
      message: `No changes — still on version ${latest!.version}`,
      version: latest!.version,
    }
  }

  if (contentUnchanged && newVideoUrl && newVideoId) {
    await updateReviewVideo(id, newVideoUrl, newVideoId)
    revalidatePath("/review/manage")
    revalidatePath(`/review/${id}`)
    return { tone: "success", message: "Source video URL updated", version: latest!.version }
  }

  const version = await storeEditedVersion({
    review,
    markdown,
    title,
    videoUrl: newVideoUrl ?? undefined,
    videoId: newVideoId ?? undefined,
  })

  revalidatePath("/review/manage")
  revalidatePath(`/review/${id}`)
  return {
    tone: "success",
    message: `Saved — now on version ${version.version}`,
    version: version.version,
  }
}

export type TranscriptActionResult =
  | { ok: true; transcript: string; source: string; updatedAt: string }
  | { ok: false; error: string }

export async function fetchReviewTranscript(
  id: string,
  overwrite = false,
): Promise<TranscriptActionResult> {
  await requirePortalAuthorization()
  if (!UUID_PATTERN.test(id)) return { ok: false, error: "Invalid review id" }

  const result = await attachTranscript(id, { overwrite })
  if (!result.ok) {
    // Someone (e.g. an agent) already attached one — just show it.
    if (result.record) return { ok: true, ...result.record }
    return { ok: false, error: result.error }
  }
  return { ok: true, ...result.record }
}

export async function updateManagedDiver(
  _previousState: unknown,
  formData: FormData,
) {
  await requirePortalAuthorization()
  const id = String(formData.get("id") ?? "")
  const ready = formData.getAll("ready").at(-1) === "true"
  try {
    const state = await setDiverReady(id, {
      ready,
      by: ownerName(),
      kind: "person",
      force: formData.get("retry") === "true",
    })
    revalidatePath("/review/manage")
    revalidatePath(`/review/${id}`)
    return {
      ok: true as const,
      state,
      message: ready
        ? `Saved · factory response: ${state.diver_webhook_status ?? "recorded"}`
        : `Removed · factory response: ${state.diver_webhook_status ?? "recorded"}`,
    }
  } catch (error) {
    return {
      ok: false as const,
      message: error instanceof Error ? error.message : "Could not save Deep Diver status.",
    }
  }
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
