/**
 * Frames arriving over the wire — what the Episode 083 listening host was.
 * Wraps an OSC listener; every packet whose values are all numeric becomes a
 * frame carrying its full wire truth (sender, bytes, address, types), so a
 * score recorded from this source is byte-honest about where it came from.
 */

import { OscListener } from "@miadi/osc"
import { CHANNEL_COUNT, type MovementFrame } from "./frame.js"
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
  private droppedCount = 0

  constructor(options: OscListenerSourceOptions) {
    this.options = options
    this.name = options.name ?? `osc:${options.port}`
  }

  /** The actually-bound endpoint — present only after start(). */
  boundEndpoint(): { host: string; port: number } | null {
    return this.bound
  }

  /** Packets heard on the port that could not become frames. */
  dropped(): number {
    return this.droppedCount
  }

  async start(
    onFrame: (frame: MovementFrame) => void,
    onError?: (error: Error) => void,
  ): Promise<void> {
    const filter = this.options.address
    this.listener = new OscListener({
      port: this.options.port,
      host: this.options.host,
      onError,
      onPacket: (packet) => {
        try {
          const { message } = packet
          // A frameless packet is DROPPED, never silent: counted and named
          // through onError. Twenty bundles in a ten-minute walk must read as
          // twenty rejections, not as an empty file (B1, review 2026-08-16).
          const drop = (reason: string): void => {
            this.droppedCount += 1
            onError?.(
              new Error(
                `packet dropped (${reason}) from ${packet.sender.host}:${packet.sender.port}`,
              ),
            )
          }
          if (message.parse_error !== undefined && message.values.length === 0) {
            // Wholly unreadable: a bundle, foreign bytes, a truncated head.
            drop(message.parse_error)
            return
          }
          if (filter !== undefined && message.address !== filter) {
            // A readable message on another address is traffic, not a defect.
            return
          }
          if (
            message.values.length === 0 ||
            !message.values.every((v) => typeof v === "number")
          ) {
            drop(message.parse_error ?? "no_numeric_values")
            return
          }
          // The contract: a frame is always at least nine wide — a truncated
          // datagram is padded, and its parse_error travels with it into the
          // score instead of vanishing at this seam (B6). `types` keeps what
          // actually arrived, so the line remains reconstructible.
          const values = (message.values as number[]).slice()
          while (values.length < CHANNEL_COUNT) values.push(0)
          onFrame({
            values,
            at: new Date(packet.wall_time),
            sender: packet.sender,
            bytes: packet.bytes,
            address: message.address ?? undefined,
            types: message.types,
            ...(message.parse_error !== undefined
              ? { parse_error: message.parse_error }
              : {}),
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
