"use client"

import { useState } from "react"
import { Clipboard } from "lucide-react"

export interface CopyBlockProps {
  title: string
  code: string
  /** Display label only — no syntax highlighting, no new dependency. */
  language?: string
  caption?: string
}

export function CopyBlock({ title, code, language, caption }: CopyBlockProps) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  return (
    <div className="bg-neutral-900 rounded-xl overflow-hidden">
      <div className="px-4 py-2 bg-neutral-800/50 border-b border-neutral-700 flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="font-mono text-xs text-emerald-400 truncate">{title}</span>
          {language && (
            <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-600 shrink-0">
              {language}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${title}`}
          className="shrink-0 flex items-center gap-1.5 font-mono text-xs text-neutral-400 hover:text-emerald-400 transition-colors"
        >
          <Clipboard size={13} />
          <span>{copied ? "copied" : "copy"}</span>
        </button>
      </div>
      <div className="overflow-x-auto">
        <pre className="font-mono text-xs leading-relaxed p-4 text-neutral-300 whitespace-pre">{code}</pre>
      </div>
      {caption && (
        <div className="px-4 py-2 border-t border-neutral-800 text-xs text-neutral-500 leading-relaxed">
          {caption}
        </div>
      )}
    </div>
  )
}
