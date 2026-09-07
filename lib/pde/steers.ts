/**
 * PDE steer artifacts — reads `steers/<YYMMDDHHMMSS>.md` written by `miaco steer`.
 *
 * A steer is a non-interactive prompt sent into an existing PDE engine session.
 * `miaco` persists one markdown file per steer (see miaco `src/commands/steer.ts`
 * → `persistSteerArtifact`) with this exact shape:
 *
 *     # PDE Steer
 *
 *     - Engine: codex (gpt-5.5)
 *     - Session ID: 019dd53e-aee5-7be2-adfe-7ce7a8e78127
 *     - Timestamp: 2026-04-28T19:51:54.124Z
 *
 *     ## Prompt
 *
 *     ```text
 *     <the prompt>
 *     ```
 *
 *     ## Response
 *
 *     <the engine's answer>
 *
 * The parser is tolerant: every field is optional and missing ones fall back to
 * the filename or to empty strings, because these files are hand-editable and
 * older miaco versions wrote fewer headers. `parseSteerMarkdown` is pure so a
 * plain node test can exercise it (tests/pde-steers.test.mjs).
 *
 * Ref: jgwill/Miadi — /api/pde/<uuid> surfaces the steers timeline in /pde/workbench.
 */

import fs from "fs"
import path from "path"
import type { PdeSteerRef } from "@/lib/pde-types"

/** `miaco steer` names files `<YYMMDDHHMMSS>.md` (local time at write). */
const STEER_FILE_RE = /^(\d{12})\.md$/

/** Largest steer body kept in the API response; longer ones are truncated. */
export const STEER_MAX_BYTES = 64 * 1024

/** `YYMMDDHHMMSS` → ISO 8601. Returns null when the name is not that shape. */
export function timestampFromSteerName(name: string): string | null {
  const m = STEER_FILE_RE.exec(name)
  if (!m) return null
  const d = m[1]
  const [yy, mo, dd, hh, mi, ss] = [
    d.slice(0, 2), d.slice(2, 4), d.slice(4, 6), d.slice(6, 8), d.slice(8, 10), d.slice(10, 12),
  ]
  // miaco writes local time; without an offset in the name, read it back as UTC
  // so the ordering stays right even when the `- Timestamp:` header is absent.
  return `20${yy}-${mo}-${dd}T${hh}:${mi}:${ss}.000Z`
}

function headerValue(text: string, label: string): string | null {
  const re = new RegExp(`^-\\s*${label}:\\s*(.+)$`, "im")
  const m = re.exec(text)
  const value = m?.[1]?.trim()
  return value ? value : null
}

/** `codex (gpt-5.5)` → engine + model; `codex` → engine only. */
function splitEngine(raw: string | null): { engine: string; model: string | null } {
  if (!raw) return { engine: "", model: null }
  const m = /^(.*?)\s*\(([^)]*)\)\s*$/.exec(raw)
  if (!m) return { engine: raw.trim(), model: null }
  return { engine: m[1].trim(), model: m[2].trim() || null }
}

/**
 * The body of `## <heading>`.
 *
 * `toEnd` says where it stops, and the two callers differ on purpose. `##
 * Response` is the last section miaco writes and engine answers routinely
 * contain their own `##` headings, so the response runs to end of file. `##
 * Prompt` stops at the next heading, but only one found outside a code fence —
 * the prompt is fenced and often quotes headings of its own.
 */
function section(text: string, heading: string, toEnd = false): string {
  const re = new RegExp(`^##\\s+${heading}\\s*$`, "im")
  const m = re.exec(text)
  if (!m) return ""
  const rest = text.slice(m.index + m[0].length)
  if (toEnd) return rest.trim()

  const body: string[] = []
  let fenced = false
  for (const line of rest.split("\n")) {
    if (/^\s*```/.test(line)) fenced = !fenced
    else if (!fenced && /^##\s+/.test(line)) break
    body.push(line)
  }
  return body.join("\n").trim()
}

/** Strip one fenced block (``` or ```text) wrapping the whole value. */
function unfence(body: string): string {
  const m = /^```[^\n]*\n([\s\S]*?)\n?```$/.exec(body.trim())
  return m ? m[1].trim() : body.trim()
}

/**
 * Parse one steer markdown file. `name` is the basename, used for the timestamp
 * fallback; `text` is the file content.
 */
export function parseSteerMarkdown(
  name: string,
  text: string,
): { ts: string; engine: string; model: string | null; sessionId: string | null; prompt: string; response: string } {
  const ts = headerValue(text, "Timestamp") ?? timestampFromSteerName(name) ?? ""
  const { engine, model } = splitEngine(headerValue(text, "Engine"))
  return {
    ts,
    engine,
    model,
    sessionId: headerValue(text, "Session ID"),
    prompt: unfence(section(text, "Prompt")),
    response: section(text, "Response", true),
  }
}

function truncate(value: string, max: number): { text: string; truncated: boolean } {
  if (Buffer.byteLength(value, "utf-8") <= max) return { text: value, truncated: false }
  return { text: Buffer.from(value, "utf-8").subarray(0, max).toString("utf-8"), truncated: true }
}

/**
 * Read the `steers/` folder of one PDE, oldest first (the order they were sent).
 * Never throws: an unreadable folder or file is warned and skipped, and a PDE
 * with no `steers/` folder answers with an empty array.
 */
export async function readSteers(folderPath: string): Promise<PdeSteerRef[]> {
  const dir = path.join(folderPath, "steers")
  let entries: fs.Dirent[]
  try {
    entries = await fs.promises.readdir(dir, { withFileTypes: true })
  } catch {
    return [] // no steers/ folder is the normal case, not an error
  }

  const steers: PdeSteerRef[] = []
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".md")) continue
    const file = path.join(dir, entry.name)
    try {
      const stat = await fs.promises.stat(file)
      const raw = await fs.promises.readFile(file, "utf-8")
      const parsed = parseSteerMarkdown(entry.name, raw)
      const prompt = truncate(parsed.prompt, STEER_MAX_BYTES)
      const response = truncate(parsed.response, STEER_MAX_BYTES)
      steers.push({
        name: entry.name,
        path: file,
        ts: parsed.ts || new Date(stat.mtimeMs).toISOString(),
        engine: parsed.engine,
        model: parsed.model,
        sessionId: parsed.sessionId,
        prompt: prompt.text,
        response: response.text,
        truncated: prompt.truncated || response.truncated,
        size_bytes: stat.size,
      })
    } catch (e) {
      console.warn(`[pde/steers] cannot read ${file}: ${String(e)}`)
    }
  }

  steers.sort((a, b) => (a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : a.name.localeCompare(b.name)))
  return steers
}

/** Cheap count for list views: how many steer files this PDE folder holds. */
export function countSteers(folderPath: string): number {
  try {
    return fs
      .readdirSync(path.join(folderPath, "steers"), { withFileTypes: true })
      .filter((e) => e.isFile() && e.name.toLowerCase().endsWith(".md")).length
  } catch {
    return 0
  }
}
