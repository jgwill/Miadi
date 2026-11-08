/**
 * The sender — fire-and-forget UDP toward a host and destination port. No
 * acknowledgment exists and none is pretended; socket errors surface to the
 * caller, never swallowed.
 */

import { createSocket, type Socket } from "node:dgram"
import { encodeMessage, type OscValue } from "./message.js"

export interface OscSenderOptions {
  host: string
  /** The DESTINATION port — where the listener binds (6448 in the practice). */
  port: number
  /**
   * Socket-level errors (as opposed to per-send callback errors, which reject
   * the send). Without a handler they are recorded and readable via
   * lastSocketError(); they never crash the process.
   */
  onError?: (error: Error) => void
}

export class OscSender {
  readonly host: string
  readonly port: number
  private socket: Socket | null
  private socketError: Error | null = null

  constructor(options: OscSenderOptions) {
    this.host = options.host
    this.port = options.port
    this.socket = createSocket("udp4")
    // A UDP send error also lands on the socket; without a handler it would
    // crash the process instead of rejecting the send that caused it. It is
    // kept, and surfaced through onError, never swallowed.
    this.socket.on("error", (error) => {
      this.socketError = error
      options.onError?.(error)
    })
  }

  /** The most recent socket-level error, or null. */
  lastSocketError(): Error | null {
    return this.socketError
  }

  send(
    address: string,
    values: readonly OscValue[],
    types?: string,
  ): Promise<void> {
    const socket = this.socket
    if (socket === null) {
      return Promise.reject(new Error("OscSender is closed"))
    }
    const data = encodeMessage(address, values, types)
    return new Promise((resolve, reject) => {
      socket.send(data, this.port, this.host, (error) =>
        error ? reject(error) : resolve(),
      )
    })
  }

  /** Idempotent. */
  close(): void {
    if (this.socket !== null) {
      this.socket.close()
      this.socket = null
    }
  }
}
