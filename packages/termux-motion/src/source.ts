/**
 * The Android body as a MovementSource — spawns the Termux:API sensor bridge,
 * reads its measured dialect (see object-stream.ts), holds each role's last
 * reading, and emits one merged frame per bridge cycle, normalized into the
 * nine-channel contract:
 *
 *   acceleration  m/s² → g   (÷ 9.80665, so Android scores sit beside the
 *                             iOS-era corpus in one unit)
 *   rotation      rad/s, passed through
 *   attitude      degrees → radians, device order [azimuth, pitch, roll]
 *                 reordered into channels [roll, pitch, azimuth]
 *
 * A bridge process that dies mid-performance surfaces as an error — a silent
 * stage exit is the one thing this source never does (the 2026-07-19 lesson:
 * a 600-second window with 111 seconds of signal must be knowable).
 */

import { spawn as nodeSpawn } from "node:child_process"
import {
  frameFrom,
  type FrameBacking,
  type MovementFrame,
  type MovementSource,
} from "@miadi/movement-conductor"
import {
  castRoles,
  sensorNames,
  type CastingOverrides,
  type SensorCasting,
} from "./discover.js"
import { createObjectAssembler } from "./object-stream.js"

export const STANDARD_GRAVITY = 9.80665

const DEG_TO_RAD = Math.PI / 180

/** Runs the bridge binary once and resolves its stdout — discovery, cleanup. */
export type BridgeRunner = (args: string[]) => Promise<string>

export function defaultRunner(binary: string): BridgeRunner {
  return (args) =>
    new Promise((resolve, reject) => {
      const child = nodeSpawn(binary, args)
      let out = ""
      let err = ""
      child.stdout.on("data", (chunk: Buffer) => (out += chunk.toString()))
      child.stderr.on("data", (chunk: Buffer) => (err += chunk.toString()))
      child.on("error", reject)
      child.on("exit", (code) =>
        code === 0
          ? resolve(out)
          : reject(new Error(`${binary} ${args.join(" ")} exited ${code}: ${err.trim()}`)),
      )
    })
}

/** Ask the bridge for the device's sensor list. */
export async function listSensors(runner: BridgeRunner): Promise<string[]> {
  const raw = await runner(["-l"])
  const parsed = JSON.parse(raw) as { sensors?: unknown }
  if (!Array.isArray(parsed.sensors)) {
    throw new Error("sensor list did not carry a sensors array")
  }
  return parsed.sensors.filter((s): s is string => typeof s === "string")
}

export interface TermuxSensorSourceOptions {
  /** Milliseconds between bridge reads. Default 100. */
  delayMs?: number
  /** Skip discovery and use exactly this casting. */
  casting?: SensorCasting
  /** Per-role sensor-name overrides applied during discovery. */
  overrides?: CastingOverrides
  /** The bridge binary. Default `termux-sensor`. */
  binary?: string
  /** Injectable spawner, for tests. */
  spawner?: typeof nodeSpawn
  /** Injectable one-shot runner (discovery, cleanup), for tests. */
  runner?: BridgeRunner
}

export class TermuxSensorSource implements MovementSource {
  readonly name = "termux-sensor"
  private readonly options: TermuxSensorSourceOptions
  private readonly binary: string
  private readonly runner: BridgeRunner
  private child: ReturnType<typeof nodeSpawn> | null = null
  private stopping = false
  private castingUsed: SensorCasting | null = null

  constructor(options: TermuxSensorSourceOptions = {}) {
    this.options = options
    this.binary = options.binary ?? "termux-sensor"
    this.runner = options.runner ?? defaultRunner(this.binary)
  }

  /** The casting in effect — present only after start(). */
  casting(): SensorCasting | null {
    return this.castingUsed
  }

