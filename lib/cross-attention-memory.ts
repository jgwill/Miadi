/**
 * Cross-Attention Narrative Memory Service
 *
 * Implements GRCA-inspired narrative memory for story-consistent generation.
 * Each scene is compressed into a global embedding (semantic summary),
 * stored in a memory bank, and queried via cross-attention when generating
 * new narrative beats. A linear weight schedule (λ) controls how strongly
 * prior context influences each new generation step.
 *
 * Three-universe integration: Engineer (structural), Ceremony (relational),
 * Story Engine (narrative) perspectives on every attention result.
 */

import { Redis } from '@upstash/redis';
import {
  SceneEmbedding,
  AttentionSchedule,
  NarrativeMemoryBank,
  CrossAttentionResult,
  AttentionScore,
  ThreeUniverseCrossAttention,
  UniverseAttentionView,
  CROSS_ATTENTION_KEY_PATTERNS,
} from '@/types/cross-attention';

// ============================================================================
// Redis Client
// ============================================================================

const redis = Redis.fromEnv();

// ============================================================================
// Memory Bank Operations
// ============================================================================

/**
 * Create a new narrative memory bank for a story/session.
 */
export async function createMemoryBank(
  name: string,
  schedule?: Partial<AttentionSchedule>,
  maxCapacity: number = 100
): Promise<NarrativeMemoryBank> {
  const bankId = `bank-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
  const now = new Date().toISOString();

  const defaultSchedule: AttentionSchedule = {
    type: 'linear',
    initialWeight: 0.1,
    finalWeight: 0.9,
    steps: 10,
    ...schedule,
  };

  const bank: NarrativeMemoryBank = {
    id: bankId,
    name,
    embeddings: [],
    schedule: defaultSchedule,
    maxCapacity,
    createdAt: now,
    updatedAt: now,
  };

  const key = CROSS_ATTENTION_KEY_PATTERNS.bank(bankId);
  await redis.hset(key, {
    id: bankId,
    name,
    schedule: JSON.stringify(defaultSchedule),
    maxCapacity: maxCapacity.toString(),
    createdAt: now,
    updatedAt: now,
    embeddingCount: '0',
  });

  // 30-day TTL
  await redis.expire(key, 30 * 24 * 60 * 60);

  return bank;
}

/**
 * Retrieve a memory bank by ID.
 */
export async function getMemoryBank(bankId: string): Promise<NarrativeMemoryBank | null> {
  const key = CROSS_ATTENTION_KEY_PATTERNS.bank(bankId);
  const data = await redis.hgetall(key);

  if (!data || Object.keys(data).length === 0) {
    return null;
  }

  // Retrieve embeddings
  const embeddingIds = await redis.lrange(
    CROSS_ATTENTION_KEY_PATTERNS.bankEmbeddings(bankId),
    0,
    -1
  );

  const embeddings: SceneEmbedding[] = [];
  if (embeddingIds.length > 0) {
    const pipeline = redis.pipeline();
    for (const embId of embeddingIds) {
      pipeline.hgetall(
        CROSS_ATTENTION_KEY_PATTERNS.embedding(String(embId))
      );
    }
    const results = await pipeline.exec();
    for (const embData of results as Record<string, unknown>[]) {
      if (embData && Object.keys(embData).length > 0) {
        embeddings.push(deserializeEmbedding(embData));
      }
    }
  }

  return {
    id: String(data.id),
    name: String(data.name),
    embeddings,
    schedule: JSON.parse(String(data.schedule)),
    maxCapacity: parseInt(String(data.maxCapacity), 10),
    createdAt: String(data.createdAt),
    updatedAt: String(data.updatedAt),
  };
}

// ============================================================================
// Embedding Operations
// ============================================================================

/**
 * Add a new scene embedding to a memory bank.
 * If the bank exceeds maxCapacity, the oldest embedding is evicted.
 */
export async function addSceneEmbedding(
  bankId: string,
  sceneDescription: string,
  characters: string[],
  emotionalTone: string,
  act: 1 | 2 | 3,
  motifs?: string[],
  styleDescriptors?: string[]
): Promise<SceneEmbedding> {
  // Validate that the target memory bank exists
  const bankExists = await redis.exists(CROSS_ATTENTION_KEY_PATTERNS.bank(bankId));
  if (!bankExists) {
    throw new Error(`Memory bank not found: ${bankId}`);
  }

  const embeddingId = `emb-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
  const sceneId = `scene-${Date.now()}`;
  const now = new Date().toISOString();

  const embedding: SceneEmbedding = {
    id: embeddingId,
    sceneId,
    timestamp: now,
    semanticSummary: sceneDescription,
    characters,
    emotionalTone,
    act,
    motifs: motifs || [],
    styleDescriptors: styleDescriptors || [],
  };

  // Store embedding
  const embKey = CROSS_ATTENTION_KEY_PATTERNS.embedding(embeddingId);
  await redis.hset(embKey, {
    id: embeddingId,
    sceneId,
    timestamp: now,
    semanticSummary: sceneDescription,
    characters: JSON.stringify(characters),
    emotionalTone,
    act: act.toString(),
    motifs: JSON.stringify(motifs || []),
    styleDescriptors: JSON.stringify(styleDescriptors || []),
  });
  await redis.expire(embKey, 30 * 24 * 60 * 60);

  // Add to bank's embedding list
  const listKey = CROSS_ATTENTION_KEY_PATTERNS.bankEmbeddings(bankId);
  await redis.rpush(listKey, embeddingId);
  await redis.expire(listKey, 30 * 24 * 60 * 60);

  // Enforce capacity limit
  const bankKey = CROSS_ATTENTION_KEY_PATTERNS.bank(bankId);
  const maxCapStr = await redis.hget(bankKey, 'maxCapacity');
  const maxCapacity = parseInt(String(maxCapStr || '100'), 10);
  const currentSize = await redis.llen(listKey);

  if (currentSize > maxCapacity) {
    const evicted = await redis.lpop(listKey);
    if (evicted) {
      await redis.del(CROSS_ATTENTION_KEY_PATTERNS.embedding(String(evicted)));
    }
  }

  // Update bank metadata
  await redis.hset(bankKey, {
    updatedAt: now,
    embeddingCount: (await redis.llen(listKey)).toString(),
  });

  return embedding;
}

