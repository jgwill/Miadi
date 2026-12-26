/**
 * The navigation's rules: who may see a destination, what a viewer's menu holds, and which
 * destination a page belongs to. No imports, so the rules run under `node --test` and any host
 * can draw its own map with them. The site's map is `./site-map.ts`; the bar is
 * `components/nav/site-nav.tsx`. Ref: jgwill/Miadi#318.
 *
 * A menu hides what a person cannot reach. It never protects anything: every door checks again
 * (`components/community/access-door.tsx`, `lib/api-access.ts`).
 */

/** Who is looking at the site, as far as the navigation needs to know. */
export interface Viewer {
  /** Null when nobody is signed in. `shared`: signed in with a shared token, not as a person. */
  person: { name: string; roleLabel: string; shared: boolean } | null
  /** The role's permissions, the community's grants and their own (`effectivePermissions`). */
  permissions: readonly string[]
  /** What their token reaches across /api, or null. */
  tier: "write" | "read" | null
  /** On the trusted tailnet service, where reader and admin doors open without a sign-in. */
  trusted: boolean
  /**
   * Set while the site cannot say who this is, though the browser carries a token. `asking`: the server
   * ran out of time and the browser is asking /api/identity/me. `unreadable`: that failed too.
   */
  pending?: "asking" | "unreadable"
}

export const NOBODY: Viewer = { person: null, permissions: [], tier: null, trusted: false }

/**
 * What a destination asks of a viewer, in the words of the door in front of it:
 *
 *   signed-in     anyone signed in, a shared token included (`currentIdentity`, `requireIdentity`)
 *   person        a person of their own, not a shared token (`personAccess`)
 *   reader        reads the API: `requireApiAccess`, which the trusted tailnet also passes
 *   admin         `AccessDoor need="admin"`, which the trusted tailnet also passes
 *   {permission}  holds it, or holds everything
 *
 * A list means any one of them. No need at all means anyone, signed in or not.
 */
export type NavNeed = "signed-in" | "person" | "reader" | "admin" | { permission: string }

export interface NavDestination<Icon = unknown> {
  href: string
  label: string
  /** One line, shown in the desk menu and dropped from the phone sheet. */
  description: string
  Icon: Icon
  need?: NavNeed | readonly NavNeed[]
  /** A live state the bar draws on this row. */
  live?: "forge"
}

export interface NavSection<Icon = unknown> {
  label?: string
  items: readonly NavDestination<Icon>[]
}

export interface NavGroup<Icon = unknown> {
  id: string
  label: string
  Icon: Icon
  sections: readonly NavSection<Icon>[]
}

export type NavMap<Icon = unknown> = readonly NavGroup<Icon>[]

function holds(viewer: Viewer, permission: string): boolean {
  return viewer.permissions.includes("*") || viewer.permissions.includes(permission)
}

function meets(viewer: Viewer, need: NavNeed): boolean {
  if (need === "signed-in") return viewer.person !== null
  if (need === "person") return viewer.person !== null && !viewer.person.shared
  if (need === "reader") return viewer.trusted || viewer.tier !== null || viewer.permissions.includes("*")
  if (need === "admin") return viewer.trusted || viewer.tier === "write" || viewer.permissions.includes("*")
  return holds(viewer, need.permission)
}

/** Known to be nobody: not signed in, not on the trusted tailnet, and no token still being read. */
export function isVisitor(viewer: Viewer): boolean {
  return viewer.person === null && !viewer.trusted && viewer.pending === undefined
}

/**
 * The routes drawn without the site's bars: a destination opened to work in, not a page inside the
 * site. A voice room, a film's book and /v are one line on a phone; /tide and /pde/workbench are full-viewport
 * cockpits whose own titlebars carry the way out. A sign-in door shown there has neither, so it
 * draws its own way home (`SignInPrompt`).
 */
export function isBareRoute(pathname: string): boolean {
  return pathname === "/v" || pathname.startsWith("/v/") || pathname === "/tide" || pathname === "/pde/workbench" || /^\/voice\/[^/]+$/.test(pathname) || /^\/chronicle\/film\/[^/]+\/[^/]+\/book$/.test(pathname)
}

export function mayReach(viewer: Viewer, need: NavDestination["need"]): boolean {
  if (need === undefined) return true
  if (typeof need === "string" || !Array.isArray(need)) return meets(viewer, need as NavNeed)
  return (need as readonly NavNeed[]).some((one) => meets(viewer, one))
}

/** The map as this viewer sees it: what they cannot reach is gone, and so is a section or group left empty. */
export function visibleNav<Icon>(map: NavMap<Icon>, viewer: Viewer): NavGroup<Icon>[] {
  return map.flatMap((group) => {
    const sections = group.sections.flatMap((section) => {
      const items = section.items.filter((item) => mayReach(viewer, item.need))
      return items.length > 0 ? [{ ...section, items }] : []
    })
    return sections.length > 0 ? [{ ...group, sections }] : []
  })
}

export function destinationsOf<Icon>(group: NavGroup<Icon>): NavDestination<Icon>[] {
  return group.sections.flatMap((section) => [...section.items])
}

/** The destination when the group holds one: the bar draws it as a link, not a menu of one line. */
export function soleDestination<Icon>(group: NavGroup<Icon>): NavDestination<Icon> | null {
  const all = destinationsOf(group)
  return all.length === 1 ? all[0] : null
}

/** How many columns a group's desk menu takes for what this viewer sees in it. */
export function panelColumns<Icon>(group: NavGroup<Icon>): 1 | 2 | 3 {
  const count = destinationsOf(group).length
  return count <= 4 ? 1 : count <= 8 ? 2 : 3
}

function isUnder(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** The destination a page belongs to. The longest match wins: /c/admin is not /c. */
export function currentDestination<Icon>(
  groups: readonly NavGroup<Icon>[],
  pathname: string,
): { group: NavGroup<Icon>; item: NavDestination<Icon> } | null {
  let best: { group: NavGroup<Icon>; item: NavDestination<Icon> } | null = null
  for (const group of groups) {
    for (const item of destinationsOf(group)) {
      if (isUnder(pathname, item.href) && (!best || item.href.length > best.item.href.length)) best = { group, item }
    }
  }
  return best
}

/** What /api/identity/me answers, as the viewer it describes. */
export function viewerFromMe(
  me: { person: { name: string }; role_label: string; permissions: readonly string[]; api_tier?: "write" | "read" | null; system?: string },
  trusted: boolean,
): Viewer {
  return {
    person: { name: me.person.name, roleLabel: me.role_label, shared: Boolean(me.system) },
    permissions: me.permissions,
    tier: me.api_tier ?? null,
    trusted,
  }
}
