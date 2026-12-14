"use client"

import { Check, ClipboardList } from "lucide-react"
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
    <button type="button" onClick={copy} title="Copy full review as Markdown" aria-label="Copy full review as Markdown">
      {copied ? <Check size={18} aria-hidden="true" /> : <ClipboardList size={18} aria-hidden="true" />}
      <span className="sr-only" role="status">{copied ? "Full review copied" : ""}</span>
    </button>
  )
}
