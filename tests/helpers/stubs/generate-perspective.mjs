/**
 * Stub for @/lib/plan-insight/generatePerspective in route tests. The real
 * module imports @/lib/tracer (unloadable under node ESM — see tracer.mjs stub)
 * and the Anthropic SDK; the containment/auth tests exercise only the 400/401
 * paths, which return before any perspective generation.
 */
export async function generatePerspective(_payload, _jobId) {
  throw new Error("stub generatePerspective() reached — containment tests must not generate")
}