  async start(
    onFrame: (frame: MovementFrame) => void,
    onError?: (error: Error) => void,
  ): Promise<void> {
    if (this.child !== null) throw new Error("TermuxSensorSource already started")
    const casting =
      this.options.casting ??
      castRoles(await listSensors(this.runner), this.options.overrides)
    const names = sensorNames(casting)
    if (names.length === 0) {
      throw new Error("no motion sensors could be cast on this device")
    }
    this.castingUsed = casting

    const backing: FrameBacking = {}
    if (casting.acceleration) backing.acceleration = casting.acceleration.sensor
    if (casting.rotation) backing.rotation = casting.rotation.sensor
    if (casting.attitude) backing.attitude = casting.attitude.sensor

    const last: {
      acceleration: number[] | null
      rotation: number[] | null
      attitude: number[] | null
    } = { acceleration: null, rotation: null, attitude: null }

    const values = (
      object: Record<string, unknown>,
      sensor: string | undefined,
    ): number[] | null => {
      if (sensor === undefined) return null
      const entry = object[sensor] as { values?: unknown } | undefined
      if (entry === undefined || !Array.isArray(entry.values)) return null
      const nums = entry.values.filter((v): v is number => typeof v === "number")
      return nums.length > 0 ? nums : null
    }

    const triple = (source: number[] | null): number[] => {
      const out = [0, 0, 0]
      if (source !== null) {
        for (let i = 0; i < 3 && i < source.length; i++) out[i] = source[i]
      }
      return out
    }

    const assembler = createObjectAssembler((object) => {
      if (Object.keys(object).length === 0) return // warm-up cycle
      let heard = false
      const accel = values(object, casting.acceleration?.sensor)
      if (accel !== null) {
        last.acceleration = accel
        heard = true
      }
      const rotation = values(object, casting.rotation?.sensor)
      if (rotation !== null) {
        last.rotation = rotation
        heard = true
      }
      const attitude = values(object, casting.attitude?.sensor)
      if (attitude !== null) {
        last.attitude = attitude
        heard = true
      }
      if (!heard) return
      const [ax, ay, az] = triple(last.acceleration)
      const [rx, ry, rz] = triple(last.rotation)
      // Device attitude order is [azimuth, pitch, roll] in degrees; the frame
      // contract wants [roll, pitch, azimuth] in radians.
      const [azimuth, pitch, roll] = triple(last.attitude)
      onFrame(
        frameFrom(
          [
            ax / STANDARD_GRAVITY,
            ay / STANDARD_GRAVITY,
            az / STANDARD_GRAVITY,
            rx,
            ry,
            rz,
            roll * DEG_TO_RAD,
            pitch * DEG_TO_RAD,
            azimuth * DEG_TO_RAD,
          ],
          new Date(),
          backing,
        ),
      )
    })

    const spawner = this.options.spawner ?? nodeSpawn
    const child = spawner(this.binary, [
      "-s",
      names.join(","),
      "-d",
      String(this.options.delayMs ?? 100),
    ])
    this.child = child

    let stderrTail = ""
    child.stdout?.on("data", (chunk: Buffer) => assembler.feed(chunk.toString()))
    child.stderr?.on("data", (chunk: Buffer) => {
      stderrTail = (stderrTail + chunk.toString()).slice(-2000)
    })
    child.on("exit", (code) => {
      if (!this.stopping) {
        onError?.(
          new Error(
            `sensor bridge exited mid-performance (code ${code}): ${stderrTail.trim()}`,
          ),
        )
      }
    })

    await new Promise<void>((resolve, reject) => {
      child.once("spawn", () => resolve())
      child.once("error", (error) => reject(error))
    })
  }

  async stop(): Promise<void> {
    const child = this.child
    this.child = null
    if (child === null) return
    this.stopping = true
    const exited = new Promise<void>((resolve) => {
      if (child.exitCode !== null) resolve()
      else child.once("exit", () => resolve())
    })
    child.kill("SIGTERM")
    await Promise.race([
      exited,
      new Promise<void>((resolve) =>
        setTimeout(() => {
          child.kill("SIGKILL")
          resolve()
        }, 2000),
      ),
    ])
    // Release the device's sensors; harmless when nothing is held.
    await this.runner(["-c"]).catch(() => {})
    this.stopping = false
  }
}
