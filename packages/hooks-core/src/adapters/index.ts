// Adapter registry — resolve an AgentAdapter by agent name.

import type { AgentKind } from "../events";
import { claudeAdapter } from "./claude";
import { codexAdapter } from "./codex";
import { copilotAdapter } from "./copilot";
import { geminiAdapter } from "./gemini";
import { hermesAdapter } from "./hermes";
import type { AgentAdapter } from "./types";

export const ADAPTERS: Record<AgentKind, AgentAdapter> = {
  claude: claudeAdapter,
  codex: codexAdapter,
  gemini: geminiAdapter,
  hermes: hermesAdapter,
  copilot: copilotAdapter
};

export function getAdapter(agent: string): AgentAdapter | undefined {
  return (ADAPTERS as Record<string, AgentAdapter>)[agent];
}

export { claudeAdapter, codexAdapter, geminiAdapter, hermesAdapter, copilotAdapter };
export type {
  AgentAdapter,
  AgentAdapterConfig,
  RoutingSources,
  SessionIdSource
} from "./types";
export { DEFAULT_SESSION_INDEX_PATH, defineAdapter } from "./types";
