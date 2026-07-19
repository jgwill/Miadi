import { miadiApi } from '../api-client';

/**
 * Honcho Memory Tools
 *
 * MCP tools for the Honcho memory layer (peers / sessions / dialectic recall),
 * proxied through the platform's /api/honcho/* routes so the MCP server keeps
 * a single integration point (no direct Honcho SDK dependency here).
 *
 * Routes are env-gated server-side: when HONCHO_URL is unset the platform
 * answers 503 {disabled:true} and these tools surface that clearly.
 */

export interface HonchoRecallResult {
  content: string | null;
  source?: string;
  latencyMs?: number;
  message?: string;
}

export interface HonchoSearchHit {
  content: string;
  peerId: string;
  sessionId: string;
  createdAt: string;
}

const bearerToken = () =>
  process.env.ITERAX_TOKEN_WRITER ||
  process.env.THREEWAY_TOKEN ||
  process.env.EH_TOKEN ||
  '';

async function callHoncho<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${miadiApi.baseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${bearerToken()}`,
      ...(init?.headers || {}),
    },
  });

  if (response.status === 503) {
    throw new Error('Honcho memory is disabled on this deployment (HONCHO_URL unset)');
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: ${await response.text()}`);
  }
  return (await response.json()) as T;
}

export const honchoTools = {
  /**
   * Dialectic recall: ask a persona peer a natural-language question about
   * its memory (optionally about a target peer, scoped to a session).
   */
  chat: async (
    personaId: string,
    query: string,
    sessionId?: string,
    target?: string,
    reasoningLevel?: string
  ): Promise<HonchoRecallResult> => {
    return callHoncho<HonchoRecallResult>('/api/honcho/chat', {
      method: 'POST',
      body: JSON.stringify({ personaId, query, sessionId, target, reasoningLevel }),
    });
  },

  /**
   * Hybrid (full-text + semantic) memory search at workspace, persona, or
   * session scope.
   */
  search: async (
    query: string,
    personaId?: string,
    sessionId?: string,
    limit?: number
  ): Promise<{ hits: HonchoSearchHit[] }> => {
    return callHoncho<{ hits: HonchoSearchHit[] }>('/api/honcho/search', {
      method: 'POST',
      body: JSON.stringify({ query, personaId, sessionId, limit }),
    });
  },

  /**
   * Deriver queue status — whether memory is caught up with ingestion.
   */
  status: async (sessionId?: string): Promise<any> => {
    const qs = sessionId ? `?sessionId=${encodeURIComponent(sessionId)}` : '';
    return callHoncho<any>(`/api/honcho/status${qs}`, { method: 'GET' });
  },

  /**
   * Manual (re-)harvest of an AgentSession — a single exchange when task and
   * output are given, otherwise the session's stored content residue.
   */
  harvest: async (
    sessionId: string,
    personaId?: string,
    task?: string,
    output?: string
  ): Promise<{ harvested: string; items?: number }> => {
    return callHoncho<{ harvested: string; items?: number }>('/api/honcho/harvest', {
      method: 'POST',
      body: JSON.stringify({ sessionId, personaId, task, output }),
    });
  },

  /**
   * Chronicle census: what episodes exist, highest number, duplicates, gaps.
   */
  chronicleCensus: async (): Promise<any> => {
    return callHoncho<any>('/api/honcho/chronicle', { method: 'GET' });
  },

  /**
   * Direction memories: list intentions, or register one when text is given
   * (registered as the observed human peer so it becomes dialectic-recallable).
   */
  chronicleIntention: async (
    text?: string,
    date?: string,
    source?: string,
    pr?: string
  ): Promise<any> => {
    if (text && text.trim() !== '') {
      return callHoncho<any>('/api/honcho/chronicle', {
        method: 'POST',
        body: JSON.stringify({ intention: text, date, source: source ?? 'mcp', pr }),
      });
    }
    return callHoncho<any>('/api/honcho/chronicle?intentions=1', { method: 'GET' });
  },

  /**
   * Is episode number N taken? Returns every registration under that number.
   */
  chronicleCheck: async (episode: number): Promise<any> => {
    return callHoncho<any>(`/api/honcho/chronicle?check=${encodeURIComponent(episode)}`, {
      method: 'GET',
    });
  },

  /**
   * Register an episode in the chronicle registry (idempotent on episode+dir).
   */
  chronicleRegister: async (entry: {
    number: number;
    title: string;
    slug?: string;
    date?: string;
    dir?: string;
    goal?: string;
  }): Promise<any> => {
    return callHoncho<any>('/api/honcho/chronicle', {
      method: 'POST',
      body: JSON.stringify({ ...entry, source: 'mcp' }),
    });
  },
};
