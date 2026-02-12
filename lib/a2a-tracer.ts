/**
 * A2A Tracer
 *
 * Structured logging for agent-to-agent interactions
 * Logs to Langfuse if configured, otherwise to local file
 */

import { trace as localTrace } from "./tracer"

export interface TraceEntry {
  traceId: string
  agentId: string
  action: string
  data?: any
  timestamp: string
}

/**
 * Initialize trace for an A2A interaction
 */
export function initializeTrace(traceId: string, agentId: string): TraceEntry {
  const entry: TraceEntry = {
    traceId,
    agentId,
    action: "init",
    timestamp: new Date().toISOString(),
  }

  localTrace(`a2a.${traceId}.init`, {
    agentId,
    timestamp: entry.timestamp,
  })

  return entry
}

/**
 * Log agent execution start
 */
export function logAgentStart(
  traceId: string,
  agentId: string,
  agentType: string,
  task: string
): void {
  localTrace(`a2a.${traceId}.agent.start`, {
    agentId,
    agentType,
    task,
    timestamp: new Date().toISOString(),
  })
}

/**
 * Log agent execution result
 */
export function logAgentComplete(
  traceId: string,
  agentId: string,
  result: any
): void {
  localTrace(`a2a.${traceId}.agent.complete`, {
    agentId,
    result: typeof result === "string" ? result.substring(0, 500) : result,
    timestamp: new Date().toISOString(),
  })
}

/**
 * Log message send
 */
export function logMessageSend(
  traceId: string,
  fromAgent: string,
  toAgent: string,
  messageType: string,
  payload: any
): void {
  localTrace(`a2a.${traceId}.message.send`, {
    from: fromAgent,
    to: toAgent,
    type: messageType,
    payloadSize: JSON.stringify(payload).length,
    timestamp: new Date().toISOString(),
  })
}

/**
 * Log message receive
 */
export function logMessageReceive(
  traceId: string,
  agentId: string,
  messageId: string,
  messageType: string
): void {
  localTrace(`a2a.${traceId}.message.receive`, {
    agentId,
    messageId,
    type: messageType,
    timestamp: new Date().toISOString(),
  })
}

/**
 * Log trace completion
 */
export function logTraceComplete(
  traceId: string,
  status: "success" | "error",
  summary?: any
): void {
  localTrace(`a2a.${traceId}.complete`, {
    status,
    summary,
    timestamp: new Date().toISOString(),
  })
}
