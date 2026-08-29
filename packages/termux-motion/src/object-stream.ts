/**
 * The bridge's dialect, as measured on ilex 2026-08-15: `termux-sensor`
 * streams PRETTY-PRINTED JSON objects — not JSONL — one per read cycle, the
 * first possibly an empty `{}` (sensors still warming), numbers possibly in
 * E-notation. Reading requires brace-balanced accumulation, string-aware so
 * a `{` inside a sensor name can never unbalance it.
 */

export interface ObjectAssembler {
  /** Feed a chunk of stream text; complete objects fire the callback. */
  feed(chunk: string): void
}

export function createObjectAssembler(
  onObject: (object: Record<string, unknown>) => void,
  onInvalid?: (text: string, error: Error) => void,
): ObjectAssembler {
  let buffer = ""
  let depth = 0
  let inString = false
  let escaped = false
  let started = false

  return {
    feed(chunk: string): void {
      for (const char of chunk) {
        if (!started) {
          if (char !== "{") continue
          started = true
          depth = 1
          buffer = "{"
          continue
        }
        buffer += char
        if (inString) {
          if (escaped) escaped = false
          else if (char === "\\") escaped = true
          else if (char === '"') inString = false
          continue
        }
        if (char === '"') inString = true
        else if (char === "{") depth += 1
        else if (char === "}") {
          depth -= 1
          if (depth === 0) {
            const text = buffer
            buffer = ""
            started = false
            try {
              onObject(JSON.parse(text) as Record<string, unknown>)
            } catch (error) {
              onInvalid?.(text, error as Error)
            }
          }
        }
      }
    },
  }
}
