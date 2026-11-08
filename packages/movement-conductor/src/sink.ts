/**
 * The listeners — everyone who hears a conducted frame. Opening prepares the
 * listener; hearing is synchronous and must never slow the performance;
 * closing finalizes whatever the listener keeps.
 */

import { OscSender } from "@miadi/osc"
import {
  WEK_INPUTS_ADDRESS,
  WEKINATOR_INPUT_PORT,
  type MovementFrame,
} from "./frame.js"

export interface MovementSink {
  readonly name: string
  open(): Promise<void>
  hear(frame: MovementFrame): void
  close(): Promise<void>
}

export interface WekinatorSinkOptions {
  host: string
  /** The DESTINATION port the machine-listener bound. Default 6448. */
  port?: number
  /** Default `/wek/inputs`. */
  address?: string
  /** Wire errors surface here; they never interrupt the performance. */
  onError?: (error: Error) => void
}

/** Sends each conducted frame as float32 channels toward the machine-listener. */
export class WekinatorSink implements MovementSink {
  readonly name = "wekinator"
  private readonly options: WekinatorSinkOptions
  private sender: OscSender | null = null

  constructor(options: WekinatorSinkOptions) {
    this.options = options
  }

  open(): Promise<void> {
    this.sender = new OscSender({
      host: this.options.host,
      port: this.options.port ?? WEKINATOR_INPUT_PORT,
    })
    return Promise.resolve()
  }

  hear(frame: MovementFrame): void {
    const sender = this.sender
    if (sender === null) return
    sender
      .send(this.options.address ?? WEK_INPUTS_ADDRESS, frame.values)
      .catch((error) => this.options.onError?.(error as Error))
  }

  close(): Promise<void> {
    this.sender?.close()
    this.sender = null
    return Promise.resolve()
  }
}

/** A callback per conducted frame — for meters and UIs. */
export class LiveTap implements MovementSink {
  readonly name: string
  private readonly listener: (frame: MovementFrame) => void

  constructor(listener: (frame: MovementFrame) => void, name = "live-tap") {
    this.listener = listener
    this.name = name
  }

  open(): Promise<void> {
    return Promise.resolve()
  }

  hear(frame: MovementFrame): void {
    this.listener(frame)
  }

  close(): Promise<void> {
    return Promise.resolve()
  }
}
