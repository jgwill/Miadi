import Link from "next/link"
import type { OpenAttention } from "../lib/attention"
import { PALETTE, FONT_MONO } from "../lib/theme"

/**
 * The board of everything across the chronicle that NEEDS A HUMAN — rendered
 * as a view of the explorer, beside Lineage Web / Almanac / Operator Console,
 * so the count stays in sight on the tab and the list is entered on purpose
 * instead of standing between the reader and the chronicle. A quiet board
 * still renders: "nothing waits" is a true statement, not a hidden one.
 * Each item links into its episode room.
 */
export function AttentionBoard({ items, total }: { items: OpenAttention[]; total?: number }) {
  const all = total ?? items.length
  const quiet = all === 0
  const count = quiet
    ? "nothing open"
    : items.length === all
      ? `${all} open · newest first`
      : `${items.length} of ${all} open · newest first`
  return (
    <section
      aria-label="Needs attention"
      style={{
        border: `1px solid ${quiet ? PALETTE.border : `${PALETTE.accent}55`}`,
        borderLeft: `4px solid ${quiet ? PALETTE.border : PALETTE.accent}`,
        borderRadius: 8,
        background: quiet ? PALETTE.panelAlt : `${PALETTE.accent}0d`,
        padding: "14px 18px",
      }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 10 }}>
        <span style={{ fontSize: 15, fontWeight: 700, color: PALETTE.text }}>
          Needs your attention
        </span>
        <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.textDim }}>{count}</span>
      </div>
      {items.length === 0 ? (
        <div style={{ fontSize: 13, color: PALETTE.muted }}>
          {quiet
            ? "Every ATTENTION item in the chronicle is answered."
            : "No open item matches this search."}
        </div>
      ) : (
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
          {items.map((item) => (
            <li key={`${item.episode}:${item.id}`}>
              <Link
                href={`/chronicle/${encodeURIComponent(item.episode)}`}
                style={{ textDecoration: "none", color: "inherit" }}
              >
                <div style={{ display: "flex", gap: 10, alignItems: "baseline", flexWrap: "wrap" }}>
                  <span style={{ fontSize: 14, fontWeight: 600, color: PALETTE.text }}>
                    {item.question}
                  </span>
                  {item.asked && (
                    <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.textDim }}>
                      {item.asked}
                    </span>
                  )}
                </div>
                {item.unlocks && (
                  <div style={{ fontSize: 12.5, color: PALETTE.textDim, marginTop: 2 }}>
                    unlocks: {item.unlocks}
                  </div>
                )}
                <div style={{ fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.textDim, marginTop: 2 }}>
                  {item.episode}
                  {item.registration && item.registration !== "registered" && (
                    <span style={{ marginLeft: 8, color: PALETTE.accent }}>wheel: {item.registration}</span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
