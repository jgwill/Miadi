"use server"

import { revalidatePath } from "next/cache"
import { requirePortalAuthorization } from "@/lib/portal-auth"
import { setDiverReady } from "@/lib/diver"
import { ownerName } from "@/lib/workflow"
import { getReview } from "@/lib/reviews-store"
import { announceReviewCreated } from "@/lib/review-events"

export async function resendCreatedEventFromPortal(formData: FormData) {
  await requirePortalAuthorization()
  const id = String(formData.get("id") ?? "")
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error("Invalid review id.")
  }
  const review = await getReview(id)
  if (!review) throw new Error("Review not found.")
  await announceReviewCreated(review, { by: "Guillaume", kind: "person" })
  revalidatePath(`/review/${id}`)
}

export async function updateDiverFromPortal(
  _previousState: unknown,
  formData: FormData,
) {
  await requirePortalAuthorization()
  const id = String(formData.get("id") ?? "")
  const readyValues = formData.getAll("ready")
  const ready = readyValues.at(-1) === "true"
  try {
    const state = await setDiverReady(id, {
      ready,
      by: ownerName(),
      kind: "person",
      force: formData.get("retry") === "true",
    })
    revalidatePath(`/review/${id}`)
    revalidatePath("/review/manage")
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
