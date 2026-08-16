/**
 * `termux-motion-send` — the MotionSender succession in one command: sensors
 * cast by role, frames conducted at a chosen tempo toward a Wekinator, the
 * score kept as a corpus-compatible take, and an honest summary at stop.
 *
 * Environment defaults (the Miadi naming law):
 *   MIADI_MOVEMENT_OSC_HOST · MIADI_MOVEMENT_OSC_PORT · MIADI_MOVEMENT_FPS
 */

import path from "node:path"
import {
  Conductor,
  ScoreRecorder,
  WekinatorSink,
  LiveTap,
  takeFilename,
  WEKINATOR_INPUT_PORT,
  type MovementSink,
} from "@miadi/movement-conductor"
import { castRoles, type CastingOverrides } from "./discover.js"
import { defaultRunner, listSensors, TermuxSensorSource } from "./source.js"

export interface CliOptions {
  host?: string
  port: number
  fps: number
  /** A path, or `true` for a TLID-named score in the working directory. */
  record?: string | true
  durationSeconds?: number
  list: boolean
  help: boolean
  overrides: CastingOverrides
  delayMs?: number
  binary?: string
}

export const USAGE = `termux-motion-send — movement OSC toward a Wekinator, from a Termux phone

  --host <host>          OSC target (default $MIADI_MOVEMENT_OSC_HOST)
  --port <port>          destination port (default $MIADI_MOVEMENT_OSC_PORT or ${WEKINATOR_INPUT_PORT})
  --fps <n>              conducting tempo (default $MIADI_MOVEMENT_FPS or 10)
  --record [path]        keep the score (default name: <TLID>.jsonl in cwd)
  --duration <seconds>   stop by itself after this long
  --accel|--rotation|--attitude <sensor>   cast a role explicitly
  --delay <ms>           bridge read delay (default: half a beat, >= 20ms)
  --list                 print the discovered casting and exit
  --help                 this text

With no --host, performs to the score alone (offline practice).`

export function parseArgs(
  argv: readonly string[],
  env: NodeJS.ProcessEnv = process.env,
): CliOptions {
  const options: CliOptions = {
    host: env.MIADI_MOVEMENT_OSC_HOST,
    port: Number(env.MIADI_MOVEMENT_OSC_PORT ?? WEKINATOR_INPUT_PORT),
    fps: Number(env.MIADI_MOVEMENT_FPS ?? 10),
    list: false,
    help: false,
    overrides: {},
  }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    const next = (): string => {
      i += 1
      if (i >= argv.length) throw new Error(`${arg} needs a value`)
      return argv[i]
    }
    if (arg === "--host") options.host = next()
    else if (arg === "--port") options.port = Number(next())
    else if (arg === "--fps") options.fps = Number(next())
    else if (arg === "--duration") options.durationSeconds = Number(next())
    else if (arg === "--delay") options.delayMs = Number(next())
    else if (arg === "--accel") options.overrides.acceleration = next()
    else if (arg === "--rotation") options.overrides.rotation = next()
    else if (arg === "--attitude") options.overrides.attitude = next()
    else if (arg === "--binary") options.binary = next()
    else if (arg === "--list") options.list = true
    else if (arg === "--help" || arg === "-h") options.help = true
    else if (arg === "--record") {
      const peek = argv[i + 1]
      if (peek !== undefined && !peek.startsWith("-")) {
        options.record = next()
      } else {
        options.record = true
      }
    } else throw new Error(`unknown flag: ${arg}`)
  }
  if (!Number.isFinite(options.port)) throw new Error("port must be a number")
  if (!Number.isFinite(options.fps) || options.fps <= 0) {
    throw new Error("fps must be a positive number")
  }
  if (
    options.durationSeconds !== undefined &&
    (!Number.isFinite(options.durationSeconds) || options.durationSeconds <= 0)
  ) {
    throw new Error("duration must be a positive number of seconds")
  }
  if (
    options.delayMs !== undefined &&
    (!Number.isFinite(options.delayMs) || options.delayMs <= 0)
  ) {
    throw new Error("delay must be a positive number of milliseconds")
  }
  return options
}