// ============================================================================
// Cross-Attention Query
// ============================================================================

/**
 * Compute cross-attention over the memory bank for a given text prompt.
 * Returns attention scores showing which prior scenes are most relevant,
 * a blended context combining text and memory, and a coherence score.
 */
export async function queryCrossAttention(
  textPrompt: string,
  bankId: string,
  currentStep: number,
  characterFilter?: string[],
  actFilter?: (1 | 2 | 3)[]
): Promise<CrossAttentionResult> {
  const bank = await getMemoryBank(bankId);
  if (!bank) {
    throw new Error(`Memory bank not found: ${bankId}`);
  }

  // Calculate effective weight using the schedule
  const effectiveWeight = computeScheduleWeight(bank.schedule, currentStep);

  // Filter embeddings
  let relevantEmbeddings = bank.embeddings;
  if (characterFilter && characterFilter.length > 0) {
    relevantEmbeddings = relevantEmbeddings.filter(emb =>
      emb.characters.some(c => characterFilter.includes(c))
    );
  }
  if (actFilter && actFilter.length > 0) {
    relevantEmbeddings = relevantEmbeddings.filter(emb =>
      actFilter.includes(emb.act)
    );
  }

  // Compute attention scores (semantic similarity heuristic)
  const attentionScores = computeAttentionScores(textPrompt, relevantEmbeddings);

  // Blend context: combine text prompt with top-attended memories
  const blendedContext = blendContext(textPrompt, attentionScores, relevantEmbeddings, effectiveWeight);

  // Compute coherence with overall arc
  const coherenceScore = computeCoherence(attentionScores, bank.embeddings.length);

  const queryId = `query-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

  const result: CrossAttentionResult = {
    queryId,
    effectiveWeight,
    attentionScores,
    blendedContext,
    coherenceScore,
    computedAt: new Date().toISOString(),
  };

  // Cache the result
  try {
    const cacheKey = CROSS_ATTENTION_KEY_PATTERNS.queryCache(queryId);
    await redis.hset(cacheKey, {
      queryId,
      bankId,
      textPrompt,
      currentStep: currentStep.toString(),
      effectiveWeight: effectiveWeight.toString(),
      coherenceScore: coherenceScore.toString(),
      blendedContext,
      computedAt: result.computedAt,
    });
    await redis.expire(cacheKey, 24 * 60 * 60); // 24h TTL
  } catch (err) {
    console.error('Cross-attention cache error (non-fatal):', err);
  }

  return result;
}

// ============================================================================
// Three-Universe Cross-Attention Analysis
// ============================================================================

/**
 * Analyze cross-attention results through three universe perspectives.
 */
export function analyzeThreeUniverse(
  result: CrossAttentionResult,
  embeddings: SceneEmbedding[]
): ThreeUniverseCrossAttention {
  const topScores = result.attentionScores
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const topEmbeddings = topScores.map(s =>
    embeddings.find(e => e.id === s.embeddingId)
  ).filter(Boolean) as SceneEmbedding[];

  const engineer = analyzeEngineerAttention(result, topEmbeddings);
  const ceremony = analyzeCeremonyAttention(result, topEmbeddings);
  const storyEngine = analyzeStoryEngineAttention(result, topEmbeddings);

  const perspectives = [
    { universe: 'engineer' as const, confidence: engineer.confidence },
    { universe: 'ceremony' as const, confidence: ceremony.confidence },
    { universe: 'story_engine' as const, confidence: storyEngine.confidence },
  ];
  perspectives.sort((a, b) => b.confidence - a.confidence);

  // Story engine gets preference if within 0.05 of leader
  let leadUniverse = perspectives[0].universe;
  if (leadUniverse !== 'story_engine' &&
      storyEngine.confidence >= perspectives[0].confidence - 0.05) {
    leadUniverse = 'story_engine';
  }

  const coherenceScore = (engineer.confidence + ceremony.confidence + storyEngine.confidence) / 3;

  return {
    engineer,
    ceremony,
    storyEngine,
    leadUniverse,
    coherenceScore,
  };
}

// ============================================================================
// Internal Helpers
// ============================================================================

function computeScheduleWeight(schedule: AttentionSchedule, currentStep: number): number {
  if (schedule.type === 'custom' && schedule.customWeights) {
    const idx = Math.min(currentStep, schedule.customWeights.length - 1);
    return schedule.customWeights[idx];
  }

  if (schedule.type === 'stepped') {
    const stepSize = (schedule.finalWeight - schedule.initialWeight) / Math.max(schedule.steps - 1, 1);
    const stepIndex = Math.min(currentStep, schedule.steps - 1);
    return schedule.initialWeight + stepSize * stepIndex;
  }

  // Linear (default GRCA behavior)
  const progress = Math.min(currentStep / Math.max(schedule.steps - 1, 1), 1);
  return schedule.initialWeight + (schedule.finalWeight - schedule.initialWeight) * progress;
}

function computeAttentionScores(
  textPrompt: string,
  embeddings: SceneEmbedding[]
): AttentionScore[] {
  if (embeddings.length === 0) {
    return [];
  }

  const promptLower = textPrompt.toLowerCase();
  const promptWords = new Set(promptLower.split(/\s+/).filter(w => w.length > 2));

  // Compute raw similarity scores
  // Scoring weights: word overlap (0.4), character match (0.3),
  // emotional tone (0.15), motif match (0.1), recency (0.05 max)
  const rawScores = embeddings.map((emb, embIndex) => {
    let score = 0;
    const summaryLower = emb.semanticSummary.toLowerCase();
    const summaryWords = new Set(summaryLower.split(/\s+/).filter(w => w.length > 2));

    // Word overlap (weight: 0.4)
    let overlap = 0;
    for (const word of promptWords) {
      if (summaryWords.has(word)) overlap++;
    }
    score += overlap / Math.max(promptWords.size, 1) * 0.4;

    // Character match (weight: 0.3) — skip if no characters on embedding
    const hasCharacters = Array.isArray(emb.characters) && emb.characters.length > 0;
    const promptChars = hasCharacters
      ? emb.characters.filter(c => promptLower.includes(c.toLowerCase()))
      : [];
    if (hasCharacters) {
      score += (promptChars.length / emb.characters.length) * 0.3;
    }

    // Emotional tone match (weight: 0.15)
    if (promptLower.includes(emb.emotionalTone.toLowerCase())) {
      score += 0.15;
    }

    // Motif match (weight: 0.1) — skip if no motifs on embedding
    const motifs = emb.motifs || [];
    const motifMatches = motifs.filter(m =>
      promptLower.includes(m.toLowerCase())
    );
    if (motifs.length > 0) {
      score += (motifMatches.length / motifs.length) * 0.1;
    }

    // Recency bias (weight: up to 0.05) — more recent embeddings score higher
    const recencyBonus = embeddings.length > 1
      ? (embIndex / (embeddings.length - 1)) * 0.05
      : 0.05;
    score += recencyBonus;

    const reasons: string[] = [];
    if (overlap > 0) reasons.push(`${overlap} word overlaps`);
    if (promptChars.length > 0) reasons.push(`${promptChars.join(', ')} present`);
    if (motifMatches.length > 0) reasons.push(`motif: ${motifMatches.join(', ')}`);

    return {
      embeddingId: emb.id,
      rawScore: Math.min(score, 1),
      reason: reasons.length > 0 ? reasons.join('; ') : 'baseline relevance',
    };
  });

  // Normalize scores (softmax-like)
  const total = rawScores.reduce((sum, s) => sum + s.rawScore, 0);
  const normalizedScores: AttentionScore[] = rawScores.map(s => ({
    embeddingId: s.embeddingId,
    score: total > 0 ? s.rawScore / total : 1 / rawScores.length,
    reason: s.reason,
  }));

  return normalizedScores;
}

function blendContext(
  textPrompt: string,
  scores: AttentionScore[],
  embeddings: SceneEmbedding[],
  weight: number
): string {
  if (scores.length === 0) {
    return textPrompt;
  }

  // Select top-3 most relevant embeddings
  const topScores = [...scores].sort((a, b) => b.score - a.score).slice(0, 3);
  const topEmbeddings = topScores
    .map(s => embeddings.find(e => e.id === s.embeddingId))
    .filter(Boolean) as SceneEmbedding[];

  const memoryContext = topEmbeddings
    .map(e => `[${e.characters.join(', ')}] ${e.semanticSummary} (${e.emotionalTone})`)
    .join(' → ');

  // Blend: text prompt weighted by (1-λ), memory context weighted by λ
  const textWeight = (1 - weight).toFixed(2);
  const memWeight = weight.toFixed(2);

  return `[Text×${textWeight}] ${textPrompt} | [Memory×${memWeight}] ${memoryContext}`;
}

function computeCoherence(scores: AttentionScore[], totalEmbeddings: number): number {
  if (scores.length === 0) return 0.5;

  // Higher coherence when attention is distributed (not dominated by one scene)
  const topScore = Math.max(...scores.map(s => s.score));
  const entropy = scores.reduce((sum, s) => {
    if (s.score <= 0) return sum;
    return sum - s.score * Math.log2(s.score);
  }, 0);
  const maxEntropy = Math.log2(Math.max(scores.length, 1));
  const normalizedEntropy = maxEntropy > 0 ? entropy / maxEntropy : 0;

  // Coverage: what fraction of the full bank is being attended to
  const coverage = totalEmbeddings > 0 ? scores.length / totalEmbeddings : 1;

  // Coherence: balance focus, distribution, and bank coverage
  const coherence = 0.35 * (1 - topScore) + 0.5 * normalizedEntropy + 0.15 * coverage;

  return Math.min(Math.max(coherence, 0), 1);
}

function analyzeEngineerAttention(
  result: CrossAttentionResult,
  topEmbeddings: SceneEmbedding[]
): UniverseAttentionView {
  const keyReferences = topEmbeddings.map(e =>
    `${e.sceneId}: ${e.characters.join('+')} [Act ${e.act}]`
  );

  return {
    universe: 'engineer',
    keyReferences,
    interpretation: `Cross-attention weight λ=${result.effectiveWeight.toFixed(2)} indicates ` +
      `${result.effectiveWeight < 0.5 ? 'text-primary' : 'memory-primary'} generation. ` +
      `${topEmbeddings.length} reference scenes provide structural context. ` +
      `Coherence: ${(result.coherenceScore * 100).toFixed(0)}%.`,
    confidence: 0.8 + (result.coherenceScore * 0.15),
    suggestedActions: [
      'validate_structural_consistency',
      'check_dependency_graph',
      result.effectiveWeight > 0.7 ? 'increase_text_weight' : 'maintain_schedule',
    ],
  };
}

function analyzeCeremonyAttention(
  result: CrossAttentionResult,
  topEmbeddings: SceneEmbedding[]
): UniverseAttentionView {
  const characterSets = topEmbeddings.map(e => e.characters);
  const allCharacters = [...new Set(characterSets.flat())];
  const keyReferences = topEmbeddings.map(e =>
    `${e.characters.join(' & ')} in ${e.emotionalTone} exchange`
  );

  return {
    universe: 'ceremony',
    keyReferences,
    interpretation: `${allCharacters.length} relational threads active across ` +
      `${topEmbeddings.length} referenced scenes. Emotional tones: ` +
      `${[...new Set(topEmbeddings.map(e => e.emotionalTone))].join(', ')}. ` +
      `K'é connections ${result.coherenceScore > 0.6 ? 'strong' : 'emerging'}.`,
    confidence: 0.7 + (result.coherenceScore * 0.2),
    suggestedActions: [
      'acknowledge_relational_threads',
      'honor_character_journeys',
      allCharacters.length > 3 ? 'deepen_connections' : 'introduce_new_voices',
    ],
  };
}

