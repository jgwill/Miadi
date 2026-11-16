/**
 * @/lib/pde/fs-store for route tests that do not read decompositions: its chain
 * (lib/pde/tree-reader.ts) imports a type as a value, which type stripping refuses.
 * No decomposition is found.
 */
export async function getFsDecomposition() {
  return null
}
