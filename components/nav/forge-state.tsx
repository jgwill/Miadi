"use client"

/**
 * The fire in the forge, as the bar shows it. The layout's reading is only the first value: a layout
 * is not rendered again on client navigation, so this asks the route on mount and whenever the tab
 * comes back. Who may tend it comes from the viewer, so the flame is in the first paint.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { useAppPathname } from "@/lib/use-app-pathname"
import { CircleDot, CirclePause, Database, Flame, Hammer, LoaderCircle, Play, Route, ToggleLeft, ToggleRight, TriangleAlert, X, type LucideIcon } from "lucide-react"
import { BarPanel } from "@/components/nav/bar-panel"
import { useViewer } from "@/components/nav/viewer"
import { mayReach } from "@/lib/nav/model"

interface Forge {
  open: boolean
  busy: boolean
  error: string | null
  /** Light or bank the fire. True when it landed. */
  setFire: (lit: boolean) => Promise<boolean>
  clearError: () => void
}

const ForgeContext = createContext<Forge>({ open: false, busy: false, error: null, setFire: async () => false, clearError: () => {} })

export function ForgeProvider({ initial, children }: { initial: boolean; children: ReactNode }) {
  const router = useRouter()
  const [open, setOpen] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const read = async () => {
      try {
        const res = await fetch("/api/forge-state", { cache: "no-store" })
        if (!res.ok) return
        const data = await res.json()
        if (!cancelled) setOpen(Boolean(data.isOpen))
      } catch {
        // The layout's reading stands.
      }
    }
    void read()
    const onVisible = () => {
      if (document.visibilityState === "visible") void read()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      cancelled = true
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [])

  const setFire = useCallback(
    async (lit: boolean) => {
      setBusy(true)
      setError(null)
      try {
        const res = await fetch("/api/forge-state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ state: lit }),
        })
        const data = await res.json().catch(() => null)
        if (!res.ok) throw new Error(data?.error ?? `Error ${res.status}`)
        setOpen(Boolean(data.isOpen))
        router.refresh()
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
        return false
      } finally {
        setBusy(false)
      }
    },
    [router],
  )

  const clearError = useCallback(() => setError(null), [])
  const value = useMemo(() => ({ open, busy, error, setFire, clearError }), [open, busy, error, setFire, clearError])
  return <ForgeContext.Provider value={value}>{children}</ForgeContext.Provider>
}

const PLAN: Record<"bank" | "light", { Icon: LucideIcon; text: string }[]> = {
  bank: [
    { Icon: Hammer, text: "/forge shows the closed text." },
    { Icon: Route, text: "GitHub STC events stop steering stcbot." },
    { Icon: Database, text: "What they record is still written." },
  ],
  light: [
    { Icon: Hammer, text: "/forge shows the thread." },
    { Icon: Route, text: "GitHub STC events steer stcbot again." },
  ],
}

/**
 * The flame in the bar, for whoever holds tend_fire: filled while lit, an outline while banked.
 * Tending it changes what everyone sees and what the steering seat receives, so a press unfolds what
 * will happen and the confirm does it. Everyone else reads the state on the Forge row.
 */
export function ForgeFlame() {
  const { open, busy, error, setFire, clearError } = useContext(ForgeContext)
  const viewer = useViewer()
  if (!mayReach(viewer, { permission: "tend_fire" })) return null

  const act = open ? "bank" : "light"
  return (
    <BarPanel
      panelClassName="nav-panel--plan"
      holdOpen={busy}
      onOpenChange={clearError}
      button={(props, unfolded) => (
        <button
          {...props}
          className="nav-icon-btn miadi-press"
          aria-label={unfolded ? "Close the fire's plan" : open ? "The fire is lit: bank it" : "The fire is banked: light it"}
          title={open ? "The fire is lit" : "The fire is banked"}
        >
          <Flame size={16} strokeWidth={1.9} aria-hidden="true" className={open ? "nav-flame-lit" : undefined} />
        </button>
      )}
    >
      {(close) => (
        <>
          <p className="nav-panel-title">
            <ForgeStateMark /> {open ? "Bank the fire?" : "Light the fire?"}
          </p>
          <ul className="nav-plan">
            {PLAN[act].map(({ Icon, text }) => (
              <li key={text}>
                <Icon size={15} strokeWidth={1.9} aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
          {error && (
            <p className="nav-plan-error nav-accent" style={{ "--nav-c": "var(--mw-south-ink)" } as CSSProperties}>
              <TriangleAlert size={15} strokeWidth={1.9} aria-hidden="true" />
              {error}
            </p>
          )}
          <div className="nav-confirm-row">
            {/* Off while a change is on its way: it could no longer leave the fire as it is. */}
            <button
              type="button"
              disabled={busy}
              onClick={close}
              className="nav-icon-btn miadi-press"
              aria-label="Leave the fire as it is"
              title="Leave the fire as it is"
            >
              <X size={16} strokeWidth={1.9} aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                void setFire(!open).then((landed) => {
                  if (landed) close()
                })
              }}
              className="nav-confirm miadi-press"
            >
              {busy ? (
                <LoaderCircle size={15} strokeWidth={1.9} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
              ) : open ? (
                <CirclePause size={15} strokeWidth={1.9} aria-hidden="true" />
              ) : (
                <Play size={15} strokeWidth={1.9} aria-hidden="true" fill="currentColor" />
              )}
              {open ? "Bank" : "Light"}
            </button>
          </div>
        </>
      )}
    </BarPanel>
  )
}

/** The fire's state: a glyph and words, for everyone who sees the Forge row. */
export function ForgeStateMark() {
  const { open } = useContext(ForgeContext)
  const Glyph = open ? CircleDot : CirclePause
  return (
    <span className="nav-state" data-on={open || undefined}>
      <Glyph size={13} strokeWidth={1.9} aria-hidden="true" />
      {open ? "fire lit" : "fire banked"}
    </span>
  )
}

/**
 * A switch: reload the Forge thread every minute while the fire is lit. Shown on /forge alone: a
 * reload anywhere else would wipe what a person is writing on the wall.
 */
export function ForgeAutoRefresh() {
  const { open } = useContext(ForgeContext)
  const pathname = useAppPathname()
  const [enabled, setEnabled] = useState(false)
  const here = pathname === "/forge"

  useEffect(() => {
    if (open && localStorage.getItem("autoRefresh") === "true") setEnabled(true)
  }, [open])

  useEffect(() => {
    if (!enabled || !open || !here) return
    const interval = setInterval(() => window.location.reload(), 60000)
    return () => clearInterval(interval)
  }, [enabled, open, here])

  if (!open || !here) return null

  const flip = () => {
    const next = !enabled
    setEnabled(next)
    // components/auto-refresh-script.tsx listens for this.
    window.dispatchEvent(new CustomEvent("autoRefreshToggle", { detail: { enabled: next } }))
    localStorage.setItem("autoRefresh", next.toString())
  }
  const label = enabled ? "Stop reloading this thread every minute" : "Reload this thread every minute"
  const Icon = enabled ? ToggleRight : ToggleLeft

  return (
    <button type="button" onClick={flip} className="nav-icon-btn miadi-press gap-1.5 px-2" aria-label={label} title={label} aria-pressed={enabled}>
      <Icon size={17} strokeWidth={1.9} aria-hidden="true" className={enabled ? "nav-accent" : undefined} />
      <span className="hidden text-xs lg:inline">Reload</span>
    </button>
  )
}
