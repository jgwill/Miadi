/**
 * `@miadi/llmops` — the LLMOps layer of the Miadi Factory.
 *
 * It holds the records, instruments and assessments of language-model
 * operations across three domains (Creative, Ceremonial, Engineering), behind
 * a provider it never names. It does not perform the operations (deployment,
 * fine-tuning, serving). Guillaume named it on 2026-10-19: "tracing" is one of
 * its capabilities, not its name.
 *
 * 0.1.0 holds the vocabulary as types, the address grammar, the resolution of
 * a delayed step's session reference, and the service over the first
 * provider. It builds on `@miadi/tracing` and `@miadi/tracing-langfuse`.
 * 0.3.0 reads the labels a prompt reference carries and recognises the
 * factory's `creative-ready` (`./labels.js`). 0.4.0 reads where a host keeps
 * each domain's keys (`@miadi/llmops/keys`, Node only, not exported here so a
 * browser bundle never imports `node:fs`). 0.6.0 reads decision instances from
 * the ledgers a decision model's runner keeps (`./decisions.js`, jgwill/Miadi#1147).
 *
 * Ref: jgwill/Miadi#824, jgwill/Miadi#769. Vocabulary:
 * `miadi-foundation:tracing-provider-vocabulary/vocabulary.md`.
 */

import { createTracingService, type TracingService } from "@miadi/tracing"
import { LangfuseProvider, type LangfuseProviderOptions } from "@miadi/tracing-langfuse"

export * from "./vocabulary.js"
export * from "./address.js"
export * from "./rehydrate.js"
export * from "./labels.js"
export * from "./missions.js"
export * from "./decisions.js"

export { createTracingService, parseTracingRef, tracingReference } from "@miadi/tracing"
export type { ProviderProject, PromptSummary, ResourceSummary, TraceSummary, TracingProvider, TracingRef, TracingService } from "@miadi/tracing"
export { LangfuseProvider } from "@miadi/tracing-langfuse"

/**
 * The service over the first provider. Each domain reads its own keys
 * (`<DOMAIN>_LANGFUSE_PUBLIC_KEY`, `_SECRET_KEY`, `_BASE_URL`); a domain
 * without keys answers null, never throws.
 */
export function createLlmopsService(options: LangfuseProviderOptions = {}): TracingService {
  return createTracingService(new LangfuseProvider(options))
}
