/**
 * Cross-Attention Seed: The Catalyst of Change
 *
 * Loads the Raven & Linka NCP story into a cross-attention memory bank,
 * converting each storybeat into a scene embedding with characters,
 * emotional tones, and motifs extracted from the NCP structure.
 *
 * This demonstrates the full pipeline from structured story data
 * to queryable narrative memory — the foundation for future
 * image generation representing each story scene.
 *
 * Usage:
 *   POST /api/narrative-bridge/cross-attention?action=seed-catalyst
 */

import storyData from '@/stories/catalyst-of-change/story_catalyst_of_change.ncp.json';

// Map universe labels to emotional contexts
const universeEmotionalMap: Record<string, string> = {
  ENGINEER: 'analytical',
  CEREMONY: 'reverent',
  STORY_ENGINE: 'narrative-aware',
};

// Map storypoint types to acts
const storypointActMap: Record<string, 1 | 2 | 3> = {
  inciting_incident: 1,
  rising_action: 2,
  midpoint: 2,
  crisis: 2,
  climax: 3,
  resolution: 3,
};

interface StoryBeatRaw {
  id: string;
  timestamp: string;
  universe: string;
  event: string;
}

interface StoryPointRaw {
  id: string;
  type: string;
  act: number;
  description: string;
  motifs?: string[];
  narrative_function?: string;
}

/**
 * Extract scene embeddings from the NCP story structure.
 * Each storybeat becomes a scene embedding with:
 * - characters inferred from the beat text
 * - emotional tone from storypoint context + universe
 * - motifs from the nearest storypoint
 * - act from storypoint mapping
 */
export function extractSceneEmbeddings() {
  const narrative = storyData.story.narratives[0];
  const subtext = narrative.subtext;
  const players = subtext.players;
  const storypoints = subtext.storypoints as StoryPointRaw[];
  const storybeats = subtext.storybeats as StoryBeatRaw[];

  // Character names for detection in beat text
  const characterNames = players.map(p => p.name);

  // Map storypoints to get motifs and act info
  const storypointByType = new Map<string, StoryPointRaw>();
  for (const sp of storypoints) {
    storypointByType.set(sp.type, sp);
  }

  // Convert each storybeat into a scene embedding request
  return storybeats.map((beat, index) => {
    // Detect which characters appear in this beat
    const characters = characterNames.filter(name =>
      beat.event.toLowerCase().includes(name.toLowerCase())
    );
    // Default to Raven if no character explicitly mentioned
    if (characters.length === 0) characters.push('Raven');

    // Determine emotional tone from beat content
    const emotionalTone = inferEmotionalTone(beat.event, beat.universe);

    // Find the closest storypoint for act and motifs
    const act = inferAct(index, storybeats.length);
    const motifs = inferMotifs(beat.event, storypoints);

    return {
      sceneDescription: beat.event,
      characters,
      emotionalTone,
      act,
      motifs,
      metadata: {
        beatId: beat.id,
        universe: beat.universe,
        timestamp: beat.timestamp,
      },
    };
  });
}

/**
 * Get the story metadata for creating a memory bank.
 */
export function getStoryMetadata() {
  return {
    bankName: `catalyst-of-change-${storyData.story.id}`,
    title: storyData.story.title,
    author: storyData.story.author,
    logline: storyData.story.logline,
    characters: storyData.story.narratives[0].subtext.players.map(p => ({
      name: p.name,
      archetype: p.archetype,
      role: p.role,
    })),
    perspectives: storyData.story.narratives[0].subtext.perspectives.map(p => ({
      id: p.id,
      label: p.label,
      throughline: p.throughline,
    })),
    totalBeats: storyData.story.narratives[0].subtext.storybeats.length,
    totalStorypoints: storyData.story.narratives[0].subtext.storypoints.length,
  };
}

// --- Internal helpers ---

function inferEmotionalTone(text: string, universe: string): string {
  const textLower = text.toLowerCase();

  // Emotional keyword detection
  if (textLower.includes('terrifying') || textLower.includes('terror')) return 'fearful-yet-alive';
  if (textLower.includes('tear') || textLower.includes('breath')) return 'cathartic';
  if (textLower.includes('alive') || textLower.includes('breathe')) return 'awakening';
  if (textLower.includes('empty') || textLower.includes('forgettable')) return 'hollow';
  if (textLower.includes('courage') || textLower.includes('deliberate')) return 'revelatory';
  if (textLower.includes('rough') || textLower.includes('crossed-out')) return 'raw';
  if (textLower.includes('correct') || textLower.includes('polish')) return 'controlled';
  if (textLower.includes('staring') || textLower.includes('blank')) return 'paralyzed';
  if (textLower.includes('perfect') || textLower.includes('gleam')) return 'conflicted';

  // Fall back to universe default
  return universeEmotionalMap[universe] || 'contemplative';
}

function inferAct(beatIndex: number, totalBeats: number): 1 | 2 | 3 {
  const progress = beatIndex / Math.max(totalBeats - 1, 1);
  if (progress < 0.3) return 1;
  if (progress < 0.7) return 2;
  return 3;
}

function inferMotifs(text: string, storypoints: StoryPointRaw[]): string[] {
  const textLower = text.toLowerCase();
  const detectedMotifs: string[] = [];

  // Scan all storypoint motifs for matches
  for (const sp of storypoints) {
    if (sp.motifs) {
      for (const motif of sp.motifs) {
        const motifWords = motif.replace(/_/g, ' ').toLowerCase();
        // Check if motif concepts appear in the beat text
        const motifTerms = motifWords.split(' ');
        if (motifTerms.some(term => term.length > 3 && textLower.includes(term))) {
          detectedMotifs.push(motif);
        }
      }
    }
  }

  // Add text-inferred motifs
  if (textLower.includes('manuscript') || textLower.includes('notebook')) detectedMotifs.push('inheritance');
  if (textLower.includes('imperfect') || textLower.includes('rough')) detectedMotifs.push('imperfection_as_beauty');
  if (textLower.includes('tear') || textLower.includes('destroy')) detectedMotifs.push('destruction_as_creation');
  if (textLower.includes('courage') || textLower.includes('brave')) detectedMotifs.push('creative_courage');
  if (textLower.includes('polish') || textLower.includes('revision')) detectedMotifs.push('technique_vs_truth');

  return [...new Set(detectedMotifs)];
}
