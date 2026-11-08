/**
 * An episode's inquiries, and weaving an artefact in from the shelf
 * (jgwill/Miadi#722, on the door of jgwill/Miadi#621). An artefact is a folder
 * on the shelf; the inquiry is what it pursues, followed in one GitHub issue.
 *
 * `GET /api/chronicle/episodes/{ref}/inquiry` answers what the episode holds
 * (`woven`), whether this reader may weave (`capabilities.weave`, `attach` from
 * apps before 2026-10-06) and, for a writer, the shelf: artefacts, newest first,
 * filtered with `?q=`. The `POST` of the same path weaves one artefact: records,
 * copies, registers and lands it. The browser does what the room's Inquiries
 * card does (`app/chronicle/components/EpisodeInquiries.tsx`): a dry run first,
 * shown in the card's words, then the weave itself once the person confirms.
 */

import type { MiadiApi } from "./api.js"
import { cleanLine } from "./text.js"

export interface Woven {
  artefact: string
  exists: boolean
  issue?: string
  issueUrl?: string
  freshness?: string
}

export interface ShelfItem {
  artefact: string
  modified: string
  issue?: string
  /** Episodes it is already woven into. */
  episodes: number[]
  wovenHere: boolean
}

export interface InquiryView {
  episode: { path: string; number?: number }
  woven: Woven[]
  /** This reader may weave an artefact in. */
  weave: boolean
  shelf?: { total: number; items: ShelfItem[]; unavailable: boolean }
}

export interface DoorResult {
  ok?: boolean
  dryRun?: boolean
  owedActions?: string[]
  drift?: string[]
  inquiry?: {
    related?: { diagnostics?: string[] }
    synced?: { status?: string; manifest?: { file_count?: number; bytes_total?: number } }
  }
}

const inquiryPath = (episode: string, query = "") =>
  `/api/chronicle/episodes/${encodeURIComponent(episode)}/inquiry${query ? `?q=${encodeURIComponent(query)}` : ""}`

/** What the episode holds, and the shelf when a weave would pass. Asked as the weave would be sent. */
export async function readInquiries(api: MiadiApi, episode: string, query = ""): Promise<InquiryView> {
  const view = await api.getAsWriter<{
    episode: { path: string; number?: number }
    woven?: Array<{ artefact: string; artefact_exists?: boolean; issue?: string; issue_url?: string; freshness?: string }>
    capabilities?: { weave?: boolean; attach?: boolean }
    shelf?: { total?: number; items?: Array<{ artefact: string; modified?: string; issue?: string; episodes?: number[]; woven_here?: boolean }>; unavailable?: boolean }
  }>(inquiryPath(episode, query))
  return {
    episode: view.episode,
    woven: (view.woven ?? []).map((w) => ({
      artefact: cleanLine(w.artefact),
      exists: w.artefact_exists !== false,
      ...(w.issue ? { issue: cleanLine(w.issue) } : {}),
      ...(w.issue_url ? { issueUrl: w.issue_url } : {}),
      ...(w.freshness ? { freshness: cleanLine(w.freshness) } : {}),
    })),
    weave: (view.capabilities?.weave ?? view.capabilities?.attach) === true,
    ...(view.shelf
      ? {
          shelf: {
            total: view.shelf.total ?? 0,
            unavailable: view.shelf.unavailable === true,
            items: (view.shelf.items ?? []).map((item) => ({
              // The artefact is sent back as the shelf named it; only what is printed is cleaned.
              artefact: item.artefact,
              modified: cleanLine(item.modified ?? ""),
              ...(item.issue ? { issue: cleanLine(item.issue) } : {}),
              episodes: (item.episodes ?? []).filter((n) => Number.isInteger(n)),
              wovenHere: item.woven_here === true,
            })),
          },
        }
      : {}),
  }
}

/** `owner/repo#number`, as the card asks for an issue. */
export const ISSUE_REF = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+#\d+$/
/** @deprecated 0.8 name. */
export const THREAD = ISSUE_REF

export function weaveInquiry(api: MiadiApi, episode: string, input: { artefact: string; issue?: string; dryRun: boolean }): Promise<DoorResult> {
  return api.post<DoorResult>(inquiryPath(episode), { artefact: input.artefact, ...(input.issue ? { issue: input.issue } : {}), dryRun: input.dryRun }, { timeoutMs: 120_000 })
}

/** The dry run in the card's words, with what the copy holds and what the door noticed. */
export function previewLines(result: DoorResult, artefact: string): Array<{ text: string; tone?: "warn" | "meta" }> {
  const name = cleanLine(artefact)
  if (result.ok === false) return [{ text: "The door would refuse this weave.", tone: "warn" }]
  const lines: Array<{ text: string; tone?: "warn" | "meta" }> = [
    { text: `Weaving records ${name} in this episode, copies it into the episode's inquiry folder, registers it on the wheel and commits it.` },
  ]
  const manifest = result.inquiry?.synced?.manifest
  if (manifest?.file_count !== undefined) {
    const kb = Math.max(1, Math.round((manifest.bytes_total ?? 0) / 1024))
    lines.push({ text: `The copy: ${manifest.file_count} file${manifest.file_count === 1 ? "" : "s"}, ${kb} KB.`, tone: "meta" })
  }
  for (const note of result.inquiry?.related?.diagnostics ?? []) lines.push({ text: cleanLine(note), tone: "meta" })
  if (result.owedActions?.length) lines.push({ text: `Still owed afterwards: ${result.owedActions.map(cleanLine).join("; ")}`, tone: "warn" })
  if (result.drift?.length) lines.push({ text: `Drift noticed: ${result.drift.map(cleanLine).join("; ")}`, tone: "warn" })
  return lines
}

/** The outcome in the card's words. */
export function wovenMessage(result: DoorResult, artefact: string): string {
  const owed = result.owedActions?.length ? ` Still owed: ${result.owedActions.map(cleanLine).join("; ")}.` : ""
  return `${cleanLine(artefact)} is woven into this episode.${owed}`
}

/** @deprecated 0.8 names. */
export const attachInquiry = weaveInquiry
/** @deprecated */
export const attachedMessage = wovenMessage
