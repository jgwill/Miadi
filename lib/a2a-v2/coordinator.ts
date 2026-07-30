/**
 * A2A v2 Coordinator
 *
 * Typed, contract-aware coordination layer built on @miadi/a2a-contracts.
 * Wraps the v1 Redis broker (lib/a2a-message-broker.ts) so v1 transport
 * remains the substrate while every message gains a typed envelope.
 *
 * Design lineage: HAWK (Cheng et al. 2025, arXiv:2507.04067). See
 * rispecs/a2a/06-hawk-inspired-next-gen.spec.md.
 */

import { randomUUID } from "crypto"
import type {
  Envelope,
  ModuleId,
  Layer,
  InterfaceId,
  RequestOf,
  ResponseOf,
} from "@miadi/a2a-contracts"
import {
  sendMessage as v1Send,
  getMessages as v1GetMessages,
  markMessageAsRead as v1MarkRead,
  clearMessages as v1Clear,
} from "../a2a-message-broker"
import { trace } from "../tracer"

const V2_MESSAGE_TYPE = "a2a.v2.envelope"

export interface TypedEnvelope<I extends InterfaceId, P> extends Envelope<P> {
  interfaceId: I
}

export interface SendOptions {
  sessionId?: string
  traceId?: string
  inReplyTo?: string
  idempotencyKey?: string
}

export interface ModuleAddress {
  moduleId: ModuleId
  layer: Layer
}

/**
 * The Coordinator is a thin facade: it puts contract types around the
 * existing Redis-backed broker. Any module can `send`, `inbox`, or `reply`
 * without ever touching Redis directly.
 */
export class A2ACoordinator {
  constructor(private readonly self: ModuleAddress) {}

  /**
   * Send a typed request on interface I to a target module.
   * Returns the messageId of the envelope.
   */
  async send<I extends InterfaceId>(
    iface: I,
    target: ModuleAddress,
    payload: RequestOf<I>,
    opts: SendOptions = {},
  ): Promise<string> {
    const envelope: TypedEnvelope<I, RequestOf<I>> = {
      messageId: `msg-${randomUUID()}`,
      traceId: opts.traceId ?? `trace-${randomUUID()}`,
      createdAt: new Date().toISOString(),
      from: this.self.moduleId,
      to: target.moduleId,
      sourceLayer: this.self.layer,
      targetLayer: target.layer,
      sessionId: opts.sessionId,
      inReplyTo: opts.inReplyTo,
      idempotencyKey: opts.idempotencyKey,
      interfaceId: iface,
      payload,
    }

    trace(`a2a.v2.send`, {
      messageId: envelope.messageId,
      traceId: envelope.traceId,
      iface,
      from: this.self.moduleId,
      to: target.moduleId,
    })

    await v1Send(
      this.self.moduleId,
      target.moduleId,
      V2_MESSAGE_TYPE,
      envelope,
    )

    return envelope.messageId
  }

  /**
   * Send a typed response back to the sender of a previous envelope.
   */
  async reply<I extends InterfaceId>(
    iface: I,
    to: Envelope<unknown>,
    payload: ResponseOf<I>,
  ): Promise<string> {
    return this.send(iface, { moduleId: to.from, layer: to.sourceLayer }, payload as RequestOf<I>, {
      sessionId: to.sessionId,
      traceId: to.traceId,
      inReplyTo: to.messageId,
    })
  }

  /**
   * Poll the inbox for this module. Returns only v2 typed envelopes.
   * Caller is responsible for `ack()`ing once handled.
   */
  async inbox(): Promise<TypedEnvelope<InterfaceId, unknown>[]> {
    const v1Messages = await v1GetMessages(this.self.moduleId)
    const typed: TypedEnvelope<InterfaceId, unknown>[] = []
    for (const m of v1Messages) {
      if (m.type !== V2_MESSAGE_TYPE) continue
      const env = m.payload as TypedEnvelope<InterfaceId, unknown>
      if (env && typeof env.interfaceId === "string") {
        typed.push(env)
      }
    }
    return typed
  }

  /**
   * Filter the inbox to a specific interface. Useful for handler dispatch.
   */
  async inboxFor<I extends InterfaceId>(iface: I): Promise<TypedEnvelope<I, RequestOf<I>>[]> {
    const all = await this.inbox()
    return all.filter((e): e is TypedEnvelope<I, RequestOf<I>> => e.interfaceId === iface)
  }

  /**
   * Mark an envelope as handled (acknowledged).
   */
  async ack(envelope: Envelope<unknown>): Promise<boolean> {
    const acked = await v1MarkRead(envelope.messageId)
    // Trace the OUTCOME, not the attempt. This previously traced a successful ack
    // unconditionally, which is how three health envelopes sat unacked for hours
    // while /api/a2a/v2/health reported "v2 layer operational".
    trace(`a2a.v2.ack`, {
      messageId: envelope.messageId,
      traceId: envelope.traceId,
      moduleId: this.self.moduleId,
      acked,
    })
    return acked
  }

  /**
   * Drain this module's inbox completely.
   */
  async drain(): Promise<void> {
    await v1Clear(this.self.moduleId)
    trace(`a2a.v2.drain`, { moduleId: this.self.moduleId })
  }
}
