"use client"

import { useState } from "react"
import { PIPELINE, THREADS, AGENTS, DIRECTION_BADGE, type PipelineStage } from "./_data"

const THREAD_COLORS: Record<string, string> = {
  "continuity-keeper":       "#DC143C",
  "protocol-steward":        "#d4a843",
  "orchestration-architect": "#d4d4d4",
}

function StageDetail({ stage }: { stage: PipelineStage }) {
  const dir = DIRECTION_BADGE[stage.direction]
  const agent = stage.agent ? AGENTS.find(a => a.id === stage.agent) : null
  return (
    <div className="mt-3 p-4 bg-neutral-950 rounded-lg border border-neutral-700 space-y-3 text-xs">
      <p className="text-neutral-300 leading-relaxed">{stage.desc}</p>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="font-mono tracking-widest uppercase mb-1 text-neutral-500" style={{ fontSize: 9 }}>Artifact</div>
          <div className="font-mono" style={{ color: dir.color }}>{stage.artifact}</div>
        </div>
        <div>
          <div className="font-mono tracking-widest uppercase mb-1 text-neutral-500" style={{ fontSize: 9 }}>Agent</div>
          <div className="font-mono text-neutral-300">{agent ? agent.name : "human input"}</div>
        </div>
      </div>
      {agent && (
        <div>
          <div className="font-mono tracking-widest uppercase mb-1 text-neutral-500" style={{ fontSize: 9 }}>Mandate</div>
          <p className="text-neutral-400 leading-relaxed">{agent.mandate}</p>
        </div>
      )}
    </div>
  )
}

function Station({ stage, index, openId, setOpenId }: {
  stage: PipelineStage
  index: number
  openId: string | null
  setOpenId: (id: string | null) => void
}) {
  const dir = DIRECTION_BADGE[stage.direction]
  const agent = stage.agent ? AGENTS.find(a => a.id === stage.agent) : null
  const isOpen = openId === stage.id

  return (
    <div className="flex-shrink-0 w-36">
      <button
        onClick={() => setOpenId(isOpen ? null : stage.id)}
        className={`w-full h-40 rounded-xl border text-left p-3 flex flex-col transition-all ${
          isOpen ? "bg-neutral-800" : "bg-neutral-900 hover:bg-neutral-800/60"
        }`}
        style={{ borderColor: isOpen ? dir.color : "#404040", borderTop: `3px solid ${dir.color}` }}
      >
        <div className="font-mono text-[10px] tracking-widest uppercase mb-1.5" style={{ color: dir.color }}>
          {String(index + 1).padStart(2, "0")}
        </div>
        <div className="font-semibold text-sm text-neutral-100 leading-tight mb-auto">{stage.label}</div>
        <div className="font-mono text-[10px] text-neutral-500 truncate">{stage.artifact}</div>
        <div className="font-mono text-[11px] mt-1 truncate" style={{ color: agent ? dir.color : "#595959" }}>
          {agent ? agent.name.replace(" & ", " · ") : "human input"}
        </div>
      </button>
      {isOpen && <StageDetail stage={stage} />}
    </div>
  )
}

export function RISERail() {
  const [openId, setOpenId] = useState<string | null>(null)

  const stW = 144
  const gap = 16
  const totalW = PIPELINE.length * stW + (PIPELINE.length - 1) * gap
  const stH = 160

  const xOf = (id: string) => {
    const i = PIPELINE.findIndex(s => s.id === id)
    return i * (stW + gap) + stW / 2
  }

  return (
    <div className="space-y-4">
      {/* Horizontal stage rail */}
      <div className="overflow-x-auto pb-2">
        <div className="flex gap-4 w-max relative">
          {/* SVG connector arrows drawn behind cards */}
          <svg
            width={totalW} height={stH}
            className="absolute inset-0 pointer-events-none"
            style={{ zIndex: 0 }}
          >
            {PIPELINE.slice(0, -1).map((_s, i) => {
              const x1 = i * (stW + gap) + stW
              const x2 = x1 + gap
              const y = stH / 2
              return (
                <g key={i}>
                  <line x1={x1 - 2} x2={x2 + 2} y1={y} y2={y} stroke="#404040" strokeWidth={1.5} />
                  <polygon points={`${x2},${y - 4} ${x2 + 6},${y} ${x2},${y + 4}`} fill="#404040" />
                </g>
              )
            })}
          </svg>
          <div className="flex gap-4" style={{ zIndex: 1 }}>
            {PIPELINE.map((stage, i) => (
              <Station key={stage.id} stage={stage} index={i} openId={openId} setOpenId={setOpenId} />
            ))}
          </div>
        </div>
      </div>

      {/* Sideband threads */}
      <div className="overflow-x-auto">
        <div style={{ width: totalW, minWidth: totalW }}>
          <div className="font-mono text-[10px] tracking-widest uppercase text-neutral-600 mb-2">Sideband threads</div>
          <svg width={totalW} height={110} className="block">
            {THREADS.map((thread, ti) => {
              const y = 18 + ti * 36
              const agent = AGENTS.find(a => a.id === thread.agent)
              const color = THREAD_COLORS[thread.agent] || "#d4a843"
              const xs = thread.watches.map(xOf).sort((a, b) => a - b)
              const x0 = xs[0]
              const xN = xs[xs.length - 1]
              return (
                <g key={thread.id}>
                  <line x1={x0} x2={xN} y1={y} y2={y} stroke={color} strokeWidth={1.5} strokeDasharray="5 4" opacity={0.55} />
                  {xs.map(x => (
                    <circle key={x} cx={x} cy={y} r={4} fill={color} />
                  ))}
                  <text x={x0 - 10} y={y + 4} textAnchor="end" fill={color}
                    fontFamily="ui-monospace, monospace" fontSize={10} letterSpacing="0.06em">
                    {agent ? agent.name.toLowerCase().replace(/\s+/g, "-") : thread.label}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>
      </div>
    </div>
  )
}
