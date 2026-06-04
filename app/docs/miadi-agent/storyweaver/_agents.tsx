"use client"

import { useState } from "react"
import { AGENTS, PHASES, DIRECTION_BADGE, type Agent } from "./_data"

function AgentDetail({ agent }: { agent: Agent }) {
  const dir = DIRECTION_BADGE[agent.direction]
  return (
    <div className="mt-3 p-4 bg-neutral-950 rounded-lg border border-neutral-700 space-y-3 text-xs">
      <div>
        <div className="font-mono tracking-widest uppercase mb-1" style={{ color: dir.color, fontSize: 9 }}>Mandate</div>
        <p className="text-neutral-300 leading-relaxed">{agent.mandate}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="font-mono tracking-widest uppercase mb-1 text-neutral-500" style={{ fontSize: 9 }}>Inputs</div>
          <div className="space-y-0.5">
            {agent.inputs.map(i => <div key={i} className="font-mono text-neutral-400">{i}</div>)}
          </div>
        </div>
        <div>
          <div className="font-mono tracking-widest uppercase mb-1 text-neutral-500" style={{ fontSize: 9 }}>Outputs</div>
          <div className="space-y-0.5">
            {agent.outputs.map(o => <div key={o} className="font-mono text-neutral-400">{o}</div>)}
          </div>
        </div>
      </div>
      <div>
        <div className="font-mono tracking-widest uppercase mb-1 text-neutral-500" style={{ fontSize: 9 }}>Handoff</div>
        <p className="text-neutral-400 leading-relaxed">{agent.handoff}</p>
      </div>
      <div>
        <div className="font-mono tracking-widest uppercase mb-1 text-neutral-500" style={{ fontSize: 9 }}>Working Rules</div>
        <ul className="space-y-1">
          {agent.working_rules.map((r, i) => (
            <li key={i} className="text-neutral-400 flex gap-2"><span className="text-neutral-600">·</span>{r}</li>
          ))}
        </ul>
      </div>
      {agent.respects.length > 0 && (
        <div className="flex gap-2 flex-wrap pt-1 border-t border-neutral-800">
          {agent.respects.map(r => (
            <span key={r} className="font-mono px-2 py-0.5 rounded-full border text-[9px] tracking-widest uppercase"
              style={{ borderColor: dir.color, color: dir.color }}>
              {r}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

function AgentCard({ agent, openId, setOpenId }: { agent: Agent; openId: string | null; setOpenId: (id: string | null) => void }) {
  const dir = DIRECTION_BADGE[agent.direction]
  const isOpen = openId === agent.id
  return (
    <div className="rounded-lg border border-neutral-800 overflow-hidden transition-all"
      style={{ borderLeft: `3px solid ${dir.color}` }}>
      <button
        onClick={() => setOpenId(isOpen ? null : agent.id)}
        className="w-full text-left px-3 py-2.5 bg-neutral-900/50 hover:bg-neutral-800/60 transition-colors flex flex-col gap-1"
      >
        <div className="font-semibold text-sm text-neutral-100 leading-tight">{agent.name}</div>
        <div className="font-mono text-[10px] text-neutral-500">
          {agent.inputs.length} in · {agent.outputs.length} out
          {agent.respects.includes("OCAP®") && (
            <span className="ml-2" style={{ color: "#FFD700" }}>OCAP®</span>
          )}
        </div>
      </button>
      {isOpen && <AgentDetail agent={agent} />}
    </div>
  )
}

export function AgentEcosystem() {
  const [openId, setOpenId] = useState<string | null>(null)

  const byPhase: Record<string, Agent[]> = {}
  AGENTS.forEach(a => { (byPhase[a.phase] ||= []).push(a) })

  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid gap-4 min-w-[900px]" style={{ gridTemplateColumns: "repeat(5, 1fr)" }}>
        {PHASES.map(phase => {
          const agents = byPhase[phase.id] || []
          const dir = DIRECTION_BADGE[phase.direction]
          return (
            <div key={phase.id} className="bg-neutral-900 border border-neutral-800 rounded-xl p-4 flex flex-col gap-3"
              style={{ borderTop: `3px solid ${dir.color}` }}>
              <div>
                <div className="font-mono text-[10px] tracking-widest uppercase mb-0.5" style={{ color: dir.color }}>
                  {dir.glyph} · {phase.label}
                </div>
                <div className="font-mono text-[10px] text-neutral-600">
                  {agents.length} {agents.length === 1 ? "agent" : "agents"} · {dir.role.toLowerCase()}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                {agents.map(a => (
                  <AgentCard key={a.id} agent={a} openId={openId} setOpenId={setOpenId} />
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