export async function run(
  argv: readonly string[],
  env: NodeJS.ProcessEnv = process.env,
): Promise<number> {
  let options: CliOptions
  try {
    options = parseArgs(argv, env)
  } catch (error) {
    console.error(String(error instanceof Error ? error.message : error))
    console.error(USAGE)
    return 1
  }
  if (options.help) {
    console.log(USAGE)
    return 0
  }
  try {
    const binary = options.binary ?? "termux-sensor"
    if (options.list) {
      const sensors = await listSensors(defaultRunner(binary))
      const casting = castRoles(sensors, options.overrides)
      console.log(JSON.stringify({ sensors, casting }, null, 2))
      return 0
    }
    if (options.host === undefined && options.record === undefined) {
      console.error("nothing to perform to: give --host, --record, or both")
      console.error(USAGE)
      return 1
    }

    // Cast BEFORE anything opens, so the casting can be printed, handed to
    // the source, and written into the score's sidecar — a raw-accelerometer
    // take must carry its own honesty (B8, review 2026-08-16).
    const casting = castRoles(
      await listSensors(defaultRunner(binary)),
      options.overrides,
    )
    const source = new TermuxSensorSource({
      delayMs:
        options.delayMs ?? Math.max(20, Math.round(1000 / options.fps / 2)),
      casting,
      binary: options.binary,
    })

    let conducted = 0
    const sinks: MovementSink[] = [new LiveTap(() => (conducted += 1), "count")]
    if (options.host !== undefined) {
      sinks.push(
        new WekinatorSink({
          host: options.host,
          port: options.port,
          onError: (error) => console.error(`wire: ${error.message}`),
        }),
      )
    }
    let recorder: ScoreRecorder | null = null
    if (options.record !== undefined) {
      const filepath =
        options.record === true
          ? path.resolve(takeFilename(new Date(), "jsonl"))
          : path.resolve(options.record)
      recorder = new ScoreRecorder({
        filepath,
        meta: {
          host: options.host,
          port: options.host !== undefined ? options.port : undefined,
          requestedDurationSeconds: options.durationSeconds,
          casting,
        },
        onError: (error) => console.error(`score: ${error.message}`),
      })
      sinks.push(recorder)
    }

    const conductor = new Conductor({
      source,
      sinks,
      fps: options.fps,
      onError: (error) => console.error(`performance: ${error.message}`),
    })
    await conductor.start()
    console.error(
      JSON.stringify({
        casting,
        target:
          options.host !== undefined
            ? { host: options.host, port: options.port }
            : null,
        fps: options.fps,
        score: recorder?.filepath ?? null,
      }),
    )

    await new Promise<void>((resolve) => {
      let settled = false
      const finish = (): void => {
        if (!settled) {
          settled = true
          resolve()
        }
      }
      process.once("SIGINT", () => {
        // The first interrupt begins finalization; say what a second costs
        // while the sidecar is still being written.
        process.once("SIGINT", () =>
          console.error(
            "finalizing the score — a second interrupt abandons it unwritten",
          ),
        )
        finish()
      })
      process.once("SIGTERM", finish)
      if (options.durationSeconds !== undefined) {
        setTimeout(finish, options.durationSeconds * 1000)
      }
    })

    await conductor.stop()
    const summary = recorder?.summary()
    if (summary !== null && summary !== undefined) {
      console.log(JSON.stringify(summary, null, 2))
    } else {
      console.log(JSON.stringify({ conducted }))
    }
    // The donor's honesty: a performance nobody heard exits 2.
    return conducted === 0 ? 2 : 0
  } catch (error) {
    // A field tool fails with a sentence, not an unhandled-rejection trace.
    console.error(String(error instanceof Error ? error.message : error))
    return 1
  }
}
