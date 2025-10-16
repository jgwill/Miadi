import { appendFileSync, mkdirSync, existsSync } from "fs"
import path from "path"

// Tracing is ON by default. Disable by setting TRACE_MODE=0 / false / no
const DISABLED_MARKERS = ["0", "false", "no"]
const ENABLED = !DISABLED_MARKERS.includes(String(process.env.TRACE_MODE ?? "").toLowerCase())

// Resolve log file location
const DEFAULT_LOG_PATH = "/src/logs.miadi.log"
const LOG_PATH_ENV = process.env.TRACE_LOG_PATH
const LOG_PATH = LOG_PATH_ENV && LOG_PATH_ENV.trim() !== "" ? LOG_PATH_ENV : DEFAULT_LOG_PATH

// Ensure parent dir exists when tracing enabled
if (ENABLED) {
  try {
    const dir = path.dirname(LOG_PATH)
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true })
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error("Tracer: could not ensure log directory", e)
  }
}

/**
 * Append structured JSON line to trace log if tracing enabled.
 * @param label short label for event
 * @param data  any serialisable payload (kept small!)
 */
export function trace(label: string, data?: any) {
  if (!ENABLED) return
  try {
    const entry = {
      ts: new Date().toISOString(),
      label,
      data,
    }
    appendFileSync(LOG_PATH, JSON.stringify(entry) + "\n", { encoding: "utf8" })
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("Trace write error", err)
  }
} 