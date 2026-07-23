"use client"

import Link from "next/link"
import { useState } from "react"
import { MAP_SURFACES, HUB, ACCENT_NODE } from "../_data/surfaces"

/**
 * The Atlas — a clickable constellation you land on when you enter the docs.
 *
 * Layout is coordinate-driven, not measured: connector lines are drawn in an
 * SVG whose viewBox is 0–100 in both axes with `preserveAspectRatio="none"`,
 * and the HTML nodes are absolutely positioned at the same percent coords, so
 * lines and nodes stay aligned at every viewport without any runtime layout
 * math. `vector-effect="non-scaling-stroke"` keeps strokes crisp under the
 * non-uniform scale. Navigation is real client-side routing via <Link>.
 */
export function AtlasMap() {
  const [active, setActive] = useState<string | null>(null)

  return (
    <div className="relative w-full aspect-[4/5] sm:aspect-[16/9] max-w-3xl mx-auto select-none">
      {/* Connectors */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        {MAP_SURFACES.map((s) => {
          const lit = active === s.id
          return (
            <line
              key={s.id}
              x1={HUB.x}
              y1={HUB.y}
              x2={s.x}
              y2={s.y}
              stroke={s.hex}
              strokeWidth={lit ? 2 : 1}
              strokeOpacity={lit ? 0.9 : 0.28}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              strokeDasharray="1 3"
              style={{ transition: "stroke-opacity 0.2s, stroke-width 0.2s" }}
            />
          )
        })}
      </svg>

      {/* Hub */}
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{ left: `${HUB.x}%`, top: `${HUB.y}%` }}
      >
        <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-neutral-600 bg-neutral-900 shadow-[0_0_40px_-8px_rgba(212,168,67,0.5)] md:h-20 md:w-20">
          <span className="pointer-events-none absolute inline-flex h-full w-full animate-ping rounded-full border border-amber-400/30" />
          <div className="text-center">
            <div className="text-lg md:text-xl">{HUB.glyph}</div>
            <div className="font-mono text-[9px] uppercase tracking-widest text-neutral-400 md:text-[10px]">
              {HUB.label}
            </div>
          </div>
        </div>
      </div>

      {/* Nodes */}
      {MAP_SURFACES.map((s) => {
        const a = ACCENT_NODE[s.accent]
        return (
          <Link
            key={s.id}
            href={s.href}
            onMouseEnter={() => setActive(s.id)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(s.id)}
            onBlur={() => setActive(null)}
            className="group absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none"
            style={{ left: `${s.x}%`, top: `${s.y}%` }}
          >
            <div
              className={`flex w-[104px] flex-col items-center gap-1 rounded-xl border bg-neutral-900/90 px-2.5 py-2 text-center backdrop-blur transition-all duration-200 group-hover:-translate-y-0.5 group-hover:bg-neutral-900 group-focus-visible:ring-2 group-focus-visible:ring-white/40 md:w-32 md:px-3 md:py-2.5 ${a.border}`}
            >
              <div className="flex items-center gap-1.5">
                <span className="text-base md:text-lg">{s.glyph}</span>
                <span className={`font-mono text-xs font-semibold md:text-sm ${a.text}`}>
                  {s.label}
                </span>
              </div>
              <span className="text-[10px] leading-snug text-neutral-500 md:text-[11px]">
                {s.tagline}
              </span>
              {s.status && (
                <span
                  className={`mt-0.5 inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wide text-neutral-400`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${a.ring}`} />
                  {s.status}
                </span>
              )}
            </div>
          </Link>
        )
      })}
    </div>
  )
}
