/**
 * A2A v2 Module
 *
 * Base class for any agent participating in the coordination layer.
 * A Module declares its address (moduleId + layer) and registers typed
 * handlers for the interfaces it serves. The runtime loop polls inbox
 * and dispatches to handlers — no Redis or broker code in module logic.
 */

import type {
  InterfaceId,
  RequestOf,
  ResponseOf,
  Layer,
  ModuleId,
} from "@miadi/a2a-contracts"
import { A2ACoordinator, type TypedEnvelope } from "./coordinator"

export type Handler<I extends InterfaceId> = (
  payload: RequestOf<I>,
  envelope: TypedEnvelope<I, RequestOf<I>>,
  ctx: HandlerContext,
) => Promise<HandlerResult<I>>

export interface HandlerContext {
  coordinator: A2ACoordinator
  moduleId: ModuleId
  layer: Layer
}

export type HandlerResult<I extends InterfaceId> =
  | { kind: "reply"; iface: I; payload: ResponseOf<I> }
  | { kind: "reply-as"; iface: InterfaceId; payload: unknown }
  | { kind: "ignore" }

export interface ModuleOptions {
  moduleId: ModuleId
  layer: Layer
  handlers: Partial<{ [I in InterfaceId]: Handler<I> }>
  /** Polling interval in ms. Default 250. */
  pollIntervalMs?: number
  /** Optional error hook called when a handler throws. */
  onError?: (err: unknown, envelope: TypedEnvelope<InterfaceId, unknown>) => void
}

/**
 * Runtime for a single module. Call `start()` to begin polling and
 * dispatching; `stop()` to halt.
 */
export class A2AModule {
  readonly coordinator: A2ACoordinator
  private timer: ReturnType<typeof setInterval> | null = null
  private polling = false

  constructor(private readonly opts: ModuleOptions) {
    this.coordinator = new A2ACoordinator({
      moduleId: opts.moduleId,
      layer: opts.layer,
    })
  }

  get moduleId(): ModuleId { return this.opts.moduleId }
  get layer(): Layer       { return this.opts.layer }

  start(): void {
    if (this.timer) return
    const interval = this.opts.pollIntervalMs ?? 250
    this.timer = setInterval(() => { void this.tick() }, interval)
  }

  stop(): void {
    if (!this.timer) return
    clearInterval(this.timer)
    this.timer = null
  }

  /**
   * Run a single dispatch tick. Safe to call manually (e.g. from a request
   * handler in serverless environments where setInterval is wrong).
   */
  async tick(): Promise<number> {
    if (this.polling) return 0
    this.polling = true
    let handled = 0
    try {
      const envelopes = await this.coordinator.inbox()
      for (const env of envelopes) {
        const handler = (this.opts.handlers as Record<string, Handler<InterfaceId> | undefined>)[env.interfaceId]
        if (!handler) continue
        try {
          const ctx: HandlerContext = {
            coordinator: this.coordinator,
            moduleId: this.moduleId,
            layer: this.layer,
          }
          const result = await handler(
            env.payload as RequestOf<InterfaceId>,
            env as TypedEnvelope<InterfaceId, RequestOf<InterfaceId>>,
            ctx,
          )
          if (result.kind === "reply") {
            await this.coordinator.reply(result.iface, env, result.payload)
          } else if (result.kind === "reply-as") {
            await this.coordinator.send(
              result.iface,
              { moduleId: env.from, layer: env.sourceLayer },
              result.payload as RequestOf<InterfaceId>,
              { sessionId: env.sessionId, traceId: env.traceId, inReplyTo: env.messageId },
            )
          }
          await this.coordinator.ack(env)
          handled++
        } catch (err) {
          this.opts.onError?.(err, env)
        }
      }
    } finally {
      this.polling = false
    }
    return handled
  }
}
