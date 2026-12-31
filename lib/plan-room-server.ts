/**
 * What this host lends to the plan rooms of `@miadi/plan-insight/rooms`: its tmux, its sessions, its
 * voices and its wheel. The package reads the plugin's folders and answers the dialog; everything here is
 * what only this host knows.
 */

import { execFile } from "node:child_process"
import { promisify } from "node:util"
import type { AnswerDeps } from "@miadi/plan-insight/answer"
import { openPlanRooms, type PlanRooms } from "@miadi/plan-insight/rooms"
import { sendKeys, sendPaneKey, type SendKeysOptions } from "@miadi/tide"
import { getLedger } from "@miadi/voice"
import { sessionFolds } from "@/lib/tide-sessions-server"
import { wheel } from "@/lib/wheel"

const pExecFile = promisify(execFile)
const tmux = async (args: string[]) => (await pExecFile(process.env.TIDE_TMUX_BIN?.trim() || "tmux", args, { timeout: 5_000, maxBuffer: 4_000_000 })).stdout
const screen = (pane: string) => tmux(["capture-pane", "-p", "-J", "-t", pane])

/** The plans on this host, as the package reads them. */
export const planRooms = (): PlanRooms =>
  openPlanRooms({
    live: {
      panes: async () => (await tmux(["list-panes", "-a", "-F", "#{pane_id}\t#{session_name}\t#{pane_current_command}"])).split("\n").filter(Boolean).map((l) => l.split("\t")).map(([pane, session, command]) => ({ pane, session, command })),
      screen,
      sessionIdOf: (name, at) => {
        try {
          const own = sessionFolds().filter((f) => f.tmux_session === name).sort((a, b) => (a.first_seen ?? "").localeCompare(b.first_seen ?? ""))
          return (at ? own.filter((f) => (f.first_seen ?? "") <= at) : own).at(-1)?.session_id ?? null
        } catch {
          return null
        }
      },
      voiceOf: async (seat, since) => {
        const { messages } = await getLedger().read()
        const mine = messages.filter((m) => m.audio_file && m.timestamp >= since && JSON.stringify(m.origin ?? null).includes(`"${seat}"`))
        const last = mine.sort((a, b) => a.timestamp.localeCompare(b.timestamp)).at(-1)
        return last?.audio_file ? { id: last.id, audio: last.audio_file } : null
      },
    },
  })

/** The keys an answer presses, each through tide's send gate. */
export const answerKeys = (gate: SendKeysOptions["gate"]): AnswerDeps => ({
  screen,
  key: (pane, key) => sendPaneKey(pane, key, { gate }),
  type: (pane, text) => sendKeys(pane, text, { submit: false, gate }),
  wait: (ms) => new Promise((r) => setTimeout(r, ms)),
})

/** The episodes the wheel holds this reading under. The wheel is another host, so the page asks after it has drawn. */
export async function roomEpisodes(id: string): Promise<{ path: string; number?: number }[]> {
  const url = `${wheel().baseUrl.replace(/\/+$/, "")}/api/plan-perspectives?id=${encodeURIComponent(`plan-perspective:${id}`)}`
  const r = await fetch(url, { signal: AbortSignal.timeout(20_000), cache: "no-store" })
  if (!r.ok) throw new Error(`the wheel answered ${r.status}`)
  const body = (await r.json()) as { plan_perspectives?: { episodes?: { path: string; number?: number }[] }[] }
  return body.plan_perspectives?.[0]?.episodes ?? []
}
