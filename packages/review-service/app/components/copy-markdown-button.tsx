"use client"

import { useState } from "react"

// Progressive enhancement only: if this JS never runs (e.g. on an e-reader),
// the page is still fully readable without it. The button simply does nothing
// on browsers that cannot execute the script.
export function CopyMarkdownButton({ markdown }: { markdown: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(markdown)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      // Clipboard unavailable — no-op.
    }
  }

  return (
    <button type="button" onClick={copy} className="miadi-btn">
      {copied ? "Copied" : "Copy markdown"}
    </button>
  )
}
