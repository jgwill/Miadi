import Link from "next/link"
import type { OpenAttention } from "../lib/attention"
import { PALETTE, FONT_MONO } from "../lib/theme"

/**
 * The board of everything across the chronicle that NEEDS A HUMAN — rendered
 * above the explorer so it is the first thing William meets, and absent
 * entirely when nothing waits (a quiet board is a true statement, not a
 * hidden one). Server component; each item links into its episode room.
 */
export function AttentionBoard({ items }: { items: OpenAttention[] }) {
  if (items.length === 0) return null
  return (
    <section
      aria-label="Needs attention"
      style={{
        maxWidth: 1080,
        margin: "0 auto",
        padding: "20px 24px 0",
      }}
    >
      <div
        style={{
          border: `1px solid ${PALETTE.accent}55`,
          borderLeft: `4px solid ${PALETTE.accent}`,
          borderRadius: 8,
          background: `${PALETTE.accent}0d`,
          padding: "14px 18px",
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 10 }}>
          <span style={{ fontSize: 15, fontWeight: 700, color: PALETTE.text }}>
            Needs your attention
          </span>
          <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.textDim }}>
            {items.length} open · newest first
          </span>
        </div>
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
      </div>
    </section>
  )
}
