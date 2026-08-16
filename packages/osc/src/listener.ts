/**
 * The listener — binds a destination port and yields every datagram with its
 * wire truth: the decoded message (or partial + parse error), the sender's
 * observed source endpoint, byte length, and the receive instant.
 *
 * The port lesson, kept from Episode 083b: the port a listener binds is the
 * DESTINATION port; the sender's UDP SOURCE port is ephemeral and merely
 * observed. They are named distinctly everywhere they appear.
 */

import { createSocket, type Socket } from "node:dgram"
import { decodeMessage, type DecodedMessage } from "./message.js"

export interface ReceivedPacket {
  message: DecodedMessage
  /** The observed source endpoint — NOT the port this listener bound. */
  sender: { host: string; port: number }
  bytes: number
  /** Seconds since the listener started (monotonic). */
  t: number
  /** ISO 8601 UTC receive instant. */
  wall_time: string
}

export interface OscListenerOptions {
  /** The destination port to bind; 0 asks the OS for an ephemeral one. */
  port: number
  /** Default: all interfaces. */
  host?: string
  onPacket: (packet: ReceivedPacket) => void
}

export class OscListener {
  private socket: Socket | null = null
  private readonly options: OscListenerOptions
  private startedAt: bigint | null = null

  constructor(options: OscListenerOptions) {
    this.options = options
  }

  /** Resolves with the actually-bound endpoint once packets can arrive. */
  start(): Promise<{ host: string; port: number }> {
    if (this.socket !== null) {
      return Promise.reject(new Error("OscListener already started"))
    }
    const socket = createSocket("udp4")
    this.socket = socket
    socket.on("message", (data, rinfo) => {
      const now = process.hrtime.bigint()
      this.options.onPacket({
        message: decodeMessage(data),
        sender: { host: rinfo.address, port: rinfo.port },
        bytes: data.length,
        t:
          this.startedAt === null
            ? 0
            : Number(now - this.startedAt) / 1_000_000_000,
        wall_time: new Date().toISOString(),
      })
    })
    return new Promise((resolve, reject) => {
      socket.once("error", reject)
      socket.bind(this.options.port, this.options.host ?? "0.0.0.0", () => {
        this.startedAt = process.hrtime.bigint()
        const bound = socket.address()
        resolve({ host: bound.address, port: bound.port })
      })
    })
  }

  /** Stops delivery and releases the port. Idempotent. */
  close(): Promise<void> {
    const socket = this.socket
    if (socket === null) return Promise.resolve()
    this.socket = null
    return new Promise((resolve) => socket.close(() => resolve()))
  }
}
