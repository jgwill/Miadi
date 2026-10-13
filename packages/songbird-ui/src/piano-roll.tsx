/**
 * The piano roll of a sung take, drawn from `layoutTake`.
 *
 * Colours are CSS variables with fallbacks, so a host skins the roll without
 * touching it: `--sbtc-edge`, `--sbtc-faint`, `--sbtc-good` (in tune),
 * `--sbtc-off` (off by more than 15 cents), `--sbtc-ground` (a block's label),
 * `--sbtc-record` (the playhead).
 */

import { layoutTake, TOP_PAD, BOTTOM_PAD, type LayoutBlock, type LayoutNote, type TakeLayout } from "@miadi/songbird"

export interface PianoRollProps {
  notes: readonly LayoutNote[]
  /** The sung positions, when alignment moved them; drawn as ghosts. */
  rawNotes?: readonly LayoutNote[]
  bpm?: number
  aligned?: boolean
  /** viewBox width. Default 560. */
  width?: number
  /** Seconds into the take; the playhead is hidden when absent. */
  playhead?: number | null
  /** A block was pressed; the card auditions the note. */
  onNote?: (block: LayoutBlock) => void
  /** Default `Piano roll of the sung take`. */
  label?: string
}

const mono = { fontFamily: "ui-monospace, Menlo, monospace" }

export function PianoRoll({ notes, rawNotes, bpm, aligned, width = 560, playhead = null, onNote, label = "Piano roll of the sung take" }: PianoRollProps) {
  const layout: TakeLayout = layoutTake(notes, { width, ...(rawNotes ? { rawNotes } : {}), ...(bpm ? { bpm } : {}), aligned: !!aligned })
  const playheadX = typeof playhead === "number" && playhead >= 0 && playhead <= layout.duration ? layout.labelPad + playhead * layout.px : null
  return (
    <div className="sbtc-roll">
      <svg viewBox={`0 0 ${layout.width} ${layout.height}`} role="img" aria-label={label} style={{ minWidth: 480 }}>
        {layout.rows.map((row) => (
          <g key={`row-${row.midi}`}>
            <line x1={layout.labelPad} y1={row.y} x2={layout.width} y2={row.y} stroke="var(--sbtc-edge, rgba(148,163,184,0.15))" strokeWidth={1} />
            <text x={layout.labelPad - 8} y={row.y + 4} textAnchor="end" fontSize={11} fill="var(--sbtc-faint, #64748b)" style={mono}>
              {row.name}
            </text>
          </g>
        ))}
        {layout.beats.map((beat) => (
          <g key={`beat-${beat.label}`} className="sbtc-beat">
            <line
              x1={beat.x}
              y1={TOP_PAD - 6}
              x2={beat.x}
              y2={layout.height - BOTTOM_PAD + 6}
              stroke="var(--sbtc-edge, rgba(148,163,184,0.25))"
              strokeWidth={1}
              strokeDasharray="2 5"
            />
            <text x={beat.x} y={layout.height - 8} textAnchor="middle" fontSize={10} fill="var(--sbtc-faint, #64748b)" style={mono}>
              {beat.label}
            </text>
          </g>
        ))}
        {layout.ghosts.map((ghost, i) => (
          <rect
            key={`ghost-${i}`}
            className="sbtc-ghost"
            x={ghost.x}
            y={ghost.y}
            width={ghost.w}
            height={ghost.h}
            rx={4}
            fill="none"
            stroke="var(--sbtc-faint, #64748b)"
            strokeDasharray="3 3"
            strokeWidth={1}
          />
        ))}
        {layout.blocks.map((block, i) => (
          <g key={`note-${i}`}>
            <rect
              className={block.inTune ? "sbtc-block sbtc-in-tune" : "sbtc-block sbtc-off-tune"}
              x={block.x}
              y={block.y}
              width={block.w}
              height={block.h}
              rx={4}
              fill={block.inTune ? "var(--sbtc-good, #10b981)" : "var(--sbtc-off, #f59e0b)"}
              style={onNote ? { cursor: "pointer" } : undefined}
              onClick={onNote ? () => onNote(block) : undefined}
            >
              <title>{`${block.name} · ${block.cents >= 0 ? "+" : ""}${block.cents} cents · ${block.duration.toFixed(2)}s`}</title>
            </rect>
            {block.w >= 26 ? (
              <text x={block.x + block.w / 2} y={block.y + 12} textAnchor="middle" fontSize={10} fill="var(--sbtc-ground, #0f172a)" style={{ ...mono, pointerEvents: "none" }}>
                {block.name}
              </text>
            ) : null}
          </g>
        ))}
        {playheadX !== null ? (
          <line
            className="sbtc-playhead"
            x1={playheadX}
            y1={TOP_PAD - 6}
            x2={playheadX}
            y2={layout.height - BOTTOM_PAD + 6}
            stroke="var(--sbtc-record, #ef4444)"
            strokeWidth={1.5}
          />
        ) : null}
      </svg>
    </div>
  )
}