function analyzeStoryEngineAttention(
  result: CrossAttentionResult,
  topEmbeddings: SceneEmbedding[]
): UniverseAttentionView {
  const acts = topEmbeddings.map(e => e.act);
  const motifs = [...new Set(topEmbeddings.flatMap(e => e.motifs || []))];
  const keyReferences = topEmbeddings.map(e =>
    `"${e.semanticSummary.substring(0, 60)}..." (Act ${e.act}, ${e.emotionalTone})`
  );

  const actDistribution = {
    setup: acts.filter(a => a === 1).length,
    confrontation: acts.filter(a => a === 2).length,
    resolution: acts.filter(a => a === 3).length,
  };

  return {
    universe: 'story_engine',
    keyReferences,
    interpretation: `Narrative memory draws from ${actDistribution.setup} setup, ` +
      `${actDistribution.confrontation} confrontation, ${actDistribution.resolution} resolution scenes. ` +
      `${motifs.length > 0 ? `Active motifs: ${motifs.join(', ')}. ` : ''}` +
      `λ=${result.effectiveWeight.toFixed(2)} suggests ` +
      `${result.effectiveWeight < 0.3 ? 'fresh narrative territory' :
        result.effectiveWeight < 0.7 ? 'balanced text-memory synthesis' :
        'deep continuity with established arcs'}.`,
    confidence: 0.85 + (result.coherenceScore * 0.1),
    suggestedActions: [
      'weave_throughline',
      actDistribution.resolution > actDistribution.confrontation ? 'introduce_new_tension' : 'build_toward_climax',
      motifs.length > 0 ? 'echo_motifs' : 'establish_motif',
    ],
  };
}

function safeParseArrayField(raw: unknown): string[] {
  const source = raw == null ? '[]' : String(raw);
  try {
    const parsed = JSON.parse(source);
    if (Array.isArray(parsed)) {
      return parsed.map(item => String(item));
    }
    return [];
  } catch {
    return [];
  }
}

function deserializeEmbedding(data: Record<string, unknown>): SceneEmbedding {
  const rawAct = data.act;
  const parsedAct = typeof rawAct === 'number'
    ? Math.trunc(rawAct)
    : parseInt(String(rawAct), 10);
  const normalizedAct: 1 | 2 | 3 =
    parsedAct === 1 || parsedAct === 2 || parsedAct === 3 ? parsedAct : 1;

  return {
    id: String(data.id),
    sceneId: String(data.sceneId),
    timestamp: String(data.timestamp),
    semanticSummary: String(data.semanticSummary),
    characters: safeParseArrayField(data.characters),
    emotionalTone: String(data.emotionalTone),
    act: normalizedAct,
    motifs: safeParseArrayField(data.motifs),
    styleDescriptors: safeParseArrayField(data.styleDescriptors),
  };
}
