import { Honcho } from "@honcho-ai/sdk"
import { trace } from "@/lib/tracer"
import {
  personaObservation,
  personaToPeerId,
  toPeerId,
  userToPeerId,
  USER_OBSERVATION,
  type PersonaMemoryScope,
} from "@/lib/honcho-peers"

/**
 * Honcho memory adapter — the single integration point between Miadi and
 * a Honcho deployment (peers / sessions / dialectic recall).
 *
 * Env-gated: every function no-ops (returns null / void) when HONCHO_URL is
 * unset, and fails open (traced, never thrown) when Honcho is unreachable.
 * Session and execution flows must never break because memory is down.
 *
 * Env:
 * - HONCHO_URL                 gate + base URL of the Honcho API
 * - HONCHO_API_KEY             bearer JWT (omit when Honcho auth is disabled)
 * - HONCHO_WORKSPACE_ID        workspace (default "miadi")
 * - HONCHO_DEFAULT_USER_PEER   fallback human peer id (default "guillaume")
 * - HONCHO_RECALL_TIMEOUT_MS   dialectic race timeout (default 8000)
 * - HONCHO_RECALL_REASONING    dialectic reasoning level (default "minimal")
 */

const SESSION_PREFIX = "miadi-"
const MAX_MESSAGE_CHARS = 40_000

export function isHonchoEnabled(): boolean {
  return Boolean(process.env.HONCHO_URL)
}

/** Deterministic Honcho session id — survives Redis session TTL expiry. */
export function honchoSessionId(agentSessionId: string): string {
  return agentSessionId.startsWith(SESSION_PREFIX)
    ? agentSessionId
    : `${SESSION_PREFIX}${agentSessionId}`
}

let _client: Honcho | null = null

export function getHonchoClient(): Honcho {
  if (!_client) {
    _client = new Honcho({
      baseURL: process.env.HONCHO_URL,
      apiKey: process.env.HONCHO_API_KEY,
      workspaceId: process.env.HONCHO_WORKSPACE_ID || "miadi",
    })
  }
  return _client
}

export interface HonchoSessionRef {
  sessionId: string
  userPeerId: string
}

export interface HonchoRecallResult {
  content: string
  source: "dialectic" | "context" | "search"
  latencyMs: number
}

export interface HonchoSearchHit {
  content: string
  peerId: string
  sessionId: string
  createdAt: string
}

export interface ExchangePayload {
  agentSessionId: string
  personaId: string
  userId?: string
  task: string
  output: string
  metadata?: Record<string, unknown>
}

/**
 * Get-or-create the Honcho session for an AgentSession and attach the
 * user + persona peers with their observation settings.
 */
export async function ensureSession(
  agentSessionId: string,
  personaId: string,
  userId?: string
): Promise<HonchoSessionRef | null> {
  if (!isHonchoEnabled()) return null
  try {
    const honcho = getHonchoClient()
    const sessionId = honchoSessionId(agentSessionId)
    const userPeerId = userToPeerId(userId)
    const personaPeerId = personaToPeerId(personaId)

    const session = await honcho.session(sessionId, {
      metadata: { agentSessionId },
    })
    await session.addPeers([
      [userPeerId, USER_OBSERVATION],
      [personaPeerId, personaObservation(await personaMemoryScope(personaId))],
    ])

    trace("honcho.session.ensure", { sessionId, userPeerId, personaPeerId })
    return { sessionId, userPeerId }
  } catch (error: any) {
    trace("honcho.session.ensure.error", { agentSessionId, error: error?.message })
    return null
  }
}

/** Attach an additional persona peer to an existing Honcho session. */
export async function addPersonaToSession(
  agentSessionId: string,
  personaId: string
): Promise<void> {
  if (!isHonchoEnabled()) return
  try {
    const honcho = getHonchoClient()
    const session = await honcho.session(honchoSessionId(agentSessionId))
    const personaPeerId = personaToPeerId(personaId)
    await session.addPeers([
      [personaPeerId, personaObservation(await personaMemoryScope(personaId))],
    ])
    trace("honcho.session.addPersona", { agentSessionId, personaPeerId })
  } catch (error: any) {
    trace("honcho.session.addPersona.error", { agentSessionId, error: error?.message })
  }
}

/**
 * Prompt-ready session context (history + summary). No LLM call server-side —
 * this is the cheap session-resume injection path.
 */
export async function sessionContext(
  agentSessionId: string,
  opts?: { tokens?: number }
): Promise<string | null> {
  if (!isHonchoEnabled()) return null
  try {
    const honcho = getHonchoClient()
    const session = await honcho.session(honchoSessionId(agentSessionId))
    const context = await session.context({
      summary: true,
      tokens: opts?.tokens ?? 1500,
    })
    const rendered = context.toString().trim()
    if (!rendered) return null
    trace("honcho.context", { agentSessionId, chars: rendered.length })
    return rendered
  } catch (error: any) {
    trace("honcho.context.error", { agentSessionId, error: error?.message })
    return null
  }
}

/**
 * Dialectic recall — ask a persona peer a natural-language question about
 * its memory (or about a target peer). LLM-backed server-side; raced against
 * a timeout and capped to fast reasoning levels for request-path use.
 */
