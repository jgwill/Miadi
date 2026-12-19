/**
 * What the cockpit reads of another account's pane, through the door (jgwill/Miadi#1165).
 * The answers have the shape of the factory's own readers (`peek` and `transcript` in
 * packages/tide), with the same redaction of secrets.
 */

import { sanitizeSecrets } from "@miadi/tide-contract"
import type { TideAccount } from "@miadi/tide-contract"
import { accountRead, type DoorRunner } from "@/lib/account-door"

type Json = Record<string, unknown>

/** The screen of one pane of another account. */
export async function accountPeek(user: string | TideAccount, pane: string, lines: number, runner?: DoorRunner): Promise<Json> {
  const data = JSON.parse(await accountRead(user, { verb: "peek", pane, lines }, runner)) as Json
  return typeof data.content === "string" ? { ...data, content: sanitizeSecrets(data.content) } : data
}

/** The dialogue of the agent in one pane of another account. The door reads it without `--verbatim`. */
export async function accountTranscript(user: string | TideAccount, pane: string, limit: number, runner?: DoorRunner): Promise<Json> {
  const data = JSON.parse(await accountRead(user, { verb: "transcript", pane, limit }, runner)) as Json
  if (!Array.isArray(data.entries)) return data
  return {
    ...data,
    entries: (data.entries as Json[]).map((entry) => ({
      ...entry,
      text: sanitizeSecrets(typeof entry.text === "string" ? entry.text : ""),
      ...(Array.isArray(entry.tools)
        ? {
            tools: (entry.tools as Json[]).map((tool) => ({
              ...tool,
              brief: sanitizeSecrets(typeof tool.brief === "string" ? tool.brief : ""),
              ...(typeof tool.input === "string" ? { input: sanitizeSecrets(tool.input) } : {}),
              ...(typeof tool.result === "string" ? { result: sanitizeSecrets(tool.result) } : {}),
            })),
          }
        : {}),
    })),
  }
}
