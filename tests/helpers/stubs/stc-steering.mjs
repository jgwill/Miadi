/**
 * Stub for @/lib/stc/steering in route tests. The real module's import chain
 * (steer-charts -> issue-charts -> workspace-resolver) carries a type imported without
 * `import type`, which fails at runtime under node's type stripping. The auth
 * tests never reach a dispatch: an inert steer() guards against any test
 * accidentally typing into a live pane.
 */
export function normalizeBot(bot) {
  const known = new Set(["stc", "stcgoal", "stcissue", "stcmastery", "stckin"])
  return known.has(bot) ? bot : null
}

export async function steer(_input) {
  throw new Error("stub steer() reached — auth tests must not dispatch")
}

export async function steeringStatus() {
  return { stub: true }
}
