import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto"
import { cookies, headers } from "next/headers"
import { forbidden } from "next/navigation"
import { sql } from "@/lib/db"
import { isValidPortalAuthorization, isValidPortalSession, PORTAL_SESSION_COOKIE } from "@/lib/portal-auth"
import { getWorkflowReview, validateActor, WorkflowError } from "@/lib/workflow"
export const editorAbilities = ["edit", "kind", "workflow", "diver"] as const
export type EditorAbility = typeof editorAbilities[number]
export type EditorRow = { id: string; review_id: string; name: string; abilities: EditorAbility[]; added_by: string; added_at: string; revoked_at: string | null }
export const EDITOR_COOKIE = "miadi_review_editor"
export const EDITOR_MAX_AGE = 60 * 60 * 24 * 30
function secret() {
  if (!process.env.PORTAL_USER || !process.env.PORTAL_PASSWORD) throw new Error("Portal credentials not configured")
  return `${process.env.PORTAL_USER}:${process.env.PORTAL_PASSWORD}:review-editor-v1`
}
function sign(value: string) { return createHmac("sha256", secret()).update(value).digest("base64url") }
export function createEditorToken(id: string) {
  const value = `${id}.${Date.now() + EDITOR_MAX_AGE * 1000}`
  return `${value}.${sign(value)}`
}
export function editorIdFromToken(token: string | undefined) {
  if (!token) return null
  const parts = token.split(".")
  if (parts.length !== 3 || !/^[0-9a-f-]{36}$/i.test(parts[0]) || !/^\d+$/.test(parts[1]) || Number(parts[1]) <= Date.now()) return null
  try {
    const expected = Buffer.from(sign(`${parts[0]}.${parts[1]}`))
    const received = Buffer.from(parts[2])
    return expected.length === received.length && timingSafeEqual(expected, received) ? parts[0] : null
  } catch { return null }
}
export async function ownerActor() {
  if (isValidPortalSession((await cookies()).get(PORTAL_SESSION_COOKIE)?.value) || isValidPortalAuthorization((await headers()).get("authorization"))) return process.env.PORTAL_USER!
  return null
}
export async function currentEditor(reviewId: string) {
  const id = editorIdFromToken((await cookies()).get(EDITOR_COOKIE)?.value)
  if (!id) return null
  const rows = await sql`SELECT id, review_id, name, abilities, added_by, added_at, revoked_at FROM review_editors WHERE id = ${id} AND review_id = ${reviewId} AND revoked_at IS NULL` as EditorRow[]
  return rows[0] ?? null
}
export async function canChange(reviewId: string, ability: EditorAbility) {
  const owner = await ownerActor()
  if (owner) return { name: owner, owner: true }
  const editor = await currentEditor(reviewId)
  return editor?.abilities.includes(ability) ? { name: editor.name, owner: false } : null
}
export async function requireChange(reviewId: string, ability: EditorAbility) {
  const actor = await canChange(reviewId, ability)
  if (!actor) forbidden()
  return actor
}
export async function listReviewEditors(id: string) {
  return await sql`SELECT id, review_id, name, abilities, added_by, added_at, revoked_at FROM review_editors WHERE review_id = ${id} ORDER BY added_at` as EditorRow[]
}
export async function addReviewEditor(reviewId: string, nameInput: unknown, abilities: unknown, actor: string) {
  const name = validateActor(nameInput)
  if (!Array.isArray(abilities) || !abilities.length || !abilities.every((ability) => editorAbilities.includes(ability))) throw new WorkflowError("Choose valid abilities.")
  await getWorkflowReview(reviewId)
  const key = randomBytes(32).toString("base64url")
  const hash = createHash("sha256").update(key).digest("hex")
  await sql`INSERT INTO review_editors (review_id, name, key_hash, abilities, added_by) VALUES (${reviewId}, ${name}, ${hash}, ${[...new Set(abilities)]}, ${actor})`
  return { key, name }
}
export async function revokeReviewEditor(reviewId: string, editorId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(editorId)) throw new WorkflowError("Invalid editor id.")
  await sql`UPDATE review_editors SET revoked_at = now() WHERE id = ${editorId} AND review_id = ${reviewId} AND revoked_at IS NULL`
}
export async function authenticateEditor(reviewId: string, key: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(key)) return null
  const hash = createHash("sha256").update(key).digest("hex")
  const rows = await sql`SELECT id FROM review_editors WHERE review_id = ${reviewId} AND key_hash = ${hash} AND revoked_at IS NULL` as { id: string }[]
  return rows[0]?.id ?? null
}
