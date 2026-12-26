/** The wheel, held by a test: its ceremonies, turns and diary entries, and how many times the turns were read. */
export function wheel() {
  const s = globalThis.__spoken
  return {
    ceremonies: { list: async ({ episode_path }) => ({ items: s.ceremonies.filter((c) => c.episode_path === episode_path) }) },
    beats: { list: async () => { s.beatsRead += 1; return { items: s.beats } } },
    diary: { list: async ({ ceremony_id }) => ({ items: s.diary.filter((d) => d.ceremony_id === ceremony_id) }) },
    nodes: { get: async () => null },
    edges: { list: async () => ({ items: [] }) },
  }
}
