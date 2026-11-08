"use client"

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type Ref,
} from "react"
import { ChevronDown, Pause, Play, type LucideIcon } from "lucide-react"

// The desk studio's controls: the row of views, the save state beside it, the
// small toolbar on a canvas, and the shortcut list. The phone keeps its bottom
// bar and sheets; nothing here renders below the desk breakpoint.

/** Remember one chrome setting for this browser; `null` forgets it. */
export function rememberChrome(name: string, value: string | null): void {
  const base = `${name}=${value ?? ""}; Path=/ncp; SameSite=Lax`
  document.cookie = value === null ? `${base}; Max-Age=0` : `${base}; Max-Age=31536000`
}

export interface TabItem {
  id: string
  label: string
  count?: number
  /** Errors to flag on the tab, in rose. */
  alert?: number
}

const TAB_CLASS = "flex shrink-0 items-center whitespace-nowrap border-b-2 px-2.5 text-sm transition-colors"

function TabLabel({ item }: { item: TabItem }) {
  return (
    <>
      {item.label}
      {item.count !== undefined ? <span className="ml-1.5 font-mono text-[10px] text-slate-400">{item.count}</span> : null}
      {item.alert ? <span className="ml-1 font-mono text-xs text-rose-400">{item.alert}</span> : null}
    </>
  )
}

/**
 * The views, as many as the row holds, and the rest under "more".
 *
 * The row shares its width with the save and the chrome buttons, and with the
 * chat column beside it: ten labels need about 920px and the row had at most
 * 896, so `terminology` was cut at every desk width with nothing saying so.
 * A hidden copy of every tab measures what fits; the view being read always
 * keeps a visible tab, taking the last slot when its own place is in the menu.
 */
export function ViewTabs({
  items,
  active,
  onSelect,
}: {
  items: readonly TabItem[]
  active: string
  onSelect: (id: string) => void
}) {
  const row = useRef<HTMLElement>(null)
  const ruler = useRef<HTMLDivElement>(null)
  // A view chosen from the menu leaves the menu, and the item that held focus
  // goes with it: focus moves to the view's tab once the row has redrawn.
  const focusActive = useRef(false)
  // `null` until measured: the server and the first paint show every tab in a
  // clipped row, as the studio always did.
  const [shown, setShown] = useState<string[] | null>(null)

  const fit = useCallback(() => {
    const available = row.current?.clientWidth ?? 0
    const marks = ruler.current ? Array.from(ruler.current.children, (child) => (child as HTMLElement).offsetWidth) : []
    if (available === 0 || marks.length !== items.length + 1) return
    const more = marks[items.length]
    const widths = marks.slice(0, items.length)
    let next: string[]
    if (widths.reduce((sum, width) => sum + width, 0) <= available) {
      next = items.map((item) => item.id)
    } else {
      const activeIndex = items.findIndex((item) => item.id === active)
      let budget = available - more - (activeIndex >= 0 ? widths[activeIndex] : 0)
      const kept = new Set<string>()
      for (let index = 0; index < items.length; index++) {
        if (index === activeIndex) continue
        if (widths[index] > budget) break
        budget -= widths[index]
        kept.add(items[index].id)
      }
      if (activeIndex >= 0) kept.add(active)
      next = items.filter((item) => kept.has(item.id)).map((item) => item.id)
    }
    setShown((current) => (current && current.join() === next.join() ? current : next))
  }, [items, active])

  useLayoutEffect(() => {
    fit()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() => fit())
    if (row.current) observer.observe(row.current)
    if (ruler.current) observer.observe(ruler.current)
    return () => observer.disconnect()
  }, [fit])

  // The tab may only exist after the row is measured again with the new view
  // in it, a render or two later; the request waits for it.
  useEffect(() => {
    if (!focusActive.current) return
    const tab = row.current?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (!tab) return
    focusActive.current = false
    tab.focus()
  })

  const visible = shown === null ? items : items.filter((item) => shown.includes(item.id))
  const hidden = shown === null ? [] : items.filter((item) => !shown.includes(item.id))

  return (
    <nav ref={row} aria-label="Story views" className="relative flex min-w-0 flex-1 items-stretch">
      <div className="flex min-w-0 items-stretch overflow-hidden">
        {visible.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            aria-pressed={item.id === active}
            className={`${TAB_CLASS} ${
              item.id === active
                ? "border-indigo-500 font-medium text-white"
                : "border-transparent text-slate-400 hover:text-slate-100"
            }`}
          >
            <TabLabel item={item} />
          </button>
        ))}
      </div>
      {hidden.length > 0 ? (
        <MoreViews
          items={hidden}
          onSelect={(id) => {
            focusActive.current = true
            onSelect(id)
          }}
        />
      ) : null}
      {/* The ruler: every tab and the "more" button at their own width, never seen. */}
      <div aria-hidden="true" className="pointer-events-none invisible absolute left-0 top-0 h-0 overflow-hidden">
        <div ref={ruler} className="flex w-max">
          {items.map((item) => (
            <span key={item.id} className={`${TAB_CLASS} font-medium`}>
              <TabLabel item={item} />
            </span>
          ))}
          <span className={`${TAB_CLASS} gap-1`}>
            more <ChevronDown className="h-3.5 w-3.5" />
            <span className="font-mono text-xs">0</span>
          </span>
        </div>
      </div>
    </nav>
  )
}

