/**
 * What happened to each proposal, one line per act, only ever added to. The ledger is what says a
 * version passed the gate: a version the registry holds and the ledger does not know is not commons,
 * whatever its files claim. It holds the text a proposal would publish, already stripped, and never
 * the workshop's own text.
 */

import { appendFile, mkdir, readFile } from "node:fs/promises"
import { dirname } from "node:path"
import type { SkillEvent } from "./lifecycle.js"

export interface SkillLedger {
  read(): Promise<SkillEvent[]>
  append(event: SkillEvent): Promise<void>
}

/** A ledger in a JSONL file. A line that does not parse throws with its number: a broken ledger is never read as a shorter one. */
export function fileSkillLedger(path: string): SkillLedger {
  return {
    async read() {
      let text: string
      try {
        text = await readFile(path, "utf8")
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ENOENT") return []
        throw err
      }
      return text.split("\n").flatMap((line, i) => {
        if (!line.trim()) return []
        try {
          return [JSON.parse(line) as SkillEvent]
        } catch {
          throw new Error(`line ${i + 1} of the skill ledger is not JSON`)
        }
      })
    },
    async append(event) {
      await mkdir(dirname(path), { recursive: true })
      await appendFile(path, `${JSON.stringify(event)}\n`, { mode: 0o660 })
    },
  }
}

/** A ledger in memory, for a test. */
export function memorySkillLedger(events: SkillEvent[] = []): SkillLedger & { events: SkillEvent[] } {
  return { events, read: async () => structuredClone(events), append: async (e) => void events.push(structuredClone(e)) }
}
