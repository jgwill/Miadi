"use client"

import { useState } from "react"
import Link from "next/link"
import { AgentEcosystem } from "./_agents"
import { RISERail } from "./_rise"
import {
  SKILLS, TENSIONS, EPISODE_SCHEMA, EPISODIC_LAYERS, EPISODE_EXAMPLE,
  EVALUATION_RUBRIC, SCENARIO,
  AGENTS, DIRECTION_BADGE,
} from "./_data"

const NAV = [
  { id: "overview",  num: "00", label: "Overview",         section: "Concept"  },
  { id: "agents",    num: "01", label: "Agent Ecosystem",  section: "Core"     },
  { id: "pipeline",  num: "02", label: "Pipeline / RISE",  section: "Core"     },
  { id: "skills",    num: "03", label: "Skills Catalog",   section: "Core"     },
  { id: "scenario",  num: "04", label: "Scenario",         section: "Demo"     },
  { id: "tensions",  num: "05", label: "Tensions",         section: "Design"   },
  { id: "episodes",  num: "06", label: "Episodic Memory",  section: "Design"   },
  { id: "portal",    num: "07", label: "Portal Context",   section: "Design"   },
] as const

type SectionId = typeof NAV[number]["id"]

const GROUPED = NAV.reduce<Record<string, typeof NAV[number][]>>((acc, n) => {
  ;(acc[n.section] = acc[n.section] || []).push(n)
  return acc
}, {})

// ── Shared components ──────────────────────────────────────────────────────

function Eyebrow({ text }: { text: string }) {
  return <div className="font-mono text-[11px] tracking-widest uppercase text-amber-400 mb-1">{text}</div>
}

function H1({ children }: { children: React.ReactNode }) {
  return <h1 className="font-mono text-2xl md:text-3xl font-bold leading-tight mb-2 text-balance">{children}</h1>
}

function Lede({ children }: { children: React.ReactNode }) {
  return <p className="text-base text-neutral-400 leading-relaxed max-w-3xl mb-6">{children}</p>
}

function DemoBox({ label, children, flush }: { label: string; children: React.ReactNode; flush?: boolean }) {
  return (
    <div className="my-5 border border-neutral-800 rounded-xl bg-neutral-900 overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-2 border-b border-neutral-800 bg-neutral-900/50">
        <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
        <span className="font-mono text-[10px] tracking-widest uppercase text-neutral-500 truncate">{label}</span>
      </div>
      <div className={flush ? "" : "p-4 md:p-5"}>{children}</div>
    </div>
  )
}

function Crumb({ path }: { path: string }) {
  return <div className="hidden md:block font-mono text-xs text-neutral-500 mb-3">{path}</div>
}

function Tag({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <span className="font-mono text-[9px] tracking-widest uppercase px-2 py-0.5 rounded-full border"
      style={{ borderColor: color || "#595959", color: color || "#959595" }}>
      {children}
    </span>
  )
}

// ── Overview ───────────────────────────────────────────────────────────────

