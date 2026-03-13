/**
 * Medicine Wheel Data Store — Upstash Redis Adapter
 *
 * Mirrors medicine-wheel-data-store key patterns using @upstash/redis.
 * Provides CRUD for: Nodes, Edges, Ceremonies, Narrative Beats, Cycles, Accountability.
 *
 * Key patterns:
 *   node:{id}                      (hash)  — RelationalNode
 *   nodes:type:{type}              (set)   — node IDs by NodeType
 *   nodes:direction:{direction}    (set)   — node IDs by DirectionName
 *   edge:{from}:{to}              (hash)  — RelationalEdge
 *   edges:from:{id}               (set)   — outbound neighbour IDs
 *   edges:to:{id}                 (set)   — inbound  neighbour IDs
 *   ceremony:{id}                 (hash)  — CeremonyLog
 *   ceremonies:timeline           (zset)  — ceremony IDs scored by timestamp
 *   ceremonies:direction:{dir}    (set)   — ceremony IDs by direction
 *   ceremonies:type:{type}        (set)   — ceremony IDs by type
 *   beat:{id}                     (hash)  — NarrativeBeat
 *   beats:direction:{dir}         (set)   — beat IDs by direction
 *   beats:all                     (set)   — all beat IDs
 *   cycle:{id}                    (hash)  — MedicineWheelCycle
 *   cycles:all                    (set)   — all cycle IDs
 *   accountability:{researchId}   (hash)  — AccountabilityData
 *
 * This adapter lives alongside the existing Miadi ceremonial system
 * (lib/ceremonial-spiral.ts) and does NOT replace its key patterns.
 */

import { Redis } from '@upstash/redis';
import type {
  DirectionName,
  NodeType,
  CeremonyType,
  CeremonyLog,
  RelationalNode,
  RelationalEdge,
  NarrativeBeat,
  MedicineWheelCycle,
} from '@/lib/medicine-wheel-ontology';

// ── Redis client (same pattern as lib/ceremonial-spiral.ts) ─────────────────

const redis = Redis.fromEnv();

// ── Local interfaces (not in ontology-core) ─────────────────────────────────

export interface AccountabilityData {
  wilson_score: number;
  ocap_compliant: boolean;
  elders_consulted: string[];
  community_approval: boolean;
  last_audit: string;
}

// ── Hash Parsers ────────────────────────────────────────────────────────────

function parseNodeHash(data: Record<string, unknown>): RelationalNode {
  return {
    id: String(data.id ?? ''),
    type: String(data.type ?? 'knowledge') as NodeType,
    name: String(data.name ?? ''),
    direction: (data.direction || undefined) as DirectionName | undefined,
    metadata: typeof data.metadata === 'string' ? JSON.parse(data.metadata) : (data.metadata as Record<string, unknown>) ?? {},
    created_at: String(data.created_at ?? ''),
    updated_at: String(data.updated_at ?? ''),
  };
}

function parseEdgeHash(data: Record<string, unknown>): RelationalEdge {
  return {
    id: String(data.id ?? `${data.from_id}:${data.to_id}`),
    from_id: String(data.from_id ?? ''),
    to_id: String(data.to_id ?? ''),
    relationship_type: String(data.relationship_type ?? ''),
    strength: parseFloat(String(data.strength ?? '0')),
    ceremony_honored: data.ceremony_honored === '1' || data.ceremony_honored === true,
    obligations: typeof data.obligations === 'string' ? JSON.parse(data.obligations) : (data.obligations as string[]) ?? [],
    created_at: String(data.created_at ?? ''),
  };
}

function parseCeremonyHash(data: Record<string, unknown>): CeremonyLog {
  const parse = (v: unknown) =>
    typeof v === 'string' ? JSON.parse(v) : (v as unknown[]) ?? [];
  return {
    id: String(data.id ?? ''),
    type: String(data.type ?? 'opening') as CeremonyType,
    direction: String(data.direction ?? 'east') as DirectionName,
    participants: parse(data.participants) as string[],
    medicines_used: parse(data.medicines_used) as string[],
    intentions: parse(data.intentions) as string[],
    timestamp: String(data.timestamp ?? ''),
    research_context: data.research_context ? String(data.research_context) : undefined,
    relations_honored: data.relations_honored ? (parse(data.relations_honored) as string[]) : undefined,
  };
}