function MoreViews({ items, onSelect }: { items: readonly TabItem[]; onSelect: (id: string) => void }) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const alert = items.reduce((sum, item) => sum + (item.alert ?? 0), 0)

  const close = useCallback((returnFocus: boolean) => {
    setOpen(false)
    if (returnFocus) button.current?.focus()
  }, [])

  useEffect(() => {
    if (!open) return
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node
      if (!menu.current?.contains(target) && !button.current?.contains(target)) close(false)
    }
    document.addEventListener("pointerdown", onPointer)
    return () => document.removeEventListener("pointerdown", onPointer)
  }, [open, close])

  const onMenuKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const entries = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
    const index = entries.indexOf(document.activeElement as HTMLElement)
    const move = (to: number) => {
      event.preventDefault()
      entries[(to + entries.length) % entries.length]?.focus()
    }
    if (event.key === "ArrowDown") move(index + 1)
    else if (event.key === "ArrowUp") move(index - 1)
    else if (event.key === "Home") move(0)
    else if (event.key === "End") move(entries.length - 1)
    else if (event.key === "Escape") {
      event.preventDefault()
      close(true)
    } else if (event.key === "Tab") close(false)
  }

  return (
    <div className="relative flex shrink-0 items-stretch">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        className={`${TAB_CLASS} gap-1 border-transparent ${open ? "text-slate-100" : "text-slate-400 hover:text-slate-100"}`}
      >
        more
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
        {alert > 0 ? <span className="font-mono text-xs text-rose-400">{alert}</span> : null}
      </button>
      {open ? (
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label="More views"
          onKeyDown={onMenuKey}
          className="absolute left-0 top-full z-40 mt-1 min-w-48 rounded-lg border border-slate-800 bg-slate-900 p-1 shadow-xl shadow-black/40"
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              tabIndex={-1}
              onClick={() => {
                close(false)
                onSelect(item.id)
              }}
              className="flex w-full items-center justify-between gap-4 rounded px-3 py-2 text-left text-sm text-slate-300 outline-none hover:bg-slate-800 focus-visible:bg-slate-800 focus-visible:text-white"
            >
              {item.label}
              {item.alert ? (
                <span className="font-mono text-xs text-rose-400">{item.alert}</span>
              ) : item.count !== undefined ? (
                <span className="font-mono text-xs text-slate-400">{item.count}</span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

/**
 * When the story was saved, in this reader's own clock once the page is in the
 * browser: the time when it was today, the day otherwise. The server has no
 * idea of the reader's zone, so its render (and the first one here) uses UTC
 * and the mounted one corrects it.
 */
export function savedLabel(stamp: string, local: boolean): string {
  if (!local) return stamp.slice(0, 10) === new Date().toISOString().slice(0, 10) ? stamp.slice(11, 16) : stamp.slice(5, 10)
  const when = new Date(stamp)
  if (Number.isNaN(when.getTime())) return stamp.slice(5, 16).replace("T", " ")
  const pad = (value: number) => String(value).padStart(2, "0")
  return when.toDateString() === new Date().toDateString()
    ? `${pad(when.getHours())}:${pad(when.getMinutes())}`
    : `${pad(when.getMonth() + 1)}-${pad(when.getDate())}`
}

/** The full save time for a title, in the reader's clock once mounted. */
export function savedTitle(stamp: string, local: boolean): string {
  const when = new Date(stamp)
  return local && !Number.isNaN(when.getTime()) ? when.toLocaleString() : `${stamp.slice(0, 16).replace("T", " ")} UTC`
}

/** True once the component is in the browser, for what only the browser knows. */
export function useMounted(): boolean {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  return mounted
}

/**
 * Where the work stands, in a dot and two words. The beat count is the
 * storybeats tab's own number and the structure is on the overview, so both
 * sit in the title with the full time of the save. The time shows where the row
 * has room; a save's message shows at every width, since a refused save that
 * only turned a dot red would say nothing.
 */
export function SaveState({
  dirty,
  stamp,
  detail,
  message,
}: {
  dirty: boolean
  /** ISO time of the last save. */
  stamp: string
  /** What the title adds: beats and structure. */
  detail: string
  message: { kind: "ok" | "warn" | "error"; text: string } | null
}) {
  const local = useMounted()
  const text = dirty ? "unsaved" : `saved ${savedLabel(stamp, local)}`
  const tone = message?.kind === "error" ? "bg-rose-500" : dirty ? "bg-amber-400" : "bg-emerald-500/70"
  const messageTone =
    message?.kind === "ok" ? "text-emerald-400" : message?.kind === "warn" ? "text-amber-400" : "text-rose-400"
  return (
    <span
      className="flex min-w-0 items-center gap-2 font-mono text-xs text-slate-400"
      title={`${detail} · saved ${savedTitle(stamp, local)}${message ? `\n${message.text}` : ""}`}
    >
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${tone}`} />
      {message ? (
        // The live region in the studio announces it; this is for eyes.
        <span aria-hidden="true" className={`max-w-[10rem] truncate xl:max-w-[16rem] ${messageTone}`}>
          {message.text}
        </span>
      ) : (
        // "Today" is decided by the clock, which can cross midnight between the server's render and this one.
        <span suppressHydrationWarning className="sr-only xl:not-sr-only xl:whitespace-nowrap">
          {text}
        </span>
      )}
    </span>
  )
}

/** The studio's on/off control, drawn as a track and a knob. */
export function Switch({
  checked,
  onChange,
  disabled = false,
  label,
  children,
  className = "",
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  /** The switch's name, when the visible text beside it is not enough. */
  label?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`flex cursor-pointer items-center justify-between gap-3 ${disabled ? "cursor-not-allowed opacity-60" : ""} ${className}`}>
      {children}
      <input
        type="checkbox"
        role="switch"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="relative h-5 w-9 shrink-0 rounded-full bg-slate-800 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-slate-400 after:transition-transform after:content-[''] peer-checked:bg-indigo-600 peer-checked:after:translate-x-4 peer-checked:after:bg-white peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-400"
      />
    </label>
  )
}

/** A square icon control in the studio row or on a canvas. */
export function ChromeButton({
  icon: Icon,
  label,
  pressed,
  title,
  className = "flex",
  badge = false,
  ref,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-label" | "aria-pressed"> & {
  ref?: Ref<HTMLButtonElement>
  icon: LucideIcon
  label: string
  /** Omitted for a button that opens something rather than switching a state. */
  pressed?: boolean
  /** Carries the display: "flex" by default, "hidden lg:flex" to show it on a wide screen only. */
  className?: string
  /** A dot in the corner: something new behind this control. */
  badge?: boolean
}) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={title ?? label}
      {...rest}
      className={`relative h-8 w-8 shrink-0 items-center justify-center rounded text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-100 disabled:opacity-40 disabled:hover:bg-transparent aria-pressed:text-indigo-300 ${className}`}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {badge ? (
        <span aria-hidden="true" className="absolute right-1 top-1 h-2 w-2 rounded-full bg-pink-500 ring-2 ring-slate-950" />
      ) : null}
    </button>
  )
}

/**
 * The rings' switch, beside the canvas it stills. While the system asks for
 * reduced motion the rings are already still and the switch says why.
 */
export function MotionToggle({
  motion,
  reduced,
  onToggle,
}: {
  motion: boolean
  reduced: boolean
  onToggle: () => void
}) {
  return (
    <ChromeButton
      icon={motion ? Pause : Play}
      label="Ring animation"
      pressed={motion}
      disabled={reduced}
      onClick={onToggle}
      title={
        reduced
          ? "Your system asks for reduced motion"
          : motion
            ? "Stop the ring animation (m)"
            : "Start the ring animation (m)"
      }
    />
  )
}

/**
 * A canvas's controls, in its empty top corner. A sibling of the canvas frame,
 * never inside it: the frame clips its overflow, and a panel opened from here
 * would be cut at the frame's edge. First in the DOM so Tab reaches it before
 * the canvas.
 */
export function CanvasToolbar({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="absolute right-2 top-2 z-10 hidden items-center gap-1 rounded-md border border-slate-800 bg-slate-950/90 p-1 [@media(min-width:768px)_and_(min-height:501px)]:flex"
    >
      {children}
    </div>
  )
}

/** A toolbar button that opens a panel of explanation under the toolbar. */
export function ToolbarDisclosure({
  label,
  trigger,
  className = "",
  children,
}: {
  /** The accessible name and the panel's title. */
  label: string
  /** What the button shows. */
  trigger: ReactNode
  className?: string
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node
      if (!panel.current?.contains(target) && !button.current?.contains(target)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener("pointerdown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  return (
    <div className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        title={label}
        onClick={() => setOpen((value) => !value)}
        className={`flex h-8 items-center gap-1 rounded px-2 font-mono text-[10px] uppercase tracking-widest transition-colors hover:bg-slate-800 ${className}`}
      >
        {trigger}
      </button>
      <div
        ref={panel}
        id={panelId}
        hidden={!open}
        className="absolute right-0 top-full z-20 mt-2 max-h-[60vh] w-80 overflow-auto rounded-lg border border-slate-800 bg-slate-900 p-3 text-left shadow-xl shadow-black/40"
      >
        {children}
      </div>
    </div>
  )
}

export interface Shortcut {
  keys: string
  does: string
}

/**
 * The single-key shortcuts, and the switch that turns them off. Opened from
 * its button it hangs under that button; opened by "?" where the button is not
 * drawn, it sits at the top right of the screen. Closing gives focus back to
 * whatever had it.
 */
export function ShortcutsPanel({
  shortcuts,
  enabled,
  onEnabledChange,
  onClose,
  anchored,
}: {
  shortcuts: readonly Shortcut[]
  enabled: boolean
  onEnabledChange: (enabled: boolean) => void
  onClose: () => void
  /** Drawn inside a positioned wrapper around its button, rather than fixed. */
  anchored: boolean
}) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    panel.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    // The button that toggles the panel closes it itself; closing here too
    // would let its click open the panel again.
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element
      if (!panel.current?.contains(target) && !target.closest?.("[data-ncp-shortcuts-toggle]")) onClose()
    }
    document.addEventListener("keydown", onKey)
    document.addEventListener("pointerdown", onPointer)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.removeEventListener("pointerdown", onPointer)
      // Only when focus was still in the panel: a click elsewhere has put it
      // where the reader wanted it.
      const inside = panel.current?.contains(document.activeElement) || document.activeElement === document.body
      if (inside && opener?.isConnected) opener.focus()
    }
  }, [onClose])

  return (
    <div
      ref={panel}
      role="dialog"
      aria-label="Keyboard shortcuts"
      tabIndex={-1}
      className={`${anchored ? "absolute right-0 top-full mt-1" : "fixed right-4 top-14"} z-50 w-72 rounded-lg border border-slate-800 bg-slate-900 p-3 text-sm text-slate-300 shadow-xl shadow-black/40 outline-none`}
    >
      <p className="mb-2 font-mono text-[10px] uppercase tracking-widest text-slate-400">Keyboard shortcuts</p>
      <ul className="space-y-1">
        <li className="flex justify-between gap-3">
          <span>Save</span>
          <kbd className="font-mono text-xs text-slate-400">Ctrl S</kbd>
        </li>
        {shortcuts.map((shortcut) => (
          <li key={shortcut.keys} className={`flex justify-between gap-3 ${enabled ? "" : "opacity-60"}`}>
            <span>{shortcut.does}</span>
            <kbd className="font-mono text-xs text-slate-400">{shortcut.keys}</kbd>
          </li>
        ))}
      </ul>
      <Switch checked={enabled} onChange={onEnabledChange} className="mt-3 border-t border-slate-800 pt-3 text-xs text-slate-300">
        single-key shortcuts
      </Switch>
      <p className="mt-2 text-[11px] leading-snug text-slate-400">
        Keys do nothing while you type in a field. <kbd className="font-mono">?</kbd> opens this list either way.
      </p>
    </div>
  )
}
