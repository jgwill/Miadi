"use server"

import { revalidatePath } from "next/cache"
import { requirePortalAuthorization } from "@/lib/portal-auth"
import { setDiverReady } from "@/lib/diver"

export async function updateDiverFromPortal(formData: FormData) {
  await requirePortalAuthorization()
  const id = String(formData.get("id") ?? "")
  const readyValues = formData.getAll("ready")
  const ready = readyValues.at(-1) === "true"
  await setDiverReady(id, {
    ready,
    by: "Guillaume",
    kind: "person",
    force: formData.get("retry") === "true",
  })
  revalidatePath(`/review/${id}`)
  revalidatePath("/review/manage")
}
