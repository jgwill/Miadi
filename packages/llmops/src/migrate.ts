/**
 * Prompts moved to their system path: `guillaume/iggy/soul` copied to `u/guillaume/iggy/soul`, which
 * the factory reads as `/u/guillaume/iggy/soul`.
 *
 * The provider has no rename, so a move is a copy. Every version is copied in order, with its text,
 * config, tags and labels, and its commit message says which version it came from. The old name is
 * only ever read: it stays at the provider as the birth record. Each copy is read back and its
 * digest compared before its line is written in the ledger. Nothing is deleted, and nothing here can.
 *
 * Sent again, it copies what is missing and nothing else: what a version was copied from is in its
 * commit message, so a run that stopped halfway is finished by the next one.
 */

import { createHash } from "node:crypto"
import type { LangfuseWriter, PromptListing, PromptText } from "@miadi/tracing-langfuse"
import type { Domain } from "./vocabulary.js"

const BIRTH = /^migrated from (\S+)@v([1-9]\d*)\b/

/** What a copied version was copied from, by its commit message, or null for a version written here. */
export function birthOf(prompt: Pick<PromptText, "commitMessage">): { name: string; version: number } | null {
  const m = BIRTH.exec(prompt.commitMessage ?? "")
  return m ? { name: m[1]!, version: Number(m[2]) } : null
}

const digest = (text: string): string => createHash("sha256").update(text, "utf8").digest("hex")
const MAX_COMMIT_MESSAGE = 500

export function birthMessage(old: string, version: number, date: string, original: string | undefined): string {
  return `migrated from ${old}@v${version} (${date})${original ? `: ${original}` : ""}`.slice(0, MAX_COMMIT_MESSAGE)
}

export interface MigrationDeps {
  provider: { promptsUnder(domain: Domain, prefix: string): Promise<PromptListing[]> }
  writer: Pick<LangfuseWriter, "promptText" | "createPrompt" | "labelPrompt">
  now?: () => Date
}

/** One version, old and new. `sha256` is the digest of both texts: a row is written only when they are equal. */
export interface MigrationRow {
  domain: Domain
  old: string
  oldVersion: number
  new: string
  systemPath: string
  newVersion: number
  sha256: string
  labels: string[]
  state: "to-copy" | "copied" | "already-copied"
  at: string
}

export interface MigrationReport {
  rows: MigrationRow[]
  /** Names that stopped, each with why. The others are not held back by them. */
  stopped: Array<{ name: string; reason: string }>
  prompts: number
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b))
function sorted(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sorted)
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)]))
  return v
}
const ownLabels = (labels: readonly string[]): string[] => labels.filter((l) => l !== "latest").sort()

/**
 * Plan the move of every prompt under `prefix`, or make it with `send`. `exclude` leaves names out by
 * prefix. `onRow` is given each row as it is verified, so a ledger is written while the run goes on.
 */
export async function migratePrompts(
  deps: MigrationDeps,
  options: { domain: Domain; prefix: string; exclude?: readonly string[]; send?: boolean; onRow?: (row: MigrationRow) => void | Promise<void> },
): Promise<MigrationReport> {
  const { domain, prefix } = options
  if (!/^[a-z0-9][a-z0-9-]*\/([a-z0-9-]+\/)*$/.test(prefix) || prefix.startsWith("u/")) throw new Error(`${prefix} is not a person's folder: name one as guillaume/`)
  const now = deps.now ?? (() => new Date())
  const olds = (await deps.provider.promptsUnder(domain, prefix)).filter((p) => !(options.exclude ?? []).some((x) => p.name.startsWith(x)))
  const news = new Map((await deps.provider.promptsUnder(domain, `u/${prefix}`)).map((p) => [p.name, p]))
  const report: MigrationReport = { rows: [], stopped: [], prompts: olds.length }

  for (const old of olds) {
    const target = `u/${old.name}`
    const row = (oldVersion: number, newVersion: number, text: string, labels: string[], state: MigrationRow["state"]): MigrationRow => ({
      domain, old: old.name, oldVersion, new: target, systemPath: `/${target}`, newVersion, sha256: digest(text), labels, state, at: now().toISOString(),
    })
    const add = async (r: MigrationRow) => {
      report.rows.push(r)
      await options.onRow?.(r)
    }
    try {
      if (old.type !== undefined && old.type !== "text") throw new Error(`it is a ${old.type} prompt, and only text prompts are copied`)
      if (old.versions.length === 0) throw new Error("the provider lists no version of it")
      // What is already there, and what each version came from.
      const copied = new Map<number, PromptText>()
      let written = 0
      for (const v of news.get(target)?.versions ?? []) {
        const held = await deps.writer.promptText(domain, target, { version: v })
        const birth = held ? birthOf(held) : null
        if (held && birth?.name === old.name) copied.set(birth.version, held)
        else written++
      }
      let planned = (news.get(target)?.versions ?? []).at(-1) ?? 0
      const labels = new Map<number, string[]>()
      for (const v of old.versions) {
        const source = await deps.writer.promptText(domain, old.name, { version: v })
        if (!source) throw new Error(`v${v} is listed and could not be read`)
        if (source.type !== undefined && source.type !== "text") throw new Error(`v${v} is a ${source.type} prompt, and only text prompts are copied`)
        labels.set(v, ownLabels(source.labels))
        const there = copied.get(v)
        if (there) {
          if (digest(there.text) !== digest(source.text)) throw new Error(`v${v} was copied to v${there.version} and the two texts differ`)
          await add(row(v, there.version, source.text, ownLabels(there.labels), "already-copied"))
          continue
        }
        // Copying now would put an older text after what has been written at the new name since.
        if (written > 0) throw new Error(`v${v} was written after the prompt moved, and /${target} has versions of its own: which one goes on is a person's to say`)
        if (!options.send) {
          await add(row(v, ++planned, source.text, labels.get(v)!, "to-copy"))
          continue
        }
        const made = await deps.writer.createPrompt(domain, {
          name: target,
          text: source.text,
          labels: labels.get(v)!,
          ...(source.tags ? { tags: source.tags } : {}),
          ...(source.config ? { config: source.config } : {}),
          commitMessage: birthMessage(old.name, v, now().toISOString().slice(0, 10), source.commitMessage),
        })
        const kept = await deps.writer.promptText(domain, target, { version: made.version })
        if (!kept) throw new Error(`v${v} was copied to v${made.version}, which could not be read back`)
        if (digest(kept.text) !== digest(source.text)) throw new Error(`v${v} was copied to v${made.version} and the two texts differ`)
        if (!same(kept.config ?? {}, source.config ?? {})) throw new Error(`v${v} was copied to v${made.version} and their configs differ`)
        if (!same([...(kept.tags ?? [])].sort(), [...(source.tags ?? [])].sort())) throw new Error(`v${v} was copied to v${made.version} and their tags differ`)
        if (!same(ownLabels(kept.labels), labels.get(v))) throw new Error(`v${v} was copied to v${made.version} and their labels differ`)
        await add(row(v, made.version, source.text, labels.get(v)!, "copied"))
      }
    } catch (err) {
      report.stopped.push({ name: old.name, reason: err instanceof Error ? err.message : String(err) })
    }
  }
  return report
}