function parseBeatHash(data: Record<string, unknown>): NarrativeBeat {
  const parse = (v: unknown) =>
    typeof v === 'string' ? JSON.parse(v) : (v as unknown[]) ?? [];
  return {
    id: String(data.id ?? ''),
    direction: String(data.direction ?? 'east') as DirectionName,
    title: String(data.title ?? ''),
    description: String(data.description ?? ''),
    prose: data.prose ? String(data.prose) : undefined,
    ceremonies: parse(data.ceremonies) as string[],
    learnings: parse(data.learnings) as string[],
    timestamp: String(data.timestamp ?? ''),
    act: parseInt(String(data.act ?? '1'), 10),
    relations_honored: parse(data.relations_honored) as string[],
  };
}

function parseCycleHash(data: Record<string, unknown>): MedicineWheelCycle {
  return {
    id: String(data.id ?? ''),
    research_question: String(data.research_question ?? ''),
    start_date: String(data.start_date ?? ''),
    current_direction: String(data.current_direction ?? 'east') as DirectionName,
    beats: typeof data.beats === 'string' ? JSON.parse(data.beats) : (data.beats as string[]) ?? [],
    ceremonies_conducted: parseInt(String(data.ceremonies_conducted ?? '0'), 10),
    relations_mapped: parseInt(String(data.relations_mapped ?? '0'), 10),
    wilson_alignment: parseFloat(String(data.wilson_alignment ?? '0')),
    ocap_compliant: data.ocap_compliant === '1' || data.ocap_compliant === true,
  };
}

// ════════════════════════════════════════════════════════════════════════════
// Node Operations
// ════════════════════════════════════════════════════════════════════════════

export async function createNode(node: RelationalNode): Promise<void> {
  await redis.hset(`node:${node.id}`, {
    id: node.id,
    type: node.type,
    name: node.name,
    direction: node.direction ?? '',
    metadata: JSON.stringify(node.metadata),
    created_at: node.created_at,
    updated_at: node.updated_at,
  });
  await redis.sadd(`nodes:type:${node.type}`, node.id);
  if (node.direction) {
    await redis.sadd(`nodes:direction:${node.direction}`, node.id);
  }
}

export async function getNode(id: string): Promise<RelationalNode | null> {
  const data = await redis.hgetall(`node:${id}`);
  if (!data || Object.keys(data).length === 0) return null;
  return parseNodeHash(data as Record<string, unknown>);
}

export async function getNodesByType(type: NodeType): Promise<RelationalNode[]> {
  const ids = await redis.smembers(`nodes:type:${type}`);
  const nodes: RelationalNode[] = [];
  for (const id of ids) {
    const node = await getNode(id);
    if (node) nodes.push(node);
  }
  return nodes;
}

export async function getNodesByDirection(direction: DirectionName): Promise<RelationalNode[]> {
  const ids = await redis.smembers(`nodes:direction:${direction}`);
  const nodes: RelationalNode[] = [];
  for (const id of ids) {
    const node = await getNode(id);
    if (node) nodes.push(node);
  }
  return nodes;
}

