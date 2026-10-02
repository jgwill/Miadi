/**
 * Who may read through the viewer, and the short-lived key a framed page uses.
 *
 * WHY THIS EXISTS. /v served every file under its roots to anyone, and its
 * roots include this private checkout and home scratchpads (jgwill/Miadi#712).
 * The viewer is now for admins and for people holding `miadi_edit_file` (who
 * may already open the same files in /e), except for the files a public
 * episode room already shows, which stay public (`isPublicChronicleFile`).
 *
 * WHY A KEY IN THE PATH. An HTML page under /v runs in a sandboxed frame with
 * an opaque origin (#657), so its stylesheet, modules and audio requests carry
 * no cookie, and a cookie gate alone would leave every such page unstyled and
 * silent, for admins too. The viewer frames the page at
 * `/v/asset/_k/<key>/<path>`; every relative reference inside it resolves under
 * the same prefix and carries the key. The key is an expiry and the framed
 * page's directory, signed with a value derived from the writer token, minted
 * only for someone who passed the gate. It opens that directory and below,
 * never another root: the framed page runs scripts and can read its own
 * address (jgwill/Miadi#712, review 2).
 */

import crypto from "node:crypto"
import path from "node:path"
import { requireApiAccess } from "@/lib/api-access"
import { isPublicChronicleFile } from "@/lib/chronicle-audience"
import { identityOf, may } from "@/lib/identity"
import { writerToken } from "@/lib/api-tokens"

export const VIEW_PERMISSION = "miadi_edit_file"
export const KEY_SEGMENT = "_k"
const KEY_TTL_SECONDS = 6 * 60 * 60

function keyMaterial(): Buffer | null {
  const writer = writerToken()
  if (!writer) return null
  return crypto.createHmac("sha256", writer).update("miadi:/v/asset key").digest()
}

function sign(expiry: string, scope: string, material: Buffer): string {
  return crypto.createHmac("sha256", material).update(`${expiry}\n${scope}`).digest("base64url")
}

/**
 * A key valid for six hours over `scopeDir` and everything below it, or null
 * when no writer token is configured.
 */
export function mintViewAssetKey(scopeDir: string, now = Date.now()): string | null {
  const material = keyMaterial()
  if (!material) return null
  const expiry = String(Math.floor(now / 1000) + KEY_TTL_SECONDS)
  return `${expiry}.${sign(expiry, path.resolve(scopeDir), material)}`
}

/** True when `key` is unexpired and was minted for a directory that holds `requestedPath`. */
export function verifyViewAssetKey(key: string, requestedPath: string, now = Date.now()): boolean {
  const material = keyMaterial()
  if (!material) return false
  const [expiry, signature] = key.split(".")
  if (!expiry || !signature || !/^\d+$/.test(expiry)) return false
  if (Number(expiry) * 1000 < now) return false
  const presented = Buffer.from(signature)
  for (let dir = path.dirname(path.resolve(requestedPath)); ; dir = path.dirname(dir)) {
    const expected = Buffer.from(sign(expiry, dir, material))
    if (expected.length === presented.length && crypto.timingSafeEqual(expected, presented)) return true
    if (dir === path.dirname(dir)) return false
  }
}

/**
 * Null when this request may read through the viewer: a file a public episode
 * room already shows, or anything the read tier admits (loopback, the tailnet,
 * the server tokens, a person whose role reads the API, an admin), or a person
 * holding `miadi_edit_file`.
 */
export async function viewerAccessDenied(request: Request, filePath?: string): Promise<Response | null> {
  if (filePath && isPublicChronicleFile(filePath)) return null
  const denied = await requireApiAccess(request)
  if (!denied) return null
  const identity = await identityOf(request).catch(() => null)
  if (identity && (await may(identity, VIEW_PERMISSION).catch(() => false))) return null
  return denied
}
