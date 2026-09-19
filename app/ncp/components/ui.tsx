// The studio's own visual language, kept in one file.
//
// The prototype this studio is modelled on is a dark slate room with indigo,
// purple and pink accents, and its information design is what made it readable:
// an eyebrow over a heading, an illustration set in italics and quotes, a
// function named in a monospace chip, a tone shown as a letter and a colour.
// These primitives carry that, so a panel stays short and every surface agrees.
//
// The classes are literal slate/indigo rather than the portal's semantic tokens
// on purpose: this is a room with its own light, and the rest of the portal
// keeps its own.
import type React from "react"

/** The three tone axes, in the ring order the graph draws them. */
export const TONE_AXES = ["abstraction", "spatial", "temporal"] as const
export type ToneAxis = (typeof TONE_AXES)[number]

export const AXIS_LETTER: Record<ToneAxis, string> = {
  abstraction: "A",
  spatial: "S",
  temporal: "T",
}

/** Accent per axis, matching the graph's rings. */
export const AXIS_ACCENT: Record<ToneAxis, string> = {
  abstraction: "text-indigo-400",
  spatial: "text-pink-400",
  temporal: "text-cyan-400",
}

export function Card({
  children,
  className = "",
  focused = false,
  onClick,
}: {
  children: React.ReactNode
  className?: string
  focused?: boolean
  onClick?: () => void
}) {
  return (
    <div
      onClick={onClick}
      className={`rounded-xl border bg-slate-900 transition-all ${
        focused
          ? "border-indigo-500 ring-1 ring-indigo-500/50 shadow-[0_0_20px_rgba(99,102,241,0.15)]"
          : "border-slate-800 hover:border-slate-700"
      } ${className}`}
    >
      {children}
    </div>
  )
}

/** A small uppercase label that names what the thing below it is. */
export function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="block text-[10px] font-bold uppercase tracking-widest text-slate-500">{children}</span>
  )
}

/** A monospace chip — a narrative function, a point of view, a dialect. */
export function Chip({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode
  tone?: "neutral" | "indigo" | "emerald" | "amber" | "rose"
}) {
  const tones = {
    neutral: "border-slate-800 bg-slate-950 text-slate-400",
    indigo: "border-indigo-500/20 bg-indigo-500/10 text-indigo-400",
    emerald: "border-emerald-500/20 bg-emerald-500/10 text-emerald-400",
    amber: "border-amber-500/20 bg-amber-500/10 text-amber-400",
    rose: "border-rose-500/20 bg-rose-500/10 text-rose-400",
  } as const
  return (
    <span className={`rounded border px-2 py-0.5 font-mono text-[10px] uppercase ${tones[tone]}`}>{children}</span>
  )
}

/** An illustration, the way the prototype set it: italic, quoted, quiet. */
export function Illustration({ children }: { children: React.ReactNode }) {
  return <p className="text-xs italic leading-relaxed text-slate-500">&ldquo;{children}&rdquo;</p>
}

/** The tone triad as three letters and three colours. */
export function ToneChips({
  tones,
}: {
  tones?: { abstraction?: string; spatial?: string; temporal?: string }
}) {
  if (!tones) {
    return <span className="font-mono text-[10px] uppercase tracking-widest text-slate-600">no tones</span>
  }
  return (
    <span className="flex flex-wrap gap-2">
      {TONE_AXES.map((axis) => (
        <span
          key={axis}
          className="flex items-center gap-1 rounded border border-slate-800 bg-slate-950 px-2 py-1 text-[10px] text-slate-400"
          title={axis}
        >
          <span className={`font-bold ${AXIS_ACCENT[axis]}`}>{AXIS_LETTER[axis]}:</span>
          {tones[axis] ?? "—"}
        </span>
      ))}
    </span>
  )
}