function OverviewSection() {
  return (
    <>
      <Crumb path="docs / miadi-agent / storyweaver" />
      <H1>Storyweaver Portal</H1>
      <Lede>
        A hybrid presentation and portal for the Miadi orchestration-kit. Thirteen agents, nine skills,
        and an eleven-stage RISE pipeline — designed to turn a creative brief into a manuscript with
        auditable provenance and durable memory.
      </Lede>

      <div className="flex flex-wrap gap-2 mb-8">
        {[
          ["Phase", "mid-fi · v0"],
          ["Agents", "13"],
          ["Skills", "9 Copilot skills"],
          ["Pipeline", "11 stations"],
          ["Audience", "human + agent"],
        ].map(([k, v]) => (
          <span key={k} className="font-mono text-[11px] px-2.5 py-1 border border-neutral-700 rounded-full text-neutral-400">
            <strong className="text-neutral-200 mr-1">{k}</strong>{v}
          </span>
        ))}
      </div>

      <Eyebrow text="What Storyweaver is" />
      <h2 className="font-mono text-xl font-bold mb-3">Miadi ⇌ Storyweaver ⇌ Tushell</h2>
      <div className="text-base text-neutral-300 leading-relaxed max-w-3xl mb-8 space-y-3">
        <p>
          <strong className="text-neutral-100">Miadi</strong> is the House of Orchestration.{" "}
          <strong className="text-neutral-100">Tushell</strong> is the Portal of Knowledge.
          Storyweaver sits between them: it turns knowledge, rispecs, and chronicle material into
          orchestrated story artifacts.
        </p>
        <p>
          Every panel is human-legible and machine-parseable. The human view gives the narrative logic;
          the agent view gives the structured JSON a Copilot skill or Claude agent can consume directly.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {[
          { title: "Agent Ecosystem", desc: "13 agents across 5 phases. Click any agent to see mandate, inputs, outputs, and handoff rules.", num: "01", section: "agents" as SectionId },
          { title: "Pipeline / RISE", desc: "11 horizontal stages from Creative Brief to Final Packet. Three sideband threads run across.", num: "02", section: "pipeline" as SectionId },
          { title: "Skills Catalog",  desc: "9 Copilot-native skills. Each one names which agents it invokes and what artifacts it produces.", num: "03", section: "skills" as SectionId },
        ].map(c => (
          <div key={c.num} className="bg-neutral-900 border border-neutral-800 rounded-xl p-5">
            <div className="font-mono text-[10px] text-amber-400 mb-2">{c.num}</div>
            <div className="font-semibold mb-2">{c.title}</div>
            <p className="text-sm text-neutral-500 leading-relaxed">{c.desc}</p>
          </div>
        ))}
      </div>

      <div className="p-4 bg-amber-500/5 border border-amber-500/20 rounded-xl max-w-3xl">
        <div className="font-mono text-[10px] tracking-widest uppercase text-amber-400 mb-2">Language contract</div>
        <p className="text-sm text-neutral-300 leading-relaxed">
          All work here is creative <em className="text-neutral-100">advancement</em>, not problem-solving.
          Agents create, manifest, build, shape, advance, preserve, steward, revise, and clarify.
          They do not fix defects or close gaps.
        </p>
      </div>
    </>
  )
}

// ── Skills Catalog ─────────────────────────────────────────────────────────

