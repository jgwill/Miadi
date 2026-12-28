/**
 * The wheel, held by a test: its ceremonies, turns and diary entries, and how many times the turns were read. It refuses
 * a `media` of a wrong form as the wheel's own doors do (0.35.0), and keeps an entry's ceremony where the wheel keeps it.
 */
import { MediaMentionsSchema } from "@medicine-wheel/ontology-core"

export function wheel() {
  const s = globalThis.__spoken
  const keep = (list, input, kept) => {
    if (input.media !== undefined) MediaMentionsSchema.parse(input.media)
    const record = { id: `new${list.length + 1}`, timestamp: "2026-12-28T12:00:00Z", ...kept }
    list.push(record)
    return record
  }
  return {
    ceremonies: {
      get: async (id) => s.ceremonies.find((c) => c.id === id) ?? null,
      list: async ({ episode_path, closes }) => ({ items: s.ceremonies.filter((c) => (closes ? c.closes === closes : c.episode_path === episode_path)) }),
    },
    beats: {
      list: async () => { s.beatsRead += 1; return { items: s.beats } },
      create: async (input) => keep(s.beats, input, input),
    },
    diary: {
      list: async ({ ceremony_id }) => ({ items: ceremony_id ? s.diary.filter((d) => (d.metadata?.ceremony_id ?? d.ceremony_id) === ceremony_id) : s.diary }),
      create: async ({ ceremony_id, ...input }) => keep(s.diary, input, { ...input, metadata: { ...input.metadata, ceremony_id } }),
    },
    nodes: { get: async (id) => s.nodes?.[id] ?? null },
    edges: { list: async () => ({ items: s.edges ?? [] }) },
  }
}
