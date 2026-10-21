/**
 * Stub for @/app/chronicle/lib/artefactRef in route tests. The real module
 * reaches lib/pde/tree-reader.ts, which imports a type as a value and cannot
 * load under node's type stripping; the tracing door only needs a provider
 * that knows no prompt, so a labelled prompt is written as given.
 */
export function tracingService() {
  return { prompt: async () => null }
}
