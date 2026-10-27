"use server"

import { revalidatePath } from "next/cache"
import { requirePortalAuthorization } from "@/lib/portal-auth"
import { setDiverReady } from "@/lib/diver"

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
      by: process.env.PORTAL_USER!,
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