export async function recallForPersona(
  personaId: string,
  query: string,
  opts?: {
    sessionId?: string
    target?: string
    reasoningLevel?: string
    timeoutMs?: number
  }
): Promise<HonchoRecallResult | null> {
  if (!isHonchoEnabled()) return null
  const started = Date.now()
  try {
    const honcho = getHonchoClient()
    const peer = await honcho.peer(personaToPeerId(personaId))
    const timeoutMs =
      opts?.timeoutMs ?? Number(process.env.HONCHO_RECALL_TIMEOUT_MS || 8000)
    trace("honcho.recall.start", { personaId, query: query.slice(0, 120) })

    const content = await withTimeout(
      peer.chat(query, {
        target: opts?.target ? toPeerId(opts.target) : undefined,
        session: opts?.sessionId ? honchoSessionId(opts.sessionId) : undefined,
        reasoningLevel:
          opts?.reasoningLevel ?? process.env.HONCHO_RECALL_REASONING ?? "minimal",
      }),
      timeoutMs
    )
    if (!content) return null

    const latencyMs = Date.now() - started
    trace("honcho.recall.end", { personaId, latencyMs })
    return { content, source: "dialectic", latencyMs }
  } catch (error: any) {
    trace("honcho.recall.error", { personaId, error: error?.message })
    return null
  }
}

/**
 * Harvest one agent exchange into the Honcho session as a user-peer message
 * (the task) and a persona-peer message (the output). Never throws.
 */
export async function harvestExchange(payload: ExchangePayload): Promise<void> {
  if (!isHonchoEnabled()) return
  try {
    const ref = await ensureSession(
      payload.agentSessionId,
      payload.personaId,
      payload.userId
    )
    if (!ref) return

    const honcho = getHonchoClient()
    const session = await honcho.session(ref.sessionId)
    const metadata = { personaId: payload.personaId, ...payload.metadata }
    await session.addMessages([
      { peerId: ref.userPeerId, content: clip(payload.task), metadata },
      {
        peerId: personaToPeerId(payload.personaId),
        content: clip(payload.output),
        metadata,
      },
    ])
    trace("honcho.harvest", { sessionId: ref.sessionId, personaId: payload.personaId })
  } catch (error: any) {
    trace("honcho.harvest.error", {
      agentSessionId: payload.agentSessionId,
      error: error?.message,
    })
  }
}

/**
 * Harvest session residue (voice notes, walking notes, stored content) as
 * user-peer messages on session close. Never throws.
 */
export async function harvestResidue(
  agentSessionId: string,
  personaId: string,
  userId: string | undefined,
  items: Array<{ content: string; metadata?: Record<string, unknown> }>
): Promise<void> {
  if (!isHonchoEnabled() || items.length === 0) return
  try {
    const ref = await ensureSession(agentSessionId, personaId, userId)
    if (!ref) return

    const honcho = getHonchoClient()
    const session = await honcho.session(ref.sessionId)
    await session.addMessages(
      items.map((item) => ({
        peerId: ref.userPeerId,
        content: clip(item.content),
        metadata: { kind: "session-residue", ...item.metadata },
      }))
    )
    trace("honcho.session.close.harvest", {
      sessionId: ref.sessionId,
      items: items.length,
    })
  } catch (error: any) {
    trace("honcho.session.close.harvest.error", {
      agentSessionId,
      error: error?.message,
    })
  }
}

/**
 * Hybrid (full-text + semantic) message search at workspace, persona, or
 * session scope.
 */
export async function searchMemory(
  query: string,
  scope?: { personaId?: string; sessionId?: string; limit?: number }
): Promise<HonchoSearchHit[] | null> {
  if (!isHonchoEnabled()) return null
  try {
    const honcho = getHonchoClient()
    const limit = scope?.limit ?? 10

    let messages
    if (scope?.sessionId) {
      const session = await honcho.session(honchoSessionId(scope.sessionId))
      messages = await session.search(query, { limit })
    } else if (scope?.personaId) {
      const peer = await honcho.peer(personaToPeerId(scope.personaId))
      messages = await peer.search(query, { limit })
    } else {
      messages = await honcho.search(query, { limit })
    }

    trace("honcho.search", { query: query.slice(0, 120), hits: messages.length })
    return messages.map((m) => ({
      content: m.content,
      peerId: m.peerId,
      sessionId: m.sessionId,
      createdAt: m.createdAt,
    }))
  } catch (error: any) {
    trace("honcho.search.error", { error: error?.message })
    return null
  }
}

/** Deriver queue status — tells whether memory is caught up with ingestion. */
export async function getQueueStatus(agentSessionId?: string): Promise<unknown | null> {
  if (!isHonchoEnabled()) return null
  try {
    const honcho = getHonchoClient()
    return await honcho.queueStatus(
      agentSessionId ? { session: honchoSessionId(agentSessionId) } : undefined
    )
  } catch (error: any) {
    trace("honcho.queue.error", { error: error?.message })
    return null
  }
}

async function personaMemoryScope(
  personaId: string
): Promise<PersonaMemoryScope | undefined> {
  try {
    const { CachedDataLoader } = await import("./data-cache")
    const personasData = await CachedDataLoader.loadPersonas()
    const persona = personasData.personas.find((p: any) => p.id === personaId)
    return persona?.memoryScope
  } catch {
    return undefined
  }
}

function clip(content: string): string {
  if (content.length <= MAX_MESSAGE_CHARS) return content
  return `${content.slice(0, MAX_MESSAGE_CHARS)}\n…[truncated by honcho-memory]`
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`Honcho call timed out after ${ms}ms`)),
          ms
        )
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}
