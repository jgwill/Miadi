/**
 * Stub for "@/lib/wheel" in tests/agents-of-a-person.test.mjs: a wheel held in
 * memory at globalThis.__kinshipWheel = { nodes: Map, edges: [], ceremonies: [],
 * beats: [], diary: [], statements: [] }.
 *
 * The rules are not restated here. A statement is validated, planned and read
 * back by the real @medicine-wheel/community-identity, as the wheel's own
 * routes do (app/api/agents, app/api/nodes/[id]/kinship, app/api/nodes/[id]/readers
 * in jgwill/medicine-wheel). A refusal is the client's error with the wheel's
 * status and body. A node patch merges metadata and removes a key on null, as
 * the wheel's PATCH /api/nodes/{id} does.
 */
import { MedicineWheelClientError } from "@medicine-wheel/client"
import { AgentKinshipInputSchema, DefineAgentSchema, agentKinship, planAgentKinship, planDefineAgent, readCircleReaders, readKinship } from "@medicine-wheel/community-identity"

export { MedicineWheelClientError }

const s = () => globalThis.__kinshipWheel
const refuse = (issues) => {
  throw new MedicineWheelClientError("wheel refused the kinship: 400", 400, "stub://wheel", JSON.stringify({ error: "Invalid kinship — nothing was written.", issues }))
}
const issuesOf = (error) => error.issues.map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
const sameEdge = (a, b) => a.from_id === b.from_id && a.to_id === b.to_id && (a.kinship_type ?? null) === (b.kinship_type ?? null)
const put = (edge) => {
  const at = s().edges.findIndex((e) => sameEdge(e, edge))
  if (at >= 0) s().edges[at] = edge
  else s().edges.push(edge)
}

export function wheel() {
  return {
    baseUrl: "stub://wheel",
    nodes: {
      get: async (id) => s().nodes.get(id) ?? null,
      list: async ({ type } = {}) => ({ items: [...s().nodes.values()].filter((n) => !type || n.type === type) }),
      create: async (input) => {
        const now = new Date().toISOString()
        const node = { created_at: now, updated_at: now, ...input }
        s().nodes.set(node.id, node)
        return node
      },
      patch: async (id, patch) => {
        const node = s().nodes.get(id)
        if (!node) throw new MedicineWheelClientError("no node", 404, "stub://wheel")
        const metadata = { ...(node.metadata ?? {}), ...(patch.metadata ?? {}) }
        for (const [key, value] of Object.entries(patch.metadata ?? {})) if (value === null) delete metadata[key]
        const merged = { ...node, ...patch, metadata, updated_at: new Date().toISOString() }
        s().nodes.set(id, merged)
        return merged
      },
      remove: async (id) => {
        s().nodes.delete(id)
      },
    },
    edges: {
      list: async () => ({ items: s().edges }),
      create: async (edge) => {
        const written = { created_at: new Date().toISOString(), ...edge }
        put(written)
        return written
      },
      remove: async (from_id, to_id, kinship_type) => {
        s().edges = s().edges.filter((e) => !sameEdge(e, { from_id, to_id, kinship_type }))
      },
    },
    kinship: {
      async defineAgent(input) {
        s().statements.push({ door: "defineAgent", input })
        const parsed = DefineAgentSchema.safeParse(input)
        if (!parsed.success) refuse(issuesOf(parsed.error))
        const plan = planDefineAgent({ input: parsed.data, nodes: s().nodes })
        if (!plan.ok) refuse(plan.refusals.map((r) => `${r.path}: ${r.message}`))
        s().nodes.set(plan.node.id, plan.node)
        plan.edges.forEach(put)
        return { node: plan.node, edges: plan.edges, kinship: agentKinship(plan.node.id, s().edges) }
      },
      async relate(agent_id, input) {
        s().statements.push({ door: "relate", agent_id, input })
        const parsed = AgentKinshipInputSchema.safeParse(input)
        if (!parsed.success) refuse(issuesOf(parsed.error))
        const agent = s().nodes.get(agent_id)
        if (!agent) throw new MedicineWheelClientError("no node", 404, "stub://wheel")
        const touching = s().edges.filter((e) => e.from_id === agent_id || e.to_id === agent_id)
        const plan = planAgentKinship({ agent, input: parsed.data, nodes: s().nodes, edges: touching })
        if (!plan.ok) refuse(plan.refusals.map((r) => `${r.path}: ${r.message}`))
        plan.edges.forEach(put)
        return { edges: plan.edges, kinship: agentKinship(agent_id, s().edges) }
      },
      async of(person_id) {
        const node = s().nodes.get(person_id)
        if (!node) return null
        const reading = readKinship(node, { edges: s().edges, nodes: [...s().nodes.values()] })
        if (!reading) throw new MedicineWheelClientError("not a person", 400, "stub://wheel", JSON.stringify({ error: `${person_id} is not a person on the wheel.` }))
        return reading
      },
      async readersOf(circle_id) {
        const node = s().nodes.get(circle_id)
        if (!node) return null
        const reading = readCircleReaders(node, { edges: s().edges, nodes: [...s().nodes.values()] })
        if (!reading) throw new MedicineWheelClientError("not a circle", 400, "stub://wheel")
        return reading
      },
    },
    ceremonies: {
      get: async (id) => s().ceremonies.find((c) => c.id === id) ?? null,
      list: async ({ circle_id, closes } = {}) => ({ items: s().ceremonies.filter((c) => (!circle_id || c.circle_id === circle_id) && (closes === undefined || c.closes === closes)), truncated: false }),
      create: async (input) => {
        const ceremony = { id: `ceremony-${s().ceremonies.length + 1}`, timestamp: new Date().toISOString(), ...input }
        s().ceremonies.push(ceremony)
        return ceremony
      },
    },
    beats: {
      list: async ({ ceremony } = {}) => ({ items: s().beats.filter((b) => !ceremony || b.ceremonies?.includes(ceremony)) }),
      create: async (input) => {
        const beat = { id: `beat-${s().beats.length + 1}`, timestamp: new Date().toISOString(), ...input }
        s().beats.push(beat)
        return beat
      },
    },
    diary: {
      list: async ({ ceremony_id } = {}) => {
        const items = s().diary.filter((d) => !ceremony_id || d.ceremony_id === ceremony_id)
        return { items, count: items.length }
      },
      create: async (input) => {
        const entry = { id: `diary-${s().diary.length + 1}`, timestamp: new Date().toISOString(), ...input }
        s().diary.push(entry)
        return entry
      },
    },
  }
}
