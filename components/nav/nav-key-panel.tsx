"use client"

import { useState, type CSSProperties, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { Clipboard } from "lucide-react"

import { latticeHref, redstoneHref } from "@/lib/nav-keys"

const INPUT_CLASS =
  "h-11 w-full rounded-md border border-border bg-background px-2 pr-11 text-base md:text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background"

const PASTE_BUTTON_CLASS =
  "absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

/* Extended lookups — RedStone and Lattice keys. These are typed rarely enough
 * that they no longer hold a permanent seat in the bar; the toggle in
 * components/section-nav.tsx opens this row on demand. */
export function NavKeyPanel() {
  const [redstoneKey, setRedstoneKey] = useState("")
  const [latticeKey, setLatticeKey] = useState("")
  // A denied or empty clipboard used to fail into console.error, which is
  // invisible to the person who just pressed the button.
  const [status, setStatus] = useState("")
  const router = useRouter()

  const go = (href: string | null) => {
    if (href) router.push(href)
  }

  /** Read the clipboard into the field and follow the key it holds. */
  const pasteAndGo = async (
    setValue: (value: string) => void,
    hrefFor: (key: string) => string | null,
  ) => {
    try {
      const text = await navigator.clipboard.readText()
      if (!text.trim()) {
        setStatus("Clipboard is empty — copy a key first.")
        return
      }
      setStatus("")
      setValue(text.trim())
      go(hrefFor(text))
    } catch {
      setStatus("Clipboard is blocked — paste into the field instead.")
    }
  }

  const onSubmit = (hrefFor: () => string | null) => (event: FormEvent) => {
    event.preventDefault()
    go(hrefFor())
  }

  return (
    <div id="nav-key-panel" className="border-t border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-2">
        {/* RedStone Input */}
        <form onSubmit={onSubmit(() => redstoneHref(redstoneKey))} className="relative w-full sm:w-[220px]">
          <label htmlFor="redstone-key" className="sr-only">
            RedStone Key
          </label>
          <input
            id="redstone-key"
            name="redstone-key"
            type="text"
            className={INPUT_CLASS}
            placeholder="RedStone Key…"
            value={redstoneKey}
            onChange={(e) => setRedstoneKey(e.target.value)}
            maxLength={250}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            translate="no"
            suppressHydrationWarning
          />
          <button
            type="button"
            onClick={() => pasteAndGo(setRedstoneKey, redstoneHref)}
            className={PASTE_BUTTON_CLASS}
            aria-label="Paste a RedStone key from the clipboard"
            title="Paste from clipboard"
          >
            <Clipboard size={14} aria-hidden="true" />
          </button>
        </form>

        {/* Lattice Input */}
        <form onSubmit={onSubmit(() => latticeHref(latticeKey))} className="relative w-full sm:w-[220px]">
          <label htmlFor="lattice-key" className="sr-only">
            Lattice Key
          </label>
          <input
            id="lattice-key"
            name="lattice-key"
            type="text"
            className={INPUT_CLASS}
            placeholder="Lattice Key…"
            value={latticeKey}
            onChange={(e) => setLatticeKey(e.target.value)}
            maxLength={250}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            translate="no"
            suppressHydrationWarning
          />
          <button
            type="button"
            onClick={() => pasteAndGo(setLatticeKey, latticeHref)}
            className={PASTE_BUTTON_CLASS}
            aria-label="Paste a Lattice key from the clipboard"
            title="Paste from clipboard"
          >
            <Clipboard size={14} aria-hidden="true" />
          </button>
        </form>

        {/* South ink, not --destructive: that token is a surface colour here
         * (0 62.8% 30.6% in dark) and fails as text on the dark ground, while
         * --mw-south-ink is declared AA-safe and .nav-accent darkens it for the
         * light theme. */}
        <p
          role="status"
          aria-live="polite"
          className="nav-accent w-full text-xs empty:hidden"
          style={{ "--nav-c": "var(--mw-south-ink)" } as CSSProperties}
        >
          {status}
        </p>
      </div>
    </div>
  )
}
