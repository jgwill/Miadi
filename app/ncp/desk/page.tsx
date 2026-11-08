import { headers } from "next/headers"
import { notFound, redirect } from "next/navigation"
import { signInHref } from "@/lib/community/return-path"
import { isWritingHost } from "@/lib/writing-host.mjs"
import { deskCaller } from "./lib/caller"
import { DeskError, resolveDeskEpisode } from "./lib/desk-store"
import { lastOpenedDesk } from "./lib/latest"

export const dynamic = "force-dynamic"

/** Where an author with no desk opened yet arrives: the desk's own episode. */
const FIRST_DESK = "560"

function episodeOfLanding(key: string) {
  const last = lastOpenedDesk(key)
  if (last) {
    try {
      return resolveDeskEpisode(last)
    } catch {
      // The episode that desk was in is gone from the shelf: fall through to the first desk.
    }
  }
  return resolveDeskEpisode(FIRST_DESK)
}

/**
 * The writing host's landing (Episode 567, S2): `/ncp/desk` is the desk this author last
 * opened, and Episode 560's when there is none. Signed out, it asks for sign-in and comes
 * back here (S3). On every other host, and with MIADI_WRITING_HOST unset, there is no such
 * page. Ref: jgwill/Miadi#780.
 */
export default async function DeskLanding() {
  const head = await headers()
  if (!isWritingHost(head.get("host"))) notFound()
  let key: string
  try {
    key = (await deskCaller(new Request("http://desk.local/", { headers: head }), null)).key
  } catch (error) {
    if (error instanceof DeskError) redirect(signInHref("/ncp/desk"))
    throw error
  }
  // The address names an episode by its number when the number is its own.
  const address = episodeOfLanding(key).address.slice("miadi-chronicle:".length)
  redirect(`/ncp/desk/${encodeURIComponent(address)}`)
}