function SkillsSection() {
  const [openId, setOpenId] = useState<string | null>(null)

  const phaseColor: Record<string, string> = {
    orchestration: "#d4d4d4",
    foundation:    "#FFD700",
    writing:       "#DC143C",
    review:        "#8888cc",
    closure:       "#d4d4d4",
  }

  return (
    <>
      <Crumb path="core / skills catalog" />
      <Eyebrow text="9 Copilot-native skills" />
      <H1>Skills Catalog</H1>
      <Lede>
        Each skill names the agents it invokes, the phase it belongs to, and the artifacts it produces.
        Skills are the invocation layer — they tell an orchestrator exactly what to call and in what order.
      </Lede>
      <div className="space-y-3">
        {SKILLS.map(skill => {
          const isOpen = openId === skill.id
          const color = phaseColor[skill.phase] || "#d4a843"
          const invokedAgents = skill.invokes.map(id => AGENTS.find(a => a.id === id)?.name || id)
          return (
            <div key={skill.id} className="border border-neutral-800 rounded-xl overflow-hidden"
              style={{ borderLeft: `3px solid ${color}` }}>
              <button
                onClick={() => setOpenId(isOpen ? null : skill.id)}
                className={`w-full text-left px-4 py-3 transition-colors flex items-start justify-between gap-4 ${
                  isOpen ? "bg-neutral-800" : "bg-neutral-900 hover:bg-neutral-800/60"
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="font-mono text-sm text-amber-300 mb-1 truncate">{skill.name}</div>
                  <div className="text-sm text-neutral-400 leading-relaxed">{skill.purpose}</div>
                </div>
                <Tag color={color}>{skill.phase}</Tag>
              </button>
              {isOpen && (
                <div className="px-4 pb-4 pt-2 bg-neutral-950 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div>
                    <div className="font-mono tracking-widest uppercase mb-2 text-neutral-500" style={{ fontSize: 9 }}>Invokes</div>
                    <div className="space-y-1">
                      {invokedAgents.map((name, i) => {
                        const agent = AGENTS.find(a => a.name === name)
                        const dir = agent ? DIRECTION_BADGE[agent.direction] : null
                        return (
                          <div key={i} className="flex items-center gap-2">
                            {dir && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: dir.color }} />}
                            <span className="text-neutral-300">{name}</span>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono tracking-widest uppercase mb-2 text-neutral-500" style={{ fontSize: 9 }}>Produces</div>
                    <div className="space-y-1">
                      {skill.produces.map(p => (
                        <div key={p} className="font-mono text-neutral-400">{p}</div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}

// ── Scenario ───────────────────────────────────────────────────────────────

function ScenarioSection() {
  const [step, setStep] = useState(0)
  const [view, setView] = useState<"human" | "agent">("human")
  const current = SCENARIO.steps[step]
  const agent = AGENTS.find(a => a.id === current.actor)
  const dir = agent ? DIRECTION_BADGE[agent.direction] : DIRECTION_BADGE.north

  return (
    <>
      <Crumb path="demo / brief → story bible" />
      <Eyebrow text="Scenario walkthrough" />
      <H1>{SCENARIO.title}</H1>
      <Lede>{SCENARIO.subtitle}</Lede>

      <div className="mb-5 p-4 bg-neutral-900 border border-neutral-800 rounded-xl border-l-4 max-w-3xl"
        style={{ borderLeftColor: "#d4a843" }}>
        <div className="font-mono text-[10px] tracking-widest uppercase text-amber-400 mb-2">Brief</div>
        <p className="text-sm text-neutral-300 leading-relaxed italic">&ldquo;{SCENARIO.premise}&rdquo;</p>
      </div>

      {/* Step progress */}
      <div className="flex items-center gap-2 mb-4 overflow-x-auto pb-1">
        {SCENARIO.steps.map((s, i) => {
          const a = AGENTS.find(ag => ag.id === s.actor)
          const d = a ? DIRECTION_BADGE[a.direction] : DIRECTION_BADGE.north
          return (
            <button key={i} onClick={() => setStep(i)}
              className={`flex-shrink-0 w-8 h-8 rounded-full border-2 font-mono text-xs transition-all ${
                i === step ? "scale-110" : "opacity-50 hover:opacity-80"
              }`}
              style={{ borderColor: d.color, color: i === step ? d.color : "#595959", background: i === step ? `${d.color}18` : "transparent" }}
            >
              {i + 1}
            </button>
          )
        })}
      </div>

      {/* View toggle */}
      <div className="flex items-center gap-2 mb-4">
        {(["human", "agent"] as const).map(v => (
          <button key={v} onClick={() => setView(v)}
            className={`font-mono text-xs px-3 py-1.5 rounded-full border transition-colors ${
              view === v
                ? "border-amber-500 text-amber-400 bg-amber-500/10"
                : "border-neutral-700 text-neutral-500 hover:border-neutral-500"
            }`}>
            {v === "human" ? "Human view" : "Agent view / JSON"}
          </button>
        ))}
      </div>

      {/* Step card */}
      <div className="border border-neutral-800 rounded-xl overflow-hidden" style={{ borderTop: `3px solid ${dir.color}` }}>
        <div className="px-5 py-4 bg-neutral-900 border-b border-neutral-800">
          <div className="font-mono text-[10px] tracking-widest uppercase mb-1" style={{ color: dir.color }}>
            Step {step + 1} of {SCENARIO.steps.length} · {current.output_kind}
          </div>
          <div className="flex items-baseline gap-3">
            <span className="font-semibold text-lg text-neutral-100">{agent?.name || current.actor}</span>
            <span className="text-sm text-neutral-500">{current.action}</span>
          </div>
          <p className="text-xs text-neutral-500 mt-1 italic">{current.ceremony}</p>
        </div>
        <div className="p-5">
          {view === "human" ? (
            <p className="text-base text-neutral-200 leading-relaxed">{current.human_view}</p>
          ) : (
            <pre className="font-mono text-xs text-neutral-300 leading-relaxed overflow-x-auto whitespace-pre-wrap">
              {JSON.stringify(current.agent_view, null, 2)}
            </pre>
          )}
        </div>
      </div>

      {/* Prev / Next */}
      <div className="flex items-center justify-between mt-4">
        <button onClick={() => setStep(s => Math.max(0, s - 1))}
          disabled={step === 0}
          className="font-mono text-sm px-4 py-2 border border-neutral-700 rounded-lg text-neutral-400 disabled:opacity-30 hover:border-neutral-500 transition-colors">
          ← Prev
        </button>
        <span className="font-mono text-xs text-neutral-600">{step + 1} / {SCENARIO.steps.length}</span>
        <button onClick={() => setStep(s => Math.min(SCENARIO.steps.length - 1, s + 1))}
          disabled={step === SCENARIO.steps.length - 1}
          className="font-mono text-sm px-4 py-2 border border-neutral-700 rounded-lg text-neutral-400 disabled:opacity-30 hover:border-neutral-500 transition-colors">
          Next →
        </button>
      </div>
    </>
  )
}

// ── Tensions ───────────────────────────────────────────────────────────────

function TensionsSection() {
  return (
    <>
      <Crumb path="design / structural tensions" />
      <Eyebrow text="Structural tension" />
      <H1>Current reality → Desired outcome</H1>
      <Lede>
        Each row holds two truths. The tension between them is what advances the work — not a problem to eliminate.
      </Lede>
      <div className="space-y-4 max-w-3xl">
        {TENSIONS.map((t, i) => (
          <div key={i} className="bg-neutral-900/50 rounded-xl overflow-hidden border border-neutral-800">
            <div className="p-4 border-b border-neutral-800">
              <div className="font-mono text-[9px] tracking-widest uppercase text-neutral-500 mb-2">Current reality</div>
              <p className="text-sm text-neutral-300 leading-relaxed">{t.cr}</p>
            </div>
            <div className="flex items-center justify-center py-2 bg-amber-500/10">
              <span className="font-mono text-amber-400 text-lg">↓</span>
            </div>
            <div className="p-4 bg-amber-500/5">
              <div className="font-mono text-[9px] tracking-widest uppercase text-amber-400 mb-2">Desired outcome</div>
              <p className="text-sm text-neutral-100 leading-relaxed">{t.desired}</p>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}

// ── Episode Memory ─────────────────────────────────────────────────────────

function EpisodesSection() {
  const [view, setView] = useState<"human" | "json">("human")

  const byLayer = EPISODIC_LAYERS.map(l => ({
    ...l,
    fields: EPISODE_SCHEMA.filter(f => f.layer === l.id),
  }))

  return (
    <>
      <Crumb path="design / episodic memory schema" />
      <Eyebrow text="Session → durable memory · Tulving (1972)" />
      <H1>Episodic Memory Schema</H1>
      <Lede>
        When a session closes, the Export Steward extracts an <em className="text-neutral-100">episodic memory</em> object
        and feeds it back to Miadi world memory. One session is one episode — the cognitive-science
        analogue of Tulving&apos;s episodic memory, distinct from semantic (the Story Bible) and procedural
        (skills + agent rules). The next commission inherits what this one built.
      </Lede>

      {/* Package callout */}
      <div className="mb-5 p-4 bg-neutral-900 border border-neutral-800 rounded-xl flex items-start gap-3 max-w-3xl">
        <span className="font-mono text-amber-400 text-base mt-0.5">⌬</span>
        <div className="min-w-0">
          <div className="font-mono text-xs text-neutral-200 mb-0.5 truncate">
            <span className="text-amber-300">@miadi/episodic-memory-schema</span>
            <span className="text-neutral-500"> · v0.1.0 · MIT</span>
          </div>
          <p className="text-xs text-neutral-500 leading-relaxed">
            TypeScript types + JSON Schema (draft-07). Narrative layer aligns with the Narrative Context
            Protocol (Dramatica Co. / USC ETC). Provenance layer informed by W3C PROV-DM and the OAIS
            reference model (Wilkinson 2016 / FAIR).
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 mb-5">
        {(["human", "json"] as const).map(v => (
          <button key={v} onClick={() => setView(v)}
            className={`font-mono text-xs px-3 py-1.5 rounded-full border transition-colors ${
              view === v
                ? "border-amber-500 text-amber-400 bg-amber-500/10"
                : "border-neutral-700 text-neutral-500 hover:border-neutral-500"
            }`}>
            {v === "human" ? "Layered description" : "JSON example · Inwe-village"}
          </button>
        ))}
      </div>

      {view === "human" ? (
        <div className="space-y-6 max-w-3xl">
          {byLayer.map(layer => (
            <div key={layer.id}>
              <div className="flex items-baseline gap-2 mb-2">
                <span className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                  style={{ background: layer.color }} />
                <div className="font-mono text-[10px] tracking-widest uppercase"
                  style={{ color: layer.color }}>{layer.label}</div>
                <div className="font-mono text-[10px] text-neutral-600 truncate">
                  · {layer.caption}
                </div>
              </div>
              <div className="space-y-2 pl-3.5">
                {layer.fields.map(field => (
                  <div key={field.key}
                    className="flex flex-col md:flex-row gap-2 md:gap-4 p-3 bg-neutral-900 border border-neutral-800 rounded-lg"
                    style={{ borderLeft: `2px solid ${layer.color}` }}>
                    <div className="font-mono text-xs md:w-56 flex-shrink-0 pt-0.5 truncate"
                      style={{ color: layer.color }}>
                      {field.key}
                    </div>
                    <p className="text-xs text-neutral-300 leading-relaxed">{field.description}</p>
                  </div>
                ))}

                {/* Inline HAWK rubric grid, anchored under the evaluation layer */}
                {layer.id === "evaluation" && (
                  <div className="mt-3 p-4 bg-neutral-950 border border-neutral-800 rounded-lg"
                    style={{ borderLeft: `2px solid ${layer.color}` }}>
                    <div className="font-mono text-[10px] tracking-widest uppercase text-neutral-500 mb-3">
                      HAWK 10-predicate rubric · Cheng et al. 2025
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(["goal", "plan"] as const).map(axis => (
                        <div key={axis}>
                          <div className="font-mono text-[10px] tracking-widest uppercase mb-1.5"
                            style={{ color: layer.color }}>
                            {axis === "goal" ? "Goal · p1–p5 · Developmental Editor" : "Plan · p6–p10 · Critique Reviewer"}
                          </div>
                          <div className="space-y-1">
                            {EVALUATION_RUBRIC.filter(p => p.axis === axis).map(p => (
                              <div key={p.id} className="flex gap-2 text-xs">
                                <span className="font-mono text-neutral-600 w-7 flex-shrink-0">{p.id}</span>
                                <span className="font-mono w-24 flex-shrink-0" style={{ color: layer.color }}>{p.name}</span>
                                <span className="text-neutral-400 leading-relaxed">{p.description}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <pre className="font-mono text-xs text-neutral-300 leading-relaxed bg-neutral-900 border border-neutral-800 rounded-xl p-5 overflow-x-auto">
          {JSON.stringify(EPISODE_EXAMPLE, null, 2)}
        </pre>
      )}
    </>
  )
}

// ── Portal Context ─────────────────────────────────────────────────────────

function PortalSection() {
  const nodes = [
    { id: "miadi",       name: "Miadi",       role: "House of Orchestration",    color: "#d4d4d4", side: true  },
    { id: "storyweaver", name: "Storyweaver",  role: "Narrative Orchestration Kit", color: "#d4a843", side: false },
    { id: "tushell",     name: "Tushell",      role: "Portal of Knowledge",       color: "#DC143C", side: true  },
  ]

  const modules = [
    { name: "Storyweaver Kit",    status: "this module", note: "Agent roster, skill catalog, ledger, episode archive." },
    { name: "RISE / Rispec Review", status: "anticipated", note: "Rispec diff surface for pending implementation." },
    { name: "Agent Roster",        status: "anticipated", note: "Handoff graph and agent mandate explorer." },
    { name: "Skill Catalog",       status: "anticipated", note: "Prompt templates and working rules per skill." },
    { name: "Issue / PDE Lineage", status: "anticipated", note: "GitHub issue trace and PDE decomposition log." },
    { name: "Miadi Chronicle",     status: "anticipated", note: "Voice-episode archive with source/provenance." },
  ]

  return (
    <>
      <Crumb path="design / portal context" />
      <Eyebrow text="Where this sits" />
      <H1>Refactoring Portal · Module Map</H1>
      <Lede>
        Storyweaver is one module inside the larger Miadi / Hermes refactoring portal.
        It is designed so its agent roster, skill catalog, ledger surface, and episode archive
        can be lifted into the larger surface without rework.
      </Lede>

      {/* Bridge diagram */}
      <div className="grid gap-0 mb-8 max-w-3xl" style={{ gridTemplateColumns: "1fr 64px 1fr 64px 1fr" }}>
        {nodes.flatMap((n, i) => {
          const card = (
            <div key={n.id} className={`rounded-xl border p-5 flex flex-col ${!n.side ? "bg-amber-500/5" : "bg-neutral-900"}`}
              style={{ borderColor: n.side ? "#404040" : n.color, borderTop: `4px solid ${n.color}` }}>
              <div className="font-mono text-[10px] tracking-widest uppercase mb-2" style={{ color: n.color }}>{n.id}</div>
              <div className="font-bold text-xl mb-1 text-neutral-100">{n.name}</div>
              <div className="text-sm text-neutral-500">{n.role}</div>
              {!n.side && (
                <div className="mt-3 flex gap-2 flex-wrap">
                  <span className="font-mono text-[9px] px-2 py-0.5 rounded-full bg-amber-500 text-neutral-950">this module</span>
                  <span className="font-mono text-[9px] px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-400">v0 · mid-fi</span>
                </div>
              )}
            </div>
          )
          if (i < 2) {
            const arrow = (
              <div key={`arrow-${i}`} className="flex flex-col items-center justify-center">
                <svg width={56} height={28} viewBox="0 0 56 28">
                  <line x1={4} y1={14} x2={46} y2={14} stroke="#d4a843" strokeWidth={1.5} strokeDasharray="6 4" />
                  <polygon points="46,9 52,14 46,19" fill="#d4a843" />
                </svg>
                <div className="font-mono text-[8px] tracking-widest uppercase text-neutral-600 mt-1">bridge</div>
              </div>
            )
            return [card, arrow]
          }
          return [card]
        })}
      </div>

      {/* Sibling modules */}
      <div className="font-mono text-[10px] tracking-widest uppercase text-neutral-500 mb-3">
        Refactoring portal · modules
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {modules.map(m => {
          const isCurrent = m.status === "this module"
          return (
            <div key={m.name}
              className={`rounded-xl border p-4 ${isCurrent ? "bg-amber-500/5" : "bg-neutral-900 opacity-75"}`}
              style={{ borderColor: isCurrent ? "#d4a843" : "#404040", borderTop: `3px solid ${isCurrent ? "#d4a843" : "#404040"}` }}>
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="font-semibold text-sm text-neutral-100">{m.name}</div>
                <span className="font-mono text-[9px] px-2 py-0.5 rounded-full flex-shrink-0"
                  style={{ background: isCurrent ? "#d4a843" : "#2a2a2a", color: isCurrent ? "#1c1c1c" : "#959595" }}>
                  {m.status}
                </span>
              </div>
              <p className="text-xs text-neutral-500 leading-relaxed">{m.note}</p>
            </div>
          )
        })}
      </div>

      <div className="mt-8 p-5 bg-amber-500/5 border border-amber-500/20 rounded-xl flex items-start gap-4 max-w-3xl">
        <span className="text-2xl text-amber-400 mt-0.5">✻</span>
        <div>
          <div className="font-semibold mb-1">For this turn — this artifact stands alone.</div>
          <p className="text-sm text-neutral-500 leading-relaxed">
            The wider portal is not built here. The Storyweaver kit is shaped so its agent roster,
            skill catalog, ledger surface, and episode archive can be lifted into the larger surface without rework.
          </p>
        </div>
      </div>
    </>
  )
}

// ── Main page ──────────────────────────────────────────────────────────────

export default function StoryweaverPage() {
  const [section, setSection] = useState<SectionId>("overview")
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const currentNav = NAV.find(n => n.id === section)

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 font-sans">
      {/* Mobile header */}
      <header className="lg:hidden sticky top-0 z-50 bg-neutral-950/95 backdrop-blur-sm border-b border-neutral-800">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/docs/miadi-agent" className="text-neutral-400 hover:text-neutral-200 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <div className="flex items-center gap-2">
            <span className="text-amber-400 text-base">✻</span>
            <span className="font-mono text-sm font-semibold">Storyweaver</span>
          </div>
          <button onClick={() => setMobileNavOpen(!mobileNavOpen)}
            className="p-1 text-neutral-400 hover:text-neutral-200 transition-colors" aria-label="Toggle navigation">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              {mobileNavOpen
                ? <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                : <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />}
            </svg>
          </button>
        </div>
        <div className="px-4 pb-3 flex items-center gap-2">
          <span className="font-mono text-xs text-neutral-500">{currentNav?.num}</span>
          <span className="text-sm text-amber-400">{currentNav?.label}</span>
        </div>
        {mobileNavOpen && (
          <div className="absolute top-full left-0 right-0 bg-neutral-900 border-b border-neutral-800 max-h-[60vh] overflow-y-auto">
            {Object.entries(GROUPED).map(([sect, items]) => (
              <div key={sect} className="border-b border-neutral-800 last:border-0">
                <div className="px-4 py-2 text-[10px] font-mono tracking-widest uppercase text-neutral-500 bg-neutral-900/50">{sect}</div>
                {items.map(n => (
                  <button key={n.id} onClick={() => { setSection(n.id); setMobileNavOpen(false) }}
                    className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                      section === n.id ? "bg-amber-500/10 text-amber-400" : "text-neutral-200 active:bg-neutral-800"
                    }`}>
                    <span className={`font-mono text-xs w-5 ${section === n.id ? "text-amber-400" : "text-neutral-500"}`}>{n.num}</span>
                    <span className="text-sm">{n.label}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </header>

      <div className="lg:grid lg:grid-cols-[260px_1fr]">
        {/* Desktop sidebar */}
        <aside className="hidden lg:block border-r border-neutral-800 sticky top-0 h-screen overflow-y-auto bg-neutral-950 p-6">
          <div className="pb-4 border-b border-neutral-800 mb-4">
            <div className="flex items-center gap-2 font-mono text-base tracking-wide mb-1">
              <span className="text-amber-400">✻</span>
              Storyweaver
            </div>
            <div className="font-mono text-[11px] text-neutral-500">/docs/miadi-agent/storyweaver</div>
          </div>

          {Object.entries(GROUPED).map(([sect, items]) => (
            <div key={sect}>
              <div className="text-[10px] font-mono tracking-widest uppercase text-neutral-500 mt-4 mb-1.5">{sect}</div>
              {items.map(n => (
                <button key={n.id} onClick={() => setSection(n.id)}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 -mx-2.5 rounded-md text-left text-sm transition-colors ${
                    section === n.id ? "bg-amber-500/10 text-amber-400" : "text-neutral-100 hover:bg-neutral-800/50"
                  }`}>
                  <span className={`font-mono text-[11px] w-4 ${section === n.id ? "text-amber-400" : "text-neutral-500"}`}>{n.num}</span>
                  <span>{n.label}</span>
                </button>
              ))}
            </div>
          ))}

          <div className="mt-6 pt-4 border-t border-neutral-800">
            <Link href="/docs/miadi-agent" className="font-mono text-[11px] text-neutral-500 hover:text-neutral-300 transition-colors">
              ← miadi-agent
            </Link>
          </div>
        </aside>

        {/* Main content */}
        <main className="px-4 py-6 md:px-8 md:py-10 lg:px-14 lg:py-12 max-w-5xl">
          {section === "overview"  && <OverviewSection />}
          {section === "agents"    && (
            <>
              <Crumb path="core / agent ecosystem" />
              <Eyebrow text="13 agents · 5 phases" />
              <H1>Agent Ecosystem</H1>
              <Lede>
                Click any agent to see its mandate, inputs, outputs, handoff rules, and working rules.
                Agents are grouped by phase; phase columns are direction-coded.
              </Lede>
              <DemoBox label="agent ecosystem · click to expand" flush>
                <div className="p-4">
                  <AgentEcosystem />
                </div>
              </DemoBox>
            </>
          )}
          {section === "pipeline"  && (
            <>
              <Crumb path="core / pipeline · rise rail" />
              <Eyebrow text="11 stations · 3 sideband threads" />
              <H1>Pipeline / RISE Rail</H1>
              <Lede>
                Click any stage to see its artifact, the agent that owns it, and the agent's mandate.
                Three sideband threads run across the pipeline: Continuity Keeper, Protocol Steward, and Orchestration Architect.
              </Lede>
              <DemoBox label="pipeline · scroll horizontally · click to expand" flush>
                <div className="p-4">
                  <RISERail />
                </div>
              </DemoBox>
            </>
          )}
          {section === "skills"    && <SkillsSection />}
          {section === "scenario"  && <ScenarioSection />}
          {section === "tensions"  && <TensionsSection />}
          {section === "episodes"  && <EpisodesSection />}
          {section === "portal"    && <PortalSection />}
        </main>
      </div>
    </div>
  )
}
