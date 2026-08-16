/**
 * Frames arriving over the wire — what the Episode 083 listening host was.
 * Wraps an OSC listener; every packet whose values are all numeric becomes a
 * frame carrying its full wire truth (sender, bytes, address, types), so a
 * score recorded from this source is byte-honest about where it came from.
 */

import { OscListener } from "@miadi/osc"
import type { MovementFrame } from "./frame.js"
import type { MovementSource } from "./source.js"

export interface OscListenerSourceOptions {
  /** The DESTINATION port to bind (the practice's: 6448); 0 for ephemeral. */
  port: number
  host?: string
  /** Only hear this OSC address; default: every address. */
  address?: string
  name?: string
}

export class OscListenerSource implements MovementSource {
  readonly name: string
  private readonly options: OscListenerSourceOptions
  private listener: OscListener | null = null
  private bound: { host: string; port: number } | null = null

  constructor(options: OscListenerSourceOptions) {
    this.options = options
    this.name = options.name ?? `osc:${options.port}`
  }

  /** The actually-bound endpoint — present only after start(). */
  boundEndpoint(): { host: string; port: number } | null {
    return this.bound
  }

  async start(
    onFrame: (frame: MovementFrame) => void,
    onError?: (error: Error) => void,
  ): Promise<void> {
    const filter = this.options.address
    this.listener = new OscListener({
      port: this.options.port,
      host: this.options.host,
      onPacket: (packet) => {
        try {
          const { message } = packet
          if (filter !== undefined && message.address !== filter) return
          if (message.values.length === 0) return
          if (!message.values.every((v) => typeof v === "number")) return
          onFrame({
            values: message.values as number[],
            at: new Date(packet.wall_time),
            sender: packet.sender,
            bytes: packet.bytes,
            address: message.address ?? undefined,
            types: message.types,
          })
        } catch (error) {
          onError?.(error as Error)
        }
      },
    })
    this.bound = await this.listener.start()
  }

  async stop(): Promise<void> {
    const listener = this.listener
    this.listener = null
    this.bound = null
    if (listener !== null) await listener.close()
  }
}
