import axios from 'axios';
import { z } from 'zod';
import type { ToolDefinition } from '../tool-registry';
import { logToolUsage, createMCPResponse } from '../utils';

/**
 * PDE (Prompt Decomposition Engine) Tools — Category 18
 *
 * MCP tools for listing, retrieving, storing, and validating
 * PDE decompositions via the Miadi Next.js API routes.
 *
 * Key schema in Redis:
 *   pde:decompositions:{uuid}  — PdeStoredEvent JSON
 *   pde:validations:{uuid}     — StructuralValidation JSON
 *   pde:reviews:{uuid}         — PdeReviewPackage JSON
 *   pde:events:queue           — Event queue (LPUSH)
 */

const PDE_API_BASE = process.env.EH_API_URL || 'http://localhost:3335';

const pdeClient = axios.create({
  baseURL: PDE_API_BASE,
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${process.env.EH_TOKEN || ''}`,
  },
  timeout: 15000,
});

// ---------------------------------------------------------------------------
// Tool implementations
// ---------------------------------------------------------------------------

export const pdeTools = {
  /**
   * List stored decompositions (optionally scoped to a session)
   */
  listDecompositions: async (limit?: number, sessionId?: string): Promise<any> => {
    try {
      const params: Record<string, string> = {};
      if (limit) params.limit = String(limit);
      if (sessionId) params.sessionId = sessionId;
      const res = await pdeClient.get('/api/pde/list', { params });
      return res.data;
    } catch (error: any) {
      throw new Error(`Failed to list PDE decompositions: ${error.message}`);
    }
  },

  /**
   * Get a single decomposition by ID
   */
  getDecomposition: async (id: string): Promise<any> => {
    try {
      if (!id) throw new Error('Decomposition ID is required');
      const res = await pdeClient.get(`/api/pde/${encodeURIComponent(id)}`);
      return res.data;
    } catch (error: any) {
      throw new Error(`Failed to get PDE decomposition: ${error.message}`);
    }
  },

  /**
   * Store a new decomposition result
   */
  storeDecomposition: async (
    prompt: string,
    result: Record<string, any>,
    options?: Record<string, any>,
    sessionId?: string,
  ): Promise<any> => {
    try {
      if (!prompt) throw new Error('Prompt is required');
      if (!result) throw new Error('Decomposition result is required');
      const res = await pdeClient.post('/api/pde/decompose', {
        prompt,
        result,
        options,
        sessionId,
      });
      return res.data;
    } catch (error: any) {
      throw new Error(`Failed to store PDE decomposition: ${error.message}`);
    }
  },

  /**
   * Get structural validation for a decomposition
   */
  getValidation: async (id: string): Promise<any> => {
    try {
      if (!id) throw new Error('Decomposition ID is required');
      const res = await pdeClient.get(`/api/pde/validate`, {
        params: { id },
      });
      return res.data;
    } catch (error: any) {
      throw new Error(`Failed to get PDE validation: ${error.message}`);
    }
  },

  /**
   * Store structural validation results for a decomposition
   */
  storeValidation: async (
    id: string,
    validation: Record<string, any>,
  ): Promise<any> => {
    try {
      if (!id) throw new Error('Decomposition ID is required');
      if (!validation) throw new Error('Validation data is required');
      const res = await pdeClient.post('/api/pde/validate', {
        id,
        validation,
      });
      return res.data;
    } catch (error: any) {
      throw new Error(`Failed to store PDE validation: ${error.message}`);
    }
  },

  /**
   * Get review package (decomposition + validation + review status)
   */
  getReview: async (id: string): Promise<any> => {
    try {
      if (!id) throw new Error('Decomposition ID is required');
      const res = await pdeClient.get(`/api/pde/review/${encodeURIComponent(id)}`);
      return res.data;
    } catch (error: any) {
      throw new Error(`Failed to get PDE review package: ${error.message}`);
    }
  },
};

// ---------------------------------------------------------------------------
// MCP tool definitions ready for ToolRegistry.register()
// ---------------------------------------------------------------------------

export function getPdeToolDefinitions(): ToolDefinition[] {
  return [
    {
      name: 'miadi-pde-list-decompositions',
      category: 'pde',
      description: 'List stored PDE decompositions, optionally scoped to a session',
      schema: {
        limit: z.number().optional().describe('Maximum number of decompositions to return (default 20, max 100)'),
        sessionId: z.string().optional().describe('Scope results to a specific session ID'),
      },
      handler: async (args: any) => {
        logToolUsage('miadi-pde-list-decompositions', args);
        const result = await pdeTools.listDecompositions(args.limit, args.sessionId);
        return createMCPResponse(result, 'miadi-pde-list-decompositions');
      },
    },
    {
      name: 'miadi-pde-get-decomposition',
      category: 'pde',
      description: 'Get a single PDE decomposition by its UUID',
      schema: {
        id: z.string().describe('The UUID of the decomposition to retrieve'),
      },
      handler: async (args: any) => {
        logToolUsage('miadi-pde-get-decomposition', args);
        const result = await pdeTools.getDecomposition(args.id);
        return createMCPResponse(result, 'miadi-pde-get-decomposition');
      },
    },
    {
      name: 'miadi-pde-store-decomposition',
      category: 'pde',
      description: 'Store a new PDE decomposition result from prompt analysis',
      schema: {
        prompt: z.string().describe('The original prompt that was decomposed'),
        result: z.object({}).passthrough().describe('The DecompositionResult object from PDE analysis'),
        options: z.object({}).passthrough().optional().describe('Decomposition options (extractImplicit, mapDependencies)'),
        sessionId: z.string().optional().describe('Session ID to associate this decomposition with'),
      },
      handler: async (args: any) => {
        logToolUsage('miadi-pde-store-decomposition', args);
        const result = await pdeTools.storeDecomposition(
          args.prompt, args.result, args.options, args.sessionId,
        );
        return createMCPResponse(result, 'miadi-pde-store-decomposition');
      },
    },
    {
      name: 'miadi-pde-get-validation',
      category: 'pde',
      description: 'Get structural validation for a PDE decomposition (reactive patterns, three-universe analysis)',
      schema: {
        id: z.string().describe('The UUID of the decomposition to get validation for'),
      },
      handler: async (args: any) => {
        logToolUsage('miadi-pde-get-validation', args);
        const result = await pdeTools.getValidation(args.id);
        return createMCPResponse(result, 'miadi-pde-get-validation');
      },
    },
    {
      name: 'miadi-pde-store-validation',
      category: 'pde',
      description: 'Store structural validation results for a PDE decomposition',
      schema: {
        id: z.string().describe('The UUID of the decomposition to validate'),
        validation: z.object({}).passthrough().describe('StructuralValidation object with reactiveScore, threeUniverseAnalysis, etc.'),
      },
      handler: async (args: any) => {
        logToolUsage('miadi-pde-store-validation', args);
        const result = await pdeTools.storeValidation(args.id, args.validation);
        return createMCPResponse(result, 'miadi-pde-store-validation');
      },
    },
    {
      name: 'miadi-pde-get-review',
      category: 'pde',
      description: 'Get review package for a decomposition (includes decomposition, validation, review status, and partner questions)',
      schema: {
        id: z.string().describe('The UUID of the decomposition to get review package for'),
      },
      handler: async (args: any) => {
        logToolUsage('miadi-pde-get-review', args);
        const result = await pdeTools.getReview(args.id);
        return createMCPResponse(result, 'miadi-pde-get-review');
      },
    },
  ];
}
