/**
 * MCP-PDE Index — Re-exports for library and MCP server usage
 * 
 * This module is the public API of the mcp-pde library within miadi-code.
 * Used by both the MCP server (mcp-server.ts) and CLI consumers.
 */

export { PdeEngine, PDEParseError } from './engine.js';
export { parseDecompositionResponse, actionStackToMarkdown } from './parser.js';
export { buildSystemPrompt, formatUserMessage } from './prompts.js';
export { saveDecomposition, loadDecomposition, listDecompositions, decompositionToMarkdown } from './storage.js';
export { sendToMiadi } from './webhook.js';
export type { PdeWebhookPayload } from './webhook.js';
export {
  DEFAULT_OPTIONS,
  DIRECTION_META,
  DIRECTIONS,
} from './types.js';
export type {
  DecompositionResult,
  DecompositionOptions,
  PrimaryIntent,
  SecondaryIntent,
  ContextRequirements,
  ExpectedOutputs,
  Direction,
  DirectionItem,
  DirectionMap,
  ActionItem,
  AmbiguityFlag,
  StoredDecomposition,
  DecomposeInput,
  ParseResponseInput,
  GetDecompositionInput,
  ListDecompositionsInput,
  ExportMarkdownInput,
} from './types.js';
