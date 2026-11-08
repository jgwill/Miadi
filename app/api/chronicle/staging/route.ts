// GET /api/chronicle/staging   the explorations, newest first. Ref: jgwill/Miadi#966.
import { atTheDoor, noStore } from "@/app/explorer/lib/access"
import { stagingRoot } from "@/app/explorer/lib/staging"
import { listExplorations } from "@/lib/staging-read.mjs"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request) {
  const door = await atTheDoor(request)
  if (door.response) return door.response
  return noStore({ explorations: listExplorations(stagingRoot()) })
}
