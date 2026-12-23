"use client"

/**
 * One reference to a thing an episode holds or a mission ran on (jgwill/Miadi#868, K7d). A viewer
 * who may manage the kind gets the provider's page (`providerUrl`). Anyone else gets the terminal
 * door line for the address, ready to copy: `miadi-chronicle-open <address>` prints the page the
 * door opens. The address is shown as written in both cases.
 *
 * `@miadi/reference-ui/react` draws a chip that links to the host's door. It has no provider page
 * for an editor and no line to copy, so the missions page and the room use this one instead.
 */

import { useState } from "react"
import { ArrowUpRight, Check, Copy, Link2, Terminal, TextSelect, type LucideIcon } from "lucide-react"
import { PALETTE, FONT_MONO } from "../lib/theme"

/** The address with `//` after its scheme, which the terminal links (the grammar drops it on output). */
export function addressOf(reference: string): string {
  return reference.replace(/^(miadi-[a-z]+):(?!\/\/)/i, "$1://")
}

/** The line a person types or pastes to open an address in a terminal. */
export const doorLineOf = (address: string) => `miadi-chronicle-open ${address}`

/** What an address names, for the row's first word: `prompt`, `trace`, `review`, or `command` for a line to type. */
export function kindOf(address: string, command: boolean): string {
  if (command) return "command"
  const m = /^miadi-([a-z]+):\/\/(?:[^/]+\/)?([a-z]+)\//i.exec(address)
  if (m && m[1] === "tracing") return m[2]
  const scheme = m?.[1] ?? /^miadi-([a-z]+):/i.exec(address)?.[1]
  return scheme === "chronicle" ? "episode" : (scheme ?? "address")
}

/** Left-to-right mark: keeps an address in order inside the right-to-left box that ellipsises its start. */
const LRM = String.fromCharCode(0x200e)

export const ICON_BUTTON = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "0 0 auto",
  width: 34, height: 34, borderRadius: 9, border: `1px solid ${PALETTE.border}`, color: PALETTE.textDim, textDecoration: "none",
} as const

/** The one row shape of the mission row and the room (skills/miadi-ui-signature, "Shapes"). */
export const ROW = {
  display: "flex", alignItems: "center", gap: 8, minWidth: 0, minHeight: 40, boxSizing: "border-box",
  padding: "3px 3px 3px 10px", border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10,
} as const
/** ROW's fill (`cardAlt`), as a class in app/globals.css so `.miadi-press` can paint over it. */
export const ROW_CLASS = "miadi-row"

/**
 * One line (skills/miadi-ui-signature): an icon and a word for its kind, then the address, cut at its
 * start so its identifying end shows, the whole in `title`, then icon actions. Gold only when it opens
 * something: with the provider's page the address is that link; otherwise it is text and Copy copies
 * the door line.
 */
export function Reference({ address, providerUrl, providerName, door, kind, icon, copies = "door" }: {
  /** The address as written, `miadi-tracing://ceremony/prompt/<name>@<v>`, or any text a person copies. */
  address: string
  /** The provider's page, given only to a viewer who may manage the kind. */
  providerUrl?: string | null
  /** The provider's name, for the link's label (`Open at the provider (langfuse)`). */
  providerName?: string | null
  /** The line to copy. Defaults to the door line for the address. */
  door?: string
  /** The row's first word, where the address does not say it (`chapter`). */
  kind?: string
  /** The row's icon, where two rows stand together and name two kinds. */
  icon?: LucideIcon
  /** `address` when the row hands the address itself over, to paste in a message. */
  copies?: "door" | "address"
}) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null)
  const line = copies === "address" ? address : (door ?? doorLineOf(address))
  const command = copies === "door" && line === address
  const Kind = icon ?? (command ? Terminal : Link2)
  const providerLabel = `Open at the provider${providerName ? ` (${providerName})` : ""}`

  async function copy() {
    try {
      await navigator.clipboard.writeText(line)
      setCopied("yes")
    } catch {
      // No clipboard on an insecure origin: the title holds the line to select.
      setCopied("no")
    }
    setTimeout(() => setCopied(null), 1800)
  }

  // An address is cut at its start so its identifying end shows; a command keeps its verb, cut at its end.
  const shown = { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0, flex: 1, ...(command ? {} : { direction: "rtl" as const, textAlign: "left" as const }) } as const
  const copyLabel = copied === "yes" ? "Copied" : copied === "no" ? `No clipboard here: ${line}` : `Copy: ${line}`
  return (
    <div data-reference={address} className={ROW_CLASS} style={{ ...ROW, fontFamily: FONT_MONO, fontSize: 11 }}>
      <Kind size={14} strokeWidth={1.9} color={PALETTE.faint} aria-hidden style={{ flex: "0 0 auto" }} />
      <span style={{ color: PALETTE.faint, flex: "0 0 auto" }}>{kind ?? kindOf(address, command)}</span>
      {providerUrl ? (
        <a href={providerUrl} target="_blank" rel="noreferrer" data-reach="edit" title={`${providerLabel}: ${address}`} style={{ ...shown, color: PALETTE.accent, textDecoration: "none" }}>
          {LRM + address + LRM}
        </a>
      ) : (
        <span title={address} style={{ ...shown, color: PALETTE.textDim }}>{LRM + address + LRM}</span>
      )}
      {providerUrl && (
        <a href={providerUrl} target="_blank" rel="noreferrer" className="miadi-press" title={providerLabel} aria-label={providerLabel} style={{ ...ICON_BUTTON, color: PALETTE.accent }}>
          <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden />
        </a>
      )}
      <span role="status" className="sr-only">{copied === "yes" ? "Copied." : copied === "no" ? "No clipboard here." : ""}</span>
      <button type="button" onClick={copy} className="miadi-press" title={copyLabel} aria-label={copyLabel} style={ICON_BUTTON}>
        {copied === "yes" ? <Check size={16} strokeWidth={2} color={PALETTE.accent} aria-hidden /> : copied === "no" ? <TextSelect size={16} strokeWidth={1.9} aria-hidden /> : <Copy size={16} strokeWidth={1.9} aria-hidden />}
      </button>
    </div>
  )
}
