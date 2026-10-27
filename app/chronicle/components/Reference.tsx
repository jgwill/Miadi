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
import { PALETTE, FONT_MONO } from "../lib/theme"

/** The address with `//` after its scheme, which the terminal links (the grammar drops it on output). */
export function addressOf(reference: string): string {
  return reference.replace(/^(miadi-[a-z]+):(?!\/\/)/i, "$1://")
}

/** The line a person types or pastes to open an address in a terminal. */
export const doorLineOf = (address: string) => `miadi-chronicle-open ${address}`

export function Reference({ address, providerUrl, providerName, door }: {
  /** The address as written, `miadi-tracing://ceremony/prompt/<name>@<v>`, or any text a person copies. */
  address: string
  /** The provider's page, given only to a viewer who may manage the kind. */
  providerUrl?: string | null
  /** The provider's name, for the link text (`Open at the provider (langfuse)`). */
  providerName?: string | null
  /** The line to copy. Defaults to the door line for the address. */
  door?: string
}) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null)
  const line = door ?? doorLineOf(address)

  async function copy() {
    try {
      await navigator.clipboard.writeText(line)
      setCopied("yes")
    } catch {
      // No clipboard on an insecure origin: the line is selectable, so say so.
      setCopied("no")
    }
    setTimeout(() => setCopied(null), 1800)
  }

  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, minWidth: 0, fontFamily: FONT_MONO, fontSize: 10.5 }} data-reference={address}>
      <span style={{ color: PALETTE.accent, overflowWrap: "anywhere", wordBreak: "break-all" }}>{address}</span>
      {providerUrl ? (
        <a href={providerUrl} target="_blank" rel="noreferrer" data-reach="edit" style={{ color: PALETTE.accent, textDecoration: "none", border: `1px solid ${PALETTE.border}`, borderRadius: 6, padding: "1px 7px" }}>
          Open at the provider{providerName ? ` (${providerName})` : ""}
        </a>
      ) : (
        <>
          {line !== address && <code style={{ color: PALETTE.textDim, background: PALETTE.cardAlt, border: `1px solid ${PALETTE.borderMid}`, borderRadius: 6, padding: "2px 6px", userSelect: "all", overflowWrap: "anywhere", wordBreak: "break-all" }}>{line}</code>}
          <button
            type="button"
            onClick={copy}
            style={{ fontFamily: "inherit", fontSize: 10.5, color: PALETTE.textDim, background: "none", border: `1px solid ${PALETTE.border}`, borderRadius: 6, padding: "2px 7px", minHeight: 24, cursor: "pointer" }}
          >
            {copied === "yes" ? "Copied" : copied === "no" ? "Select to copy" : "Copy"}
          </button>
        </>
      )}
    </div>
  )
}
