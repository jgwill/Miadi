"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"

export function CodeBlock({ children }: { children: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    await navigator.clipboard.writeText(children)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  return (
    <div className="relative">
      <pre className="overflow-x-auto rounded-md border border-border bg-foreground/[0.03] p-4 pr-12 font-mono text-sm leading-relaxed text-foreground">
        <code>{children}</code>
      </pre>
      <button
        type="button"
        onClick={copy}
        aria-label="Copy code"
        className="absolute right-2 top-2 inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:text-foreground"
      >
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  )
}
