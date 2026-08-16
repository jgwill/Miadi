"use client"

import { useId, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { Search } from "lucide-react"

import { clusterHref } from "@/lib/nav-keys"
import { cn } from "@/lib/utils"

interface ClusterSearchProps {
  className?: string
}

/** Cluster key search — the one lookup common enough to stay in the bar. */
export function ClusterSearch({ className }: ClusterSearchProps) {
  const [clusterTerm, setClusterTerm] = useState("")
  const router = useRouter()
  // Two instances live in the tree at once (the bar's and the mobile menu's,
  // each hidden at the other's breakpoint), so the label target cannot be a
  // literal id without duplicating it.
  const inputId = useId()

  /* A real form, not an onKeyDown Enter handler: it is what makes the mobile
   * keyboard offer "Go" and what lets the icon act as a submit button. */
  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const href = clusterHref(clusterTerm)
    if (href) router.push(href)
  }

  return (
    <form role="search" onSubmit={onSubmit} className={cn("relative min-w-0", className)}>
      <label htmlFor={inputId} className="sr-only">
        Cluster Search
      </label>
      <input
        id={inputId}
        name="cluster"
        type="text"
        className="h-9 w-full rounded-md border border-border bg-background px-2 pr-9 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background"
        placeholder="Cluster Search…"
        value={clusterTerm}
        onChange={(e) => setClusterTerm(e.target.value)}
        maxLength={250}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="search"
        translate="no"
        suppressHydrationWarning
      />
      <button
        type="submit"
        className="absolute right-1 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Search clusters"
        title="Search for keys"
      >
        <Search size={14} aria-hidden="true" />
      </button>
    </form>
  )
}