/** A heading with the indigo bar the prototype put beside a narrative title. */
export function StudioHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-4 flex items-center gap-2 text-xl font-bold text-white">
      <span className="h-6 w-2 rounded-full bg-indigo-500" />
      {children}
    </h3>
  )
}

/** A labelled value, as the metadata card shows it. */
export function Field({
  label,
  children,
  className = "",
}: {
  label: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      <label className="mb-1 block text-xs font-semibold uppercase text-slate-500">{label}</label>
      <div className="text-slate-200">{children}</div>
    </div>
  )
}

/**
 * A text input in the studio's own light.
 *
 * Fields are 16px on a phone and 14px above it: iOS Safari zooms the whole page
 * into any focused field smaller than 16px, and a page that zooms on every tap
 * into a form has to be pinched back out before the next one.
 */
export function StudioInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const { className = "", ...rest } = props
  return (
    <input
      {...rest}
      className={`w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-base text-slate-200 sm:text-sm outline-none transition-colors focus:border-indigo-500 disabled:opacity-60 ${className}`}
    />
  )
}

export function StudioTextarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { className = "", ...rest } = props
  return (
    <textarea
      {...rest}
      className={`w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-base leading-relaxed text-slate-300 sm:text-sm outline-none transition-colors focus:border-indigo-500 disabled:opacity-60 ${className}`}
    />
  )
}

export function StudioSelect(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const { className = "", children, ...rest } = props
  return (
    <select
      {...rest}
      className={`w-full rounded border border-slate-700 bg-slate-950 px-3 py-2 text-base text-slate-200 sm:text-sm outline-none transition-colors focus:border-indigo-500 disabled:opacity-60 ${className}`}
    >
      {children}
    </select>
  )
}

export function StudioButton({
  children,
  variant = "ghost",
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  const variants = {
    primary: "bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-40",
    ghost: "border border-slate-700 text-slate-300 hover:border-slate-600 hover:text-white disabled:opacity-40",
    danger: "border border-slate-800 text-rose-400 hover:border-rose-500/50 hover:text-rose-300 disabled:opacity-40",
  } as const
  const { className = "", ...props } = rest
  return (
    <button
      {...props}
      className={`min-h-10 rounded px-3 py-2 text-sm font-medium transition-colors sm:min-h-0 sm:py-1.5 ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  )
}

/** A bar that says how much of something is filled in. */
export function Meter({ label, value }: { label: string; value: number }) {
  const percent = Math.round(value * 100)
  return (
    <li className="flex items-center gap-3">
      <span className="w-24 shrink-0 font-mono text-xs text-slate-500 sm:w-28">{label}</span>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
        <span
          className="block h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500"
          style={{ width: `${percent}%` }}
        />
      </span>
      <span className="w-10 text-right font-mono text-xs text-slate-400">{percent}%</span>
    </li>
  )
}

/**
 * Where a card's small actions (move, edit, remove) sit.
 *
 * On a device that can hover they float at the card's top-right corner and wait
 * for the card to be hovered or focused, as before. A touch screen has no
 * hover, so hiding them until hover hid them for good — the only way to edit a
 * perspective on a phone was to already know an invisible button was there.
 * There they become the card's last row, always shown, sized for a thumb, and
 * clear of the text above them. Render the rail after the card's content.
 */
export const CARD_ACTIONS =
  "flex gap-1 transition-opacity [@media(hover:none)]:mt-3 [@media(hover:none)]:justify-end [@media(hover:none)]:border-t [@media(hover:none)]:border-slate-800 [@media(hover:none)]:pt-2 [@media(hover:hover)]:absolute [@media(hover:hover)]:right-2 [@media(hover:hover)]:top-2 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100"

/** One button in the action rail: 40px on touch, compact where a pointer is precise. */
export const CARD_ACTION =
  "flex h-10 w-10 items-center justify-center rounded text-slate-500 hover:bg-slate-800 hover:text-indigo-400 disabled:opacity-30 [@media(hover:hover)]:h-7 [@media(hover:hover)]:w-7"
