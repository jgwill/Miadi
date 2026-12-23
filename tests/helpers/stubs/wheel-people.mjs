// Stub for "@/lib/wheel" in suites that resolve people by token: nodes.get
// answers from globalThis.__testWheelNodes, keyed by node id, and nodes.list
// answers the same nodes by type. edges.list answers globalThis.__testWheelEdges
// (none unless a suite sets them), every one of them whatever `from` or `to` is
// asked: the wheel's listing reads `limit` alone (measured 2026-12-02), and a
// stub that filtered hid a reader that trusted the filter. edges.create
// writes there as the wheel's door does: one edge for each from, to and
// kinship_type, its context replaced and its created_at kept. What a person
// holds toward another person's sessions is read from there (jgwill/Miadi#1165).
// nodes.create keeps a newcomer beside the others. Nothing else of the wheel
// client is offered, so a suite that needs more fails loudly.
export function wheel() {
  return {
    nodes: {
      async get(id) {
        return globalThis.__testWheelNodes?.[id] ?? null
      },
      async list({ type } = {}) {
        return { items: Object.values(globalThis.__testWheelNodes ?? {}).filter((node) => !type || node.type === type) }
      },
      async create(input) {
        const at = new Date().toISOString()
        return ((globalThis.__testWheelNodes ??= {})[input.id] = { ...input, created_at: at, updated_at: at })
      },
    },
    edges: {
      async list() {
        return { items: [...(globalThis.__testWheelEdges ?? [])] }
      },
      async create(input) {
        const edges = (globalThis.__testWheelEdges ??= [])
        const at = edges.findIndex((edge) => edge.from_id === input.from_id && edge.to_id === input.to_id && edge.kinship_type === input.kinship_type)
        const edge = { ...input, created_at: at >= 0 ? edges[at].created_at : new Date().toISOString() }
        if (at >= 0) edges[at] = edge
        else edges.push(edge)
        return edge
      },
    },
  }
}

// The gate's modules import the client's error beside the wheel.
export class MedicineWheelClientError extends Error {}
