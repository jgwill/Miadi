// An in-memory wheel: the calls the teachings' server code makes, and nothing else.
export const state = { nodes: new Map(), edges: [], ceremonies: new Map(), diary: [], removed: [] }
let n = 0
const stamp = () => new Date(1790000000000 + ++n * 1000).toISOString()

export function reset() {
  state.nodes.clear()
  state.edges.length = 0
  state.ceremonies.clear()
  state.diary.length = 0
  state.removed.length = 0
}

const client = {
  nodes: {
    get: async (id) => state.nodes.get(id) ?? null,
    list: async ({ type } = {}) => ({ items: [...state.nodes.values()].filter((x) => !type || x.type === type) }),
    create: async (node) => {
      const made = { ...node, created_at: stamp(), updated_at: stamp() }
      state.nodes.set(node.id, made)
      return made
    },
    remove: async (id) => void state.removed.push(id) || state.nodes.delete(id),
  },
  edges: {
    list: async () => ({ items: [...state.edges] }),
    create: async (edge) => {
      const made = { ...edge, id: `edge-${state.edges.length + 1}`, created_at: stamp() }
      state.edges.push(made)
      return made
    },
  },
  ceremonies: {
    get: async (id) => state.ceremonies.get(id) ?? null,
    list: async () => ({ items: [...state.ceremonies.values()] }),
    create: async (c) => {
      const made = { ...c, id: `ceremony-${state.ceremonies.size + 1}`, timestamp: stamp() }
      state.ceremonies.set(made.id, made)
      return made
    },
  },
  diary: {
    create: async (entry) => {
      const made = { ...entry, id: `entry-${state.diary.length + 1}` }
      state.diary.push(made)
      return made
    },
  },
}

export const wheel = () => client
export class MedicineWheelClientError extends Error {}
