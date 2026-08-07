/**
 * PDE Engine — LLM-driven Prompt Decomposition Engine orchestrator
 * 
 * Lineage: mcp-pde/src/pde-engine.ts → miadi-code/src/mcp-pde/engine.ts
 * Enhanced with optional webhook dispatch to Miadi.
 */

import { v4 as uuidv4 } from 'uuid';
import {
  type DecompositionResult,
  type DecompositionOptions,
  type StoredDecomposition,
  DEFAULT_OPTIONS,
} from './types.js';
import { buildSystemPrompt, formatUserMessage } from './prompts.js';
import { parseDecompositionResponse, PDEParseError } from './parser.js';
import { saveDecomposition, loadDecomposition, listDecompositions, decompositionToMarkdown } from './storage.js';
import { sendToMiadi } from './webhook.js';

export class PdeEngine {
  private defaultWorkdir: string;

  constructor(workdir?: string) {
    this.defaultWorkdir = workdir || process.cwd();
  }

  /**
   * Build the system prompt + user message for the calling LLM.
   */
  buildPrompt(
    prompt: string,
    options?: Partial<DecompositionOptions>
  ): { systemPrompt: string; userMessage: string } {
    const opts: DecompositionOptions = { ...DEFAULT_OPTIONS, ...options };
    return {
      systemPrompt: buildSystemPrompt(opts),
      userMessage: formatUserMessage(prompt),
    };
  }

  /**
   * Parse an LLM response text into DecompositionResult, persist it,
   * and optionally send to Miadi webhook.
   * 
   * @param sendToMiadiFlag - Override webhook behavior. Default: true (URL derives from MIADI_PDE_WEBHOOK or the backend).
   */
  parseAndStore(
    llmResponse: string,
    originalPrompt: string,
    options?: Partial<DecompositionOptions>,
    workdir?: string,
    sendToMiadiFlag?: boolean
  ): StoredDecomposition {
    const opts: DecompositionOptions = { ...DEFAULT_OPTIONS, ...options };
    const result = parseDecompositionResponse(llmResponse);
    const id = uuidv4();
    const dir = workdir || this.defaultWorkdir;
    const stored = saveDecomposition(dir, id, originalPrompt, result, opts);

    // Webhook dispatch. The URL now derives from the backend when unset, so
    // the send is opt-OUT rather than dependent on one loose env var nobody set
    // — which is why the receiver ran for months with no producer.
    const shouldSend = sendToMiadiFlag ?? true;
    if (shouldSend) {
      sendToMiadi(stored, dir).then((res) => {
        if (!res.ok) console.error(`[pde-webhook] ${res.url}: ${res.error}`);
      });
    }

    return stored;
  }

  /**
   * Parse an LLM response text into DecompositionResult without storing.
   */
  parse(llmResponse: string): DecompositionResult {
    return parseDecompositionResponse(llmResponse);
  }

  get(id: string, workdir?: string): StoredDecomposition | null {
    return loadDecomposition(workdir || this.defaultWorkdir, id);
  }

  list(workdir?: string, limit?: number): StoredDecomposition[] {
    return listDecompositions(workdir || this.defaultWorkdir, limit);
  }

  exportMarkdown(id: string, workdir?: string): string | null {
    const stored = this.get(id, workdir);
    if (!stored) return null;
    return decompositionToMarkdown(stored.result, stored.prompt);
  }
}

export { PDEParseError };
