/**
 * @/lib/pde/tree-reader for tests that load the real lib/pde/fs-store.ts: the
 * real module imports a type as a value (`PDEMeta` from @/types/pde), which type
 * stripping refuses. A decomposition's folder is read as holding no artifact.
 */
export async function harvestArtifacts() {
  return []
}
