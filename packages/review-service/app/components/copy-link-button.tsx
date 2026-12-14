"use client"

import { Check, Copy, Link2 } from "lucide-react"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import { showReviewToast } from "@/components/review-save-toast"

type CopyLinkButtonProps = {
  /** Absolute URL, or a path starting with "/" that is resolved against the current origin. */
  value: string
  label: string
  className?: string
  reader?: boolean
  copyIcon?: boolean
}

export function CopyLinkButton({ value, label, className, reader, copyIcon }: CopyLinkButtonProps) {
  const [copied, setCopied] = useState(false)
  const Icon = reader && !copyIcon ? Link2 : Copy

  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])

  async function copy() {
    const url = value.startsWith("/") ? `${window.location.origin}${value}` : value
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      showReviewToast("success", "Link copied")
    } catch {
      showReviewToast("error", "Could not copy link")
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      onMouseDown={(event) => event.preventDefault()}
      aria-label={label}
      title={label}
      className={reader ? className : cn(buttonVariants({ variant: "outline", size: "icon" }), "size-11 sm:size-9", className)}
    >
      {copied ? (
        <Check size={18} aria-hidden="true" className={reader ? undefined : "text-primary"} />
      ) : (
        <Icon size={reader ? 18 : undefined} aria-hidden="true" />
      )}
    </button>
  )
}
