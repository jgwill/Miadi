// Who may write through this surface.
//
// Server actions are POST endpoints like any other. Port 3335 is publicly
// tunnelled, and Next's own Origin check refuses a foreign origin but accepts a
// request with no Origin header at all — so an action that checks nothing is an
// open write. These helpers put the studio behind the same two tokens the REST
// routes use (`lib/api-tokens.ts`).
//
// The token reaches the browser as an HttpOnly cookie, set once by an operator:
//
//   curl -X POST http://127.0.0.1:3335/api/ncp/session \
//        -H "Authorization: Bearer $MIADI_API_TOKEN_WRITER" -c jar.txt
//
// so the writer token is never inlined into a page or readable from script.
import { cookies } from "next/headers"
import { isReaderToken, isWriterToken } from "@/lib/api-tokens"

export const NCP_SESSION_COOKIE = "miadi_ncp_token"

async function presentedToken(): Promise<string | null> {
  try {
    const store = await cookies()
    const value = store.get(NCP_SESSION_COOKIE)?.value?.trim()
    return value && value.length > 0 ? value : null
  } catch {
    return null
  }
}

/** True when this browser carries the write-tier token. */
export async function canWrite(): Promise<boolean> {
  return isWriterToken(await presentedToken())
}

/** True when this browser carries any token that satisfies a read. */
export async function canRead(): Promise<boolean> {
  return isReaderToken(await presentedToken())
}

/** What this browser carries, for the control that offers to change it. */
export async function credentialTier(): Promise<"writer" | "reader" | null> {
  const token = await presentedToken()
  if (isWriterToken(token)) return "writer"
  if (isReaderToken(token)) return "reader"
  return null
}

export const NOT_AUTHORIZED =
  "Not authorized to write here. An operator enables this browser with: " +
  "curl -X POST <origin>/api/ncp/session -H 'Authorization: Bearer $MIADI_API_TOKEN_WRITER'"
