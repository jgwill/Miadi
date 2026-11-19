/**
 * Stub for @/lib/wheel in tests/person-page.test.mjs: nodes, edges and
 * ceremonies from globalThis.__personPageTest.
 */
export function wheel() {
  const s = globalThis.__personPageTest
  return {
    nodes: { get: async (id) => s.nodes.find((n) => n.id === id) ?? null },
    edges: { list: async () => ({ items: s.edges }) },
    ceremonies: { list: async ({ circle_id }) => ({ items: s.ceremonies.filter((c) => c.circle_id === circle_id) }) },
  }
}
