// Stub for "@/lib/wheel" in the Research Participant seat suite (jgwill/Miadi#976): nodes live in
// globalThis.__testWheelNodes, keyed by id, and get, list, create and patch act on them. A person
// sits in no circle. Anything else of the wheel client is absent, so a suite that needs more fails loudly.
export { MedicineWheelClientError } from "@medicine-wheel/client"

const nodes = () => (globalThis.__testWheelNodes ??= {})

export function wheel() {
  return {
    nodes: {
      async get(id) {
        return nodes()[id] ?? null
      },
      async list({ type } = {}) {
        const items = Object.values(nodes()).filter((n) => !type || n.type === type)
        return { items, total: items.length }
      },
      async create(node) {
        const now = "2026-11-11T00:00:00.000Z"
        const stored = { created_at: now, updated_at: now, ...node }
        nodes()[node.id] = stored
        return stored
      },
      async patch(id, patch) {
        const node = nodes()[id]
        if (!node) return null
        const next = { ...node, ...patch, metadata: patch.metadata ?? node.metadata }
        nodes()[id] = next
        return next
      },
    },
    edges: {
      async list() {
        return { items: [], total: 0 }
      },
    },
  }
}
