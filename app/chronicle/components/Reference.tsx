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
import { ArrowUpRight, Check, Copy, Link2, Terminal, TextSelect } from "lucide-react"
import { PALETTE, FONT_MONO } from "../lib/theme"

/** The address with `//` after its scheme, which the terminal links (the grammar drops it on output). */
export function addressOf(reference: string): string {
  return reference.replace(/^(miadi-[a-z]+):(?!\/\/)/i, "$1://")
}

/** The line a person types or pastes to open an address in a terminal. */
export const doorLineOf = (address: string) => `miadi-chronicle-open ${address}`

/** A long address kept on one line: its scheme and the two ends of the rest, the whole in `title`. */
export function shortAddress(address: string, keep = 22): string {
  const m = /^([a-z-]+:\/\/)(.*)$/i.exec(address)
  const [head, rest] = m ? [m[1], m[2]] : ["", address]
  return rest.length > keep * 2 + 1 ? `${head}${rest.slice(0, keep)}…${rest.slice(-keep)}` : address
}

const ICON_BUTTON = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "0 0 auto",
  width: 34, height: 34, borderRadius: 9, background: "none", cursor: "pointer",
  border: `1px solid ${PALETTE.border}`, color: PALETTE.textDim, textDecoration: "none",
} as const

/**
 * One line (skills/miadi-ui-signature): an icon for its kind, the address shortened with the whole
 * of it in `title`, then icon actions, the provider's page and copying the door line. The door line
 * itself is in the copy button's `title`, not printed as a second block of the same address.
 */
export function Reference({ address, providerUrl, providerName, door }: {
  /** The address as written, `miadi-tracing://ceremony/prompt/<name>@<v>`, or any text a person copies. */
  address: string
  /** The provider's page, given only to a viewer who may manage the kind. */
  providerUrl?: string | null
  /** The provider's name, for the link's label (`Open at the provider (langfuse)`). */
  providerName?: string | null
  /** The line to copy. Defaults to the door line for the address. */
  door?: string
}) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null)
  const line = door ?? doorLineOf(address)
  const command = line === address
  const Kind = command ? Terminal : Link2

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

  const copyLabel = copied === "yes" ? "Copied" : copied === "no" ? `No clipboard here: ${line}` : `Copy: ${line}`
  return (
    <div
      data-reference={address}
      style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, padding: "3px 3px 3px 10px", border: `1px solid ${PALETTE.borderSubtle}`, borderRadius: 10, background: PALETTE.cardAlt, fontFamily: FONT_MONO, fontSize: 11 }}
    >
      <Kind size={14} strokeWidth={1.9} color={PALETTE.faint} aria-hidden style={{ flex: "0 0 auto" }} />
      <span title={address} style={{ color: command ? PALETTE.textDim : PALETTE.accent, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0, flex: 1 }}>
        {shortAddress(address)}
      </span>
      {providerUrl && (
        <a href={providerUrl} target="_blank" rel="noreferrer" data-reach="edit" title={`Open at the provider${providerName ? ` (${providerName})` : ""}`} aria-label={`Open at the provider${providerName ? ` (${providerName})` : ""}`} style={{ ...ICON_BUTTON, color: PALETTE.accent }}>
          <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden />
        </a>
      )}
      {!providerUrl && (
        <button type="button" onClick={copy} title={copyLabel} aria-label={copyLabel} style={{ ...ICON_BUTTON, color: copied === "yes" ? "#6cc28a" : PALETTE.textDim }}>
          {copied === "yes" ? <Check size={16} strokeWidth={2} aria-hidden /> : copied === "no" ? <TextSelect size={16} strokeWidth={1.9} aria-hidden /> : <Copy size={16} strokeWidth={1.9} aria-hidden />}
        </button>
      )}
    </div>
  )
}
