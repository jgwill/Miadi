// Stands in for @/lib/wheel in the shelf share route tests: the nodes and membership edges of
// globalThis.__sharesTest (jgwill/Miadi#1005).
export function wheel() {
  const s = globalThis.__sharesTest
  return {
    nodes: { get: async (id) => s.nodes[id] ?? null, list: async () => ({ items: Object.values(s.nodes) }) },
    edges: { list: async ({ from } = {}) => ({ items: from ? s.edges.filter((edge) => edge.from_id === from) : s.edges }) },
  }
}
