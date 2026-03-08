/**
 * Cross-Attention Narrative Memory API
 *
 * Endpoints for managing GRCA-inspired narrative memory banks and
 * querying cross-attention over prior scene embeddings.
 *
 * POST - Create memory bank, add embedding, or query cross-attention
 * GET  - Retrieve memory bank info or documentation
 *
 * Actions (via ?action= query param):
 *   create-bank    - Create a new narrative memory bank
 *   add-embedding  - Add a scene embedding to a bank
 *   query          - Query cross-attention for a new beat
 *   seed-catalyst  - Load "The Catalyst of Change" (Raven & Linka) into a memory bank
 *   (none/GET)     - Return endpoint documentation
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  createMemoryBank,
  getMemoryBank,
  addSceneEmbedding,
  queryCrossAttention,
  analyzeThreeUniverse,
} from '@/lib/cross-attention-memory';
import {
  extractSceneEmbeddings,
  getStoryMetadata,
} from '@/lib/cross-attention-seed-catalyst';
import type {
  CreateMemoryBankRequest,
  AddEmbeddingRequest,
  QueryAttentionRequest,
} from '@/types/cross-attention';

export async function GET(request: NextRequest) {
  const bankId = request.nextUrl.searchParams.get('bankId');

  if (bankId) {
    try {
      const bank = await getMemoryBank(bankId);
      if (!bank) {
        return NextResponse.json(
          { success: false, error: `Memory bank not found: ${bankId}` },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, memoryBank: bank });
    } catch (error) {
      return NextResponse.json(
        { success: false, error: 'Failed to retrieve memory bank', details: String(error) },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    name: 'Cross-Attention Narrative Memory',
    description:
      'GRCA-inspired memory system for story-consistent generation. ' +
      'Each narrative beat attends to a bank of prior scene embeddings, ' +
      'preserving character, style, and thematic continuity across long sequences.',
    endpoints: {
      'POST ?action=create-bank': {
        description: 'Create a new narrative memory bank',
        body: { name: 'string', schedule: 'AttentionSchedule (optional)', maxCapacity: 'number (optional, default 100)' },
      },
      'POST ?action=add-embedding': {
        description: 'Add a scene embedding to a memory bank',
        body: {
          memoryBankId: 'string',
          sceneDescription: 'string',
          characters: 'string[]',
          emotionalTone: 'string',
          act: '1 | 2 | 3',
          motifs: 'string[] (optional)',
        },
      },
      'POST ?action=query': {
        description: 'Query cross-attention for a new narrative beat',
        body: {
          textPrompt: 'string',
          memoryBankId: 'string',
          currentStep: 'number',
          characterFilter: 'string[] (optional)',
          includeThreeUniverse: 'boolean (optional)',
        },
      },
      'POST ?action=seed-catalyst': {
        description: 'Load "The Catalyst of Change" (Raven & Linka) NCP story into a new memory bank with all 10 storybeats as scene embeddings',
        body: {},
      },
      'GET ?bankId={id}': {
        description: 'Retrieve a memory bank with its embeddings',
      },
    },
    concepts: {
      grca: 'Global Reference Cross-Attention: plug-and-play augmentation that injects global scene summaries as additional cross-attention context',
      lambda_schedule: 'Linear weight schedule where early steps prioritize text faithfulness, later steps lean on visual/narrative memory',
      memory_bank: 'Ordered collection of scene embeddings forming the "story spine" for cross-attention queries',
      three_universe: 'Engineer (structural), Ceremony (relational), Story Engine (narrative) perspectives on every attention result',
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    const action = request.nextUrl.searchParams.get('action');
    const body = await request.json();

    switch (action) {
      case 'create-bank': {
        const req = body as CreateMemoryBankRequest;
        if (!req.name) {
          return NextResponse.json(
            { success: false, error: 'Missing required field: name' },
            { status: 400 }
          );
        }
        const bank = await createMemoryBank(req.name, req.schedule, req.maxCapacity);
        return NextResponse.json({ success: true, memoryBank: bank });
      }

      case 'add-embedding': {
        const req = body as AddEmbeddingRequest;
        if (
          !req.memoryBankId ||
          !req.sceneDescription ||
          !Array.isArray(req.characters) ||
          req.characters.length === 0 ||
          !req.emotionalTone ||
          !req.act
        ) {
          return NextResponse.json(
            { success: false, error: 'Missing required fields: memoryBankId, sceneDescription, characters, emotionalTone, act' },
            { status: 400 }
          );
        }
        const embedding = await addSceneEmbedding(
          req.memoryBankId,
          req.sceneDescription,
          req.characters,
          req.emotionalTone,
          req.act,
          req.motifs
        );
        return NextResponse.json({ success: true, embedding });
      }

      case 'query': {
        const req = body as QueryAttentionRequest;
        if (!req.textPrompt || !req.memoryBankId || req.currentStep === undefined) {
          return NextResponse.json(
            { success: false, error: 'Missing required fields: textPrompt, memoryBankId, currentStep' },
            { status: 400 }
          );
        }
        const result = await queryCrossAttention(
          req.textPrompt,
          req.memoryBankId,
          req.currentStep,
          req.characterFilter
        );

        let threeUniverse = undefined;
        if (req.includeThreeUniverse) {
          const bank = await getMemoryBank(req.memoryBankId);
          if (bank) {
            threeUniverse = analyzeThreeUniverse(result, bank.embeddings);
          }
        }

        return NextResponse.json({ success: true, result, threeUniverse });
      }

      case 'seed-catalyst': {
        // Load the Raven & Linka NCP story into a cross-attention memory bank
        const metadata = getStoryMetadata();
        const scenes = extractSceneEmbeddings();

        // Create the memory bank
        const catalystBank = await createMemoryBank(metadata.bankName, {
          type: 'linear',
          initialWeight: 0.1,
          finalWeight: 0.9,
          steps: scenes.length,
        }, scenes.length + 10);

        // Load all storybeats as scene embeddings
        const embeddings = [];
        for (const scene of scenes) {
          const emb = await addSceneEmbedding(
            catalystBank.id,
            scene.sceneDescription,
            scene.characters,
            scene.emotionalTone,
            scene.act,
            scene.motifs,
          );
          embeddings.push({
            id: emb.id,
            characters: scene.characters,
            emotionalTone: scene.emotionalTone,
            act: scene.act,
            motifs: scene.motifs,
            universe: scene.metadata.universe,
          });
        }

        return NextResponse.json({
          success: true,
          story: {
            title: metadata.title,
            author: metadata.author,
            logline: metadata.logline,
            characters: metadata.characters,
            perspectives: metadata.perspectives,
          },
          memoryBank: {
            id: catalystBank.id,
            name: catalystBank.name,
            embeddingCount: embeddings.length,
          },
          embeddings,
        });
      }

      default:
        return NextResponse.json(
          { success: false, error: `Unknown action: ${action}. Use create-bank, add-embedding, or query.` },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('Cross-attention API error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal error', details: String(error) },
      { status: 500 }
    );
  }
}
