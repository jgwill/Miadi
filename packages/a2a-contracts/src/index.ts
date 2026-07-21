export * from "./envelope.js"
export * from "./interfaces.js"

/**
 * Helper: assemble a complete typed message ready to send on a given
 * interface I. The envelope shape is enforced; the payload is type-checked
 * against the declared `RequestOf<I>`.
 */
import type { Envelope, ModuleId, Layer } from "./envelope.js"
import type { InterfaceId, RequestOf } from "./interfaces.js"

export function makeRequest<I extends InterfaceId>(
  iface: I,
  payload: RequestOf<I>,
  ctx: {
    messageId: string
    traceId: string
    createdAt: string
    from: ModuleId
    to: ModuleId
    sourceLayer: Layer
    targetLayer: Layer
    sessionId?: string
    inReplyTo?: string
    idempotencyKey?: string
  },
): Envelope<RequestOf<I>> & { interfaceId: I } {
  return { ...ctx, payload, interfaceId: iface }
}
