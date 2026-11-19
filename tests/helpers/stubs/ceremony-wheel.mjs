/**
 * Stub for @/lib/wheel in the ceremony answer route test: an in-memory wheel
 * holding globalThis.__ceremonyTest's ceremonies, closings, beats and nodes.
 */
export function wheel() {
  const s = globalThis.__ceremonyTest
  return {
    ceremonies: {
      get: async (id) => s.ceremonies[id] ?? null,
      list: async ({ closes }) => ({ items: s.closings.filter((c) => c.closes === closes) }),
    },
    nodes: { get: async (id) => s.nodes[id] ?? null },
    edges: { list: async () => ({ items: [] }) },
    beats: {
      get: async (id) => s.beats[id] ?? null,
      list: async ({ ceremony }) => ({ items: Object.values(s.beats).filter((b) => b.ceremonies?.includes(ceremony)) }),
      create: async (input) => {
        const beat = { id: `b${Object.keys(s.beats).length + 1}`, timestamp: "2026-10-17T12:00:00Z", ...input }
        s.beats[beat.id] = beat
        s.created.push(beat)
        return beat
      },
    },
  }
}
