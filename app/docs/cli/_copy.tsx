"use client"

import { useState } from "react"
import { Check, Copy } from "lucide-react"

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      className="miadi-press shrink-0 inline-flex items-center justify-center w-[34px] h-[34px] rounded-lg text-neutral-400 hover:text-amber-400"
      title={label}
      aria-label={label}
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(() => {
          setDone(true)
          setTimeout(() => setDone(false), 1500)
        })
      }}
    >
      {done ? (
        <Check size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
      ) : (
        <Copy size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
      )}
    </button>
  )
}