export async function getAllNodes(limit = 100): Promise<RelationalNode[]> {
  const allTypes: NodeType[] = ['human', 'land', 'spirit', 'ancestor', 'future', 'knowledge'];
  const nodes: RelationalNode[] = [];
  for (const type of allTypes) {
    const typeNodes = await getNodesByType(type);
    nodes.push(...typeNodes);
    if (nodes.length >= limit) break;
  }
  return nodes
    .slice(0, limit)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

// ════════════════════════════════════════════════════════════════════════════
// Edge Operations
// ════════════════════════════════════════════════════════════════════════════

export async function createEdge(edge: RelationalEdge): Promise<void> {
  await redis.hset(`edge:${edge.from_id}:${edge.to_id}`, {
    id: edge.id,
    from_id: edge.from_id,
    to_id: edge.to_id,
    relationship_type: edge.relationship_type,
    strength: edge.strength.toString(),
    ceremony_honored: edge.ceremony_honored ? '1' : '0',
    obligations: JSON.stringify(edge.obligations),
    created_at: edge.created_at,
  });
  await redis.sadd(`edges:from:${edge.from_id}`, edge.to_id);
  await redis.sadd(`edges:to:${edge.to_id}`, edge.from_id);
}

export async function getEdge(fromId: string, toId: string): Promise<RelationalEdge | null> {
  const data = await redis.hgetall(`edge:${fromId}:${toId}`);
  if (!data || Object.keys(data).length === 0) return null;
  return parseEdgeHash(data as Record<string, unknown>);
}

export async function getEdgesByNode(nodeId: string): Promise<RelationalEdge[]> {
  const outbound = await redis.smembers(`edges:from:${nodeId}`);
  const inbound = await redis.smembers(`edges:to:${nodeId}`);
  const edges: RelationalEdge[] = [];
  for (const toId of outbound) {
    const edge = await getEdge(nodeId, toId);
    if (edge) edges.push(edge);
  }
  for (const fromId of inbound) {
    const edge = await getEdge(fromId, nodeId);
    if (edge) edges.push(edge);
  }
  return edges;
}

export async function getRelatedNodes(
  nodeId: string,
  direction: 'from' | 'to' | 'both' = 'both'
): Promise<string[]> {
  const related = new Set<string>();
  if (direction === 'from' || direction === 'both') {
    (await redis.smembers(`edges:from:${nodeId}`)).forEach(id => related.add(id));
  }
  if (direction === 'to' || direction === 'both') {
    (await redis.smembers(`edges:to:${nodeId}`)).forEach(id => related.add(id));
  }
  return Array.from(related);
}

export async function getAllEdges(limit = 200): Promise<RelationalEdge[]> {
  const nodes = await getAllNodes(500);
  const seen = new Set<string>();
  const edges: RelationalEdge[] = [];
  for (const node of nodes) {
    const outbound = await redis.smembers(`edges:from:${node.id}`);
    for (const toId of outbound) {
      const key = `${node.id}:${toId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const edge = await getEdge(node.id, toId);
      if (edge) edges.push(edge);
      if (edges.length >= limit) return edges;
    }
  }
  return edges;
}

// ════════════════════════════════════════════════════════════════════════════
// Ceremony Operations
// ════════════════════════════════════════════════════════════════════════════

export async function createCeremony(ceremony: CeremonyLog): Promise<void> {
  await redis.hset(`ceremony:${ceremony.id}`, {
    id: ceremony.id,
    type: ceremony.type,
    direction: ceremony.direction,
    participants: JSON.stringify(ceremony.participants),
    medicines_used: JSON.stringify(ceremony.medicines_used),
    intentions: JSON.stringify(ceremony.intentions),
    timestamp: ceremony.timestamp,
    research_context: ceremony.research_context ?? '',
    relations_honored: JSON.stringify(ceremony.relations_honored ?? []),
  });
  await redis.sadd(`ceremonies:direction:${ceremony.direction}`, ceremony.id);
  await redis.sadd(`ceremonies:type:${ceremony.type}`, ceremony.id);
  await redis.zadd('ceremonies:timeline', {
    score: Date.parse(ceremony.timestamp),
    member: ceremony.id,
  });
}

export async function getCeremony(id: string): Promise<CeremonyLog | null> {
  const data = await redis.hgetall(`ceremony:${id}`);
  if (!data || Object.keys(data).length === 0) return null;
  return parseCeremonyHash(data as Record<string, unknown>);
}

export async function getCeremoniesTimeline(limit = 20): Promise<CeremonyLog[]> {
  const ids = (await redis.zrange('ceremonies:timeline', 0, limit - 1, { rev: true })) as string[];
  const ceremonies: CeremonyLog[] = [];
  for (const id of ids) {
    const c = await getCeremony(id);
    if (c) ceremonies.push(c);
  }
  return ceremonies;
}

export async function getCeremoniesByDirection(direction: DirectionName): Promise<CeremonyLog[]> {
  const ids = await redis.smembers(`ceremonies:direction:${direction}`);
  const ceremonies: CeremonyLog[] = [];
  for (const id of ids) {
    const c = await getCeremony(id);
    if (c) ceremonies.push(c);
  }
  return ceremonies.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}

export async function getCeremoniesByType(type: CeremonyType): Promise<CeremonyLog[]> {
  const ids = await redis.smembers(`ceremonies:type:${type}`);
  const ceremonies: CeremonyLog[] = [];
  for (const id of ids) {
    const c = await getCeremony(id);
    if (c) ceremonies.push(c);
  }
  return ceremonies.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}

export async function getAllCeremonies(limit = 100): Promise<CeremonyLog[]> {
  return getCeremoniesTimeline(limit);
}

// ════════════════════════════════════════════════════════════════════════════
// Narrative Beat Operations
// ════════════════════════════════════════════════════════════════════════════

export async function createBeat(beat: NarrativeBeat): Promise<void> {
  await redis.hset(`beat:${beat.id}`, {
    id: beat.id,
    direction: beat.direction,
    title: beat.title,
    description: beat.description,
    prose: beat.prose ?? '',
    ceremonies: JSON.stringify(beat.ceremonies),
    learnings: JSON.stringify(beat.learnings),
    timestamp: beat.timestamp,
    act: beat.act.toString(),
    relations_honored: JSON.stringify(beat.relations_honored),
  });
  await redis.sadd(`beats:direction:${beat.direction}`, beat.id);
  await redis.sadd('beats:all', beat.id);
}

export async function getBeat(id: string): Promise<NarrativeBeat | null> {
  const data = await redis.hgetall(`beat:${id}`);
  if (!data || Object.keys(data).length === 0) return null;
  return parseBeatHash(data as Record<string, unknown>);
}

export async function getBeatsByDirection(direction: DirectionName): Promise<NarrativeBeat[]> {
  const ids = await redis.smembers(`beats:direction:${direction}`);
  const beats: NarrativeBeat[] = [];
  for (const id of ids) {
    const b = await getBeat(id);
    if (b) beats.push(b);
  }
  return beats.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}

export async function getAllBeats(limit = 100): Promise<NarrativeBeat[]> {
  const ids = await redis.smembers('beats:all');
  const beats: NarrativeBeat[] = [];
  for (const id of ids.slice(0, limit)) {
    const b = await getBeat(id);
    if (b) beats.push(b);
  }
  return beats.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
}

// ════════════════════════════════════════════════════════════════════════════
// Cycle Operations
// ════════════════════════════════════════════════════════════════════════════

export async function createCycle(cycle: MedicineWheelCycle): Promise<void> {
  await redis.hset(`cycle:${cycle.id}`, {
    id: cycle.id,
    research_question: cycle.research_question,
    start_date: cycle.start_date,
    current_direction: cycle.current_direction,
    beats: JSON.stringify(cycle.beats),
    ceremonies_conducted: cycle.ceremonies_conducted.toString(),
    relations_mapped: cycle.relations_mapped.toString(),
    wilson_alignment: cycle.wilson_alignment.toString(),
    ocap_compliant: cycle.ocap_compliant ? '1' : '0',
  });
  await redis.sadd('cycles:all', cycle.id);
}

export async function getCycle(id: string): Promise<MedicineWheelCycle | null> {
  const data = await redis.hgetall(`cycle:${id}`);
  if (!data || Object.keys(data).length === 0) return null;
  return parseCycleHash(data as Record<string, unknown>);
}

export async function getAllCycles(limit = 50): Promise<MedicineWheelCycle[]> {
  const ids = await redis.smembers('cycles:all');
  const cycles: MedicineWheelCycle[] = [];
  for (const id of ids.slice(0, limit)) {
    const c = await getCycle(id);
    if (c) cycles.push(c);
  }
  return cycles.sort((a, b) => Date.parse(b.start_date) - Date.parse(a.start_date));
}

// ════════════════════════════════════════════════════════════════════════════
// Accountability Tracking
// ════════════════════════════════════════════════════════════════════════════

export async function trackAccountability(
  researchId: string,
  data: AccountabilityData
): Promise<void> {
  await redis.hset(`accountability:${researchId}`, {
    wilson_score: data.wilson_score.toString(),
    ocap_compliant: data.ocap_compliant ? '1' : '0',
    elders_consulted: JSON.stringify(data.elders_consulted),
    community_approval: data.community_approval ? '1' : '0',
    last_audit: data.last_audit,
  });
}

export async function getAccountability(
  researchId: string
): Promise<AccountabilityData | null> {
  const data = await redis.hgetall(`accountability:${researchId}`);
  if (!data || Object.keys(data).length === 0) return null;
  const d = data as Record<string, unknown>;
  return {
    wilson_score: parseFloat(String(d.wilson_score ?? '0')),
    ocap_compliant: d.ocap_compliant === '1' || d.ocap_compliant === true,
    elders_consulted:
      typeof d.elders_consulted === 'string'
        ? JSON.parse(d.elders_consulted)
        : (d.elders_consulted as string[]) ?? [],
    community_approval: d.community_approval === '1' || d.community_approval === true,
    last_audit: String(d.last_audit ?? ''),
  };
}

// ════════════════════════════════════════════════════════════════════════════
// Relational Web Traversal
// ════════════════════════════════════════════════════════════════════════════

export async function getRelationalWeb(
  centerNodeId: string,
  depth = 2
): Promise<{ nodes: RelationalNode[]; edges: RelationalEdge[] }> {
  const visited = new Set<string>();
  const nodes: RelationalNode[] = [];
  const edges: RelationalEdge[] = [];

  const traverse = async (nodeId: string, currentDepth: number) => {
    if (currentDepth > depth || visited.has(nodeId)) return;
    visited.add(nodeId);
    const node = await getNode(nodeId);
    if (node) nodes.push(node);

    if (currentDepth < depth) {
      const related = await getRelatedNodes(nodeId);
      for (const relatedId of related) {
        const edge =
          (await getEdge(nodeId, relatedId)) ??
          (await getEdge(relatedId, nodeId));
        if (edge) edges.push(edge);
        await traverse(relatedId, currentDepth + 1);
      }
    }
  };

  await traverse(centerNodeId, 0);
  return { nodes, edges };
}

// ════════════════════════════════════════════════════════════════════════════
// Demo Seed Data
// ════════════════════════════════════════════════════════════════════════════

export async function seedDemoData(): Promise<{
  nodes: number;
  edges: number;
  ceremonies: number;
  beats: number;
  cycles: number;
}> {
  const now = new Date().toISOString();

  // ── Nodes ──
  const nodes: RelationalNode[] = [
    {
      id: 'elder-north',
      type: 'human',
      name: 'Elder of the North',
      direction: 'north',
      metadata: { role: 'wisdom keeper' },
      created_at: now,
      updated_at: now,
    },
    {
      id: 'youth-east',
      type: 'human',
      name: 'Youth of the East',
      direction: 'east',
      metadata: { role: 'new beginning' },
      created_at: now,
      updated_at: now,
    },
    {
      id: 'land-south',
      type: 'land',
      name: 'Southern Prairie',
      direction: 'south',
      metadata: { ecosystem: 'grassland' },
      created_at: now,
      updated_at: now,
    },
    {
      id: 'spirit-west',
      type: 'spirit',
      name: 'Western Water Spirit',
      direction: 'west',
      metadata: { element: 'water' },
      created_at: now,
      updated_at: now,
    },
  ];

  // ── Edges ──
  const edges: RelationalEdge[] = [
    {
      id: 'elder-north:youth-east',
      from_id: 'elder-north',
      to_id: 'youth-east',
      relationship_type: 'mentorship',
      strength: 0.9,
      ceremony_honored: true,
      obligations: ['teach', 'protect'],
      created_at: now,
    },
    {
      id: 'youth-east:land-south',
      from_id: 'youth-east',
      to_id: 'land-south',
      relationship_type: 'stewardship',
      strength: 0.7,
      ceremony_honored: false,
      obligations: ['tend', 'respect'],
      created_at: now,
    },
  ];

  // ── Ceremonies ──
  const ceremonies: CeremonyLog[] = [
    {
      id: 'ceremony-opening-east',
      type: 'opening',
      direction: 'east',
      participants: ['elder-north', 'youth-east'],
      medicines_used: ['sweetgrass', 'tobacco'],
      intentions: ['Begin the cycle', 'Honour new relationships'],
      timestamp: now,
      research_context: 'demo-seed',
    },
    {
      id: 'ceremony-circle-south',
      type: 'talking_circle',
      direction: 'south',
      participants: ['elder-north', 'youth-east', 'land-south'],
      medicines_used: ['sage'],
      intentions: ['Share learnings', 'Deepen trust'],
      timestamp: now,
      research_context: 'demo-seed',
    },
  ];

  // ── Beats ──
  const beats: NarrativeBeat[] = [
    {
      id: 'beat-east-dawn',
      direction: 'east',
      title: 'Dawn of New Inquiry',
      description: 'The research question crystallises at sunrise.',
      ceremonies: ['ceremony-opening-east'],
      learnings: ['Naming is ceremony'],
      timestamp: now,
      act: 1,
      relations_honored: ['elder-north:youth-east'],
    },
  ];

  // ── Cycles ──
  const cycles: MedicineWheelCycle[] = [
    {
      id: 'cycle-demo-1',
      research_question: 'How does relational accountability manifest in code?',
      start_date: now,
      current_direction: 'east',
      beats: ['beat-east-dawn'],
      ceremonies_conducted: 2,
      relations_mapped: 2,
      wilson_alignment: 0.85,
      ocap_compliant: true,
    },
  ];

  for (const n of nodes) await createNode(n);
  for (const e of edges) await createEdge(e);
  for (const c of ceremonies) await createCeremony(c);
  for (const b of beats) await createBeat(b);
  for (const cy of cycles) await createCycle(cy);

  return {
    nodes: nodes.length,
    edges: edges.length,
    ceremonies: ceremonies.length,
    beats: beats.length,
    cycles: cycles.length,
  };
}
