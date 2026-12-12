// Stands in for @/lib/wheel in the draft-reader route tests (jgwill/Miadi#1023): people as nodes, and ceremonies.
export function wheel() {
  return {
    nodes: { get: async (id) => globalThis.__readersTest.people[id] ?? globalThis.__readersTest.circles?.[id] ?? null },
    edges: { list: async ({ from }) => {
      if (globalThis.__readersTest.wheelUnavailable) throw new Error("wheel unavailable")
      return { items: (globalThis.__readersTest.circleSeats ?? []).filter((edge) => edge.from_id === from) }
    } },
    ceremonies: { get: async (id) => globalThis.__readersTest.ceremonies[id] ?? null },
  }
}
