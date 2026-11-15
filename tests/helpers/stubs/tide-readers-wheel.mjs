// Stands in for @/lib/wheel in the draft-reader route tests (jgwill/Miadi#1023): people as nodes, and ceremonies.
export function wheel() {
  return {
    nodes: { get: async (id) => globalThis.__readersTest.people[id] ?? null },
    ceremonies: { get: async (id) => globalThis.__readersTest.ceremonies[id] ?? null },
  }
}
