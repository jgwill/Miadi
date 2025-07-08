import { appendFileSync } from "fs"

// Enable tracing when env TRACE_MODE=1 (or "true")
const ENABLED = ["1", "true", "yes"].includes(String(process.env.TRACE_MODE).toLowerCase())
const LOG_PATH = process.env.TRACE_LOG_PATH || "/tmp/miadi_trace.log"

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