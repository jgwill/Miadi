/**
 * The `skills_*` permission family of the commons, and what a caller holds of it.
 *
 * Four names, one grain each. Reading and contributing are given like any other permission. The two
 * that publish and that hand permissions out are held by name: no role carries them, not even an
 * administrator's `*`, and no shared token does. Which people hold them is the host's to say; this
 * module only refuses an act when the caller does not hold what the act needs.
 *
 * A caller's own workshop needs none of these: being inside one's own scope is its authorisation.
 * Holding all four opens no one else's folder. No import, so a browser page may read the names.
 */

/** List and read published skills, their versions and their whole provenance. */
export const SKILLS_READ = "skills_read"
/** Propose a graduation from one's own workshop, or a revision of a published skill. */
export const SKILLS_CONTRIBUTE = "skills_contribute"
/** Publish an approved graduation, or a proposed revision, as a new version. */
export const SKILLS_PUBLISH = "skills_publish"
/** Give and take back the four permissions of this family. */
export const SKILLS_ADMIN = "skills_admin"

export const SKILL_PERMISSIONS = [SKILLS_READ, SKILLS_CONTRIBUTE, SKILLS_PUBLISH, SKILLS_ADMIN] as const
export type SkillPermission = (typeof SKILL_PERMISSIONS)[number]

/** The ones held by name only: a role's `*` does not reach them. */
export const SKILL_NAMED_PERMISSIONS: readonly SkillPermission[] = [SKILLS_PUBLISH, SKILLS_ADMIN]

export const isSkillPermission = (id: unknown): id is SkillPermission => (SKILL_PERMISSIONS as readonly unknown[]).includes(id)
export const isNamedSkillPermission = (id: unknown): boolean => (SKILL_NAMED_PERMISSIONS as readonly unknown[]).includes(id)

/** What a caller holds. */
export interface SkillHolds {
  read: boolean
  contribute: boolean
  publish: boolean
  admin: boolean
}

export const NO_SKILL_HOLDS: SkillHolds = { read: false, contribute: false, publish: false, admin: false }

const NAME_OF: Record<keyof SkillHolds, SkillPermission> = { read: SKILLS_READ, contribute: SKILLS_CONTRIBUTE, publish: SKILLS_PUBLISH, admin: SKILLS_ADMIN }

/** Whoever publishes or hands permissions out reads what they decide on. */
export const canRead = (holds: SkillHolds): boolean => holds.read || holds.publish || holds.admin

/** Why a caller may not do an act, or null. */
export function lacks(holds: SkillHolds, needed: keyof SkillHolds): string | null {
  const held = needed === "read" ? canRead(holds) : holds[needed]
  return held ? null : `this needs the permission ${NAME_OF[needed]}, which you do not hold`
}
