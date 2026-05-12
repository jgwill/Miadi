import Link from "next/link"
import { MermaidRenderer } from "@/components/mermaid-renderer"

export const metadata = {
  title: "Miadi-Agent — Docs",
  description: "Agentic runtime for the Miadi service boundary",
}

const DIAGRAM_SYSTEM_LANDSCAPE = `
flowchart TD
  User(["User · human-in-the-loop"])
  subgraph Surfaces["Access surfaces"]
    direction LR
    Term["Standard terminal<br/>(local CLI)"]
    Nav["Hermes Navigator<br/>(multiverse UI)"]
    TG["Telegram bot<br/>(mobile / remote)"]
  end
  Agent{{"Miadi-Agent<br/>orchestrator · session handles"}}
  subgraph Universes["Universes (project domains)"]
    direction LR
    Repos[("GitHub repos")]
    Issues[("Issues · project boards")]
    Envs[("Runtimes · local · remote")]
  end
  User --> Term
  User --> Nav
  User --> TG
  Term --> Agent
  Nav --> Agent
  TG --> Agent
  Agent ==> Repos
  Agent ==> Issues
  Agent ==> Envs
  linkStyle 6 stroke:#d4a843,stroke-width:3px
  linkStyle 7 stroke:#d4a843,stroke-width:3px
  linkStyle 8 stroke:#d4a843,stroke-width:3px
  classDef surface fill:#fef9e8,stroke:#d4a843,color:#1c1c1c
  classDef domain fill:#eef4fa,stroke:#5a9ec6,color:#1c1c1c
  class Term,Nav,TG surface
  class Repos,Issues,Envs domain
`

const DIAGRAM_RESPONSIBILITY_FLOW = `
flowchart LR
  Platform["Miadi platform<br/>(routes · persistence · issue trace)"]
  Runtime["runtime/hermes-agent<br/>(bootstrap · lifecycle · pty · logs)"]
  Kit["miadi-orchestration-kit<br/>(recipes · parity rules)"]
  Provider["provider shim<br/>(claude-code · gemini · copilot)"]
  Platform -- "task envelope (A2A)" --> Runtime
  Kit -- "recipe selection" --> Platform
  Runtime -- "dispatch" --> Provider
  Provider -- "result + continuity payload" --> Runtime
  Runtime -- "trace · status" --> Platform
  classDef yellow fill:#2a2a2a,stroke:#FFD700,color:#f9f9f9
  classDef red fill:#2a2a2a,stroke:#DC143C,color:#f9f9f9
  classDef gray fill:#2a2a2a,stroke:#E8E8E8,color:#f9f9f9
  classDef shim fill:#2a2a2a,stroke:#5a9ec6,color:#f9f9f9
  class Platform yellow
  class Runtime red
  class Kit gray
  class Provider shim
`

const STATUS_ITEMS = [
  { label: "Purpose", value: "Agentic runtime for the Miadi service boundary" },
  { label: "Runtime boundary", value: "runtime/hermes-agent" },
  { label: "Product name", value: "miadi-agent" },
  { label: "Phase", value: "1 · Contracts being specified" },
  { label: "Baseline", value: "Capability parity with Miadi-Code" },
]

const CONTRACTS = [
  {
    id: "01",
    title: "Launch contract",
    file: "contracts/01-launch-contract.spec.md",
    desc: "Invocation shape, required inputs, required outputs, session continuity expectations.",
  },
  {
    id: "02",
    title: "Orchestration contract",
    file: "contracts/02-orchestration-contract.spec.md",
    desc: "Provider-neutral task envelope, lifecycle states, parity surface across coding agents.",
  },
  {
    id: "03",
    title: "Responsibility table",
    file: "contracts/03-responsibility-table.spec.md",
    desc: "Ownership split: Miadi platform · runtime/hermes-agent · provider shim · orchestration-kit.",
  },
]

const OWNERSHIP = [
  {
    owner: "Miadi platform",
    color: "border-t-amber-400",
    textColor: "text-amber-400",
    items: ["orchestration entrypoints", "routing & service integration", "issue/spec traceability", "persistence & product concerns"],
  },
  {
    owner: "runtime/hermes-agent",
    color: "border-t-red-500",
    textColor: "text-red-500",
    items: ["agent bootstrap", "task execution lifecycle", "session continuity", "provider dispatch shim", "logs & trace emission"],
  },
  {
    owner: "miadi-orchestration-kit",
    color: "border-t-neutral-300",
    textColor: "text-neutral-300",
    items: ["reusable orchestration recipes/plugins", "cross-provider workflow composition", "parity rules for coding agents", "contribution & maintenance flows"],
  },
]

const NAV_ITEMS = [
  { href: "/docs/miadi-agent/navigator", label: "Hermes Navigator", badge: "UI", desc: "Multiverse context surface — 8-section interactive docs" },
]

const TENSIONS = [
  {
    cr: "Miadi-Code has tested behaviors users rely on.",
    doutcome: "Miadi-Agent matches those behaviors with its own internals — never importing Miadi-Code code.",
  },
  {
    cr: "The runtime lives inside the Miadi ecosystem, surrounded by app routes and product code.",
    doutcome: "A clean boundary at runtime/hermes-agent that can be upgraded or replaced without touching app code.",
  },
  {
    cr: "A fork was the only way to start without dragging upstream app concerns along.",
    doutcome: "Divergence stays small enough that extraction to a standalone package remains an option.",
  },
  {
    cr: "claude-code is the provider in use today.",
    doutcome: "The same orchestration shape works for gemini, copilot, ava-pi — provider differences live in shims.",
  },
]

const TASK_REQUEST_SCHEMA = `{
  "schemaVersion": "a2a-task-request.v1",
  "taskId": "task-2026-05-12-08c4",
  "intent": "string",
  "instructions": "string",
  "universeId": "miadi",
  "continuity": { /* SessionContinuity */ },
  "constraints": {
    "allowedActions": [
      "read_files","write_files",
      "run_commands","spawn_subagents",
      "send_terminal_input",
      "focus_universe","use_mcp_tools"
    ],
    "requiresApprovalFor": [
      "write_files","run_commands",
      "spawn_terminal"
    ],
    "timeBudgetSeconds": 600,
    "maxOutputBytes": 1048576
  },
  "expectedResult": {
    "kind": "analysis|patch|artifact",
    "acceptanceCriteria": [ ... ]
  }
}`

const SESSION_CONTINUITY_SCHEMA = `{
  "schemaVersion": "session-continuity-payload.v1",
  "parentSessionId": "string",
  "childSessionId": "string",
  "traceId": "string",
  "activeUniverseId": "miadi",
  "conversationSummary": "string",
  "openWork": [{
    "id": "w-1",
    "description": "string",
    "status": "pending|in_progress|blocked",
    "universeId": "miadi"
  }],
  "rispecRefs": [
    "rispecs/hermes-navigator/..."
  ],
  "approvalState": {
    "mode": "observer|active-controller",
    "pendingProposalIds": ["prop-..."]
  }
}`

export default function MiadiAgentDocsPage() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-50 font-sans">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">

        {/* Breadcrumb */}
        <nav className="font-mono text-xs text-neutral-500 mb-3">
          <Link href="/docs" className="hover:text-neutral-300 transition-colors">docs</Link>
          <span className="mx-1.5">/</span>
          <span className="text-neutral-200">miadi-agent</span>
        </nav>

        {/* Hero */}
        <header className="flex flex-col sm:flex-row sm:items-start gap-4 mb-6">
          <div
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full flex-shrink-0"
            style={{
              background: "conic-gradient(from 225deg, #FFD700 0 25%, #DC143C 25% 50%, #5a5a80 50% 75%, #E8E8E8 75% 100%)",
            }}
            aria-hidden="true"
          />
          <div className="flex-1 min-w-0">
            <h1 className="font-mono text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight">
              Miadi-Agent
            </h1>
            <p className="text-sm sm:text-base text-neutral-400 mt-2 leading-relaxed">
              The agentic runtime that lets Miadi operate as a living, conversational service.{" "}
              <em className="text-neutral-200">Hermes-Agent</em> is the technical runtime boundary;{" "}
              <em className="text-neutral-200">Miadi-Agent</em> is the product identity it is becoming.
            </p>
          </div>
        </header>

        {/* Status pills */}
        <div className="flex flex-wrap gap-2 mb-8">
          {STATUS_ITEMS.map(s => (
            <span 
              key={s.label} 
              className="inline-flex items-center gap-1.5 font-mono text-[10px] sm:text-xs px-2.5 py-1.5 border border-neutral-700 rounded-full text-neutral-400"
            >
              <strong className="text-neutral-200">{s.label}</strong>
              <span className="hidden xs:inline">{s.value}</span>
              <span className="xs:hidden">{s.value.length > 20 ? s.value.slice(0, 20) + '…' : s.value}</span>
            </span>
          ))}
        </div>

        {/* System landscape */}
        <Section eyebrow="System landscape · you are here" title="User · Surfaces · Agent · Universes">
          <p className="text-sm sm:text-base text-neutral-300 leading-relaxed mb-4">
            One picture before the architecture: the user reaches the Miadi-Agent through several access surfaces.
            The agent holds <em className="text-neutral-100">session handles</em> — the gold-weighted threads — and
            routes them into the universes (project domains: repositories, issues, and runtimes).
            The agent is the bridge, not the destination.
          </p>
          <div className="bg-white border border-neutral-700 rounded-xl p-2 sm:p-4 overflow-x-auto">
            <MermaidRenderer chart={DIAGRAM_SYSTEM_LANDSCAPE} />
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 mt-3 italic leading-relaxed">
            One session can target multiple universes over its lifetime — that&apos;s the &quot;walking with continuity&quot; promise.
            Universe = project domain (see the glossary on the Navigator page).
          </p>
        </Section>

        {/* Intent */}
        <Section eyebrow="Core creative intent" title="A stable runtime layer">
          <div className="space-y-4 text-sm sm:text-base text-neutral-300 leading-relaxed">
            <p>
              Miadi-Agent is not a duplicate of an old agent folder. It is a{" "}
              <strong className="text-neutral-100">stable runtime layer</strong> that can converse with the user inside the Miadi
              space, execute delegated work reliably, preserve continuity across sessions, and remain
              replaceable as a forked runtime boundary — without becoming tangled in app code.
            </p>
            <p>
              A working session has a <em>name</em>, not a location. Once named, you{" "}
              <code className="px-1.5 py-0.5 bg-neutral-800 rounded text-xs sm:text-sm font-mono">attach</code> it from any terminal, any device — the desktop pane,
              a fresh window, the phone — and every attached client sees the same live byte stream as
              it happens. The original shell may be running in window 47 of 120; you never have to find
              it. Long-running agents (claude-code, gemini, copilot) live inside named sessions and
              survive detach without losing state.
            </p>
            <p>
              The runtime lives under <code className="px-1.5 py-0.5 bg-neutral-800 rounded text-xs sm:text-sm font-mono">runtime/hermes-agent</code>. The product
              and spec name is <code className="px-1.5 py-0.5 bg-neutral-800 rounded text-xs sm:text-sm font-mono">miadi-agent</code>. The rename happens when the
              launch contract and fork policy are stable — not before.
            </p>
          </div>
        </Section>

        {/* Ownership split */}
        <Section eyebrow="Responsibility split" title="Who owns what">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {OWNERSHIP.map(o => (
              <div 
                key={o.owner} 
                className={`bg-neutral-900 border border-neutral-700 border-t-[3px] ${o.color} rounded-xl p-4`}
              >
                <div className={`font-mono text-xs sm:text-sm font-bold ${o.textColor} mb-3`}>
                  {o.owner}
                </div>
                <ul className="space-y-1.5">
                  {o.items.map(item => (
                    <li key={item} className="text-xs sm:text-sm text-neutral-300 leading-relaxed flex items-start gap-2">
                      <span className="text-neutral-500 mt-1.5">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-6 font-mono text-[10px] sm:text-xs tracking-widest uppercase text-neutral-500">
            What flows between them
          </div>
          <div className="mt-2 bg-white border border-neutral-700 rounded-xl p-2 sm:p-4 overflow-x-auto">
            <MermaidRenderer chart={DIAGRAM_RESPONSIBILITY_FLOW} />
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 mt-3 leading-relaxed">
            The platform speaks A2A envelopes; the runtime executes them and emits trace + continuity payloads;
            the orchestration-kit chooses recipes the platform applies. The provider shim is the runtime&apos;s
            boundary with claude-code, gemini, and copilot.
          </p>
        </Section>

        {/* Phase 1 contracts */}
        <Section eyebrow="Phase 1 · in progress" title="Contract surface">
          <div className="space-y-3">
            {CONTRACTS.map(c => (
              <div 
                key={c.id} 
                className="bg-neutral-900 border border-neutral-700 border-l-[3px] border-l-amber-600 rounded-lg p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="font-mono text-sm text-amber-500 font-bold shrink-0 pt-0.5">
                    {c.id}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-sm sm:text-base mb-1">{c.title}</div>
                    <div className="text-xs sm:text-sm text-neutral-400 leading-relaxed">{c.desc}</div>
                    <div className="font-mono text-[10px] sm:text-xs text-neutral-600 mt-2 truncate">
                      rispecs/miadi-code/miadi-agent/{c.file}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-6 font-mono text-[10px] sm:text-xs tracking-widest uppercase text-neutral-500">
            What the contract data actually looks like
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 mt-2 mb-4 leading-relaxed">
            Two excerpts from the canonical JSON schemas in{" "}
            <code className="px-1 py-0.5 bg-neutral-800 rounded text-[10px] sm:text-xs font-mono">rispecs/hermes-navigator/deep-dive-review/schemas/</code>.
            These are the shapes the runtime accepts and emits — not illustrations.
          </p>
          
          {/* Schema cards - stack on mobile, side by side on desktop */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <SchemaBlock title="a2a-task-request.v1" schema={TASK_REQUEST_SCHEMA} />
            <SchemaBlock title="session-continuity-payload.v1" schema={SESSION_CONTINUITY_SCHEMA} />
          </div>
        </Section>

        {/* Tensions */}
        <Section eyebrow="Structural tension" title="Current reality → Desired outcome">
          <p className="text-xs sm:text-sm text-neutral-500 mb-4 leading-relaxed">
            Each row holds two truths at once. The tension between them is what advances the work — not a gap to close.
          </p>
          <div className="space-y-3">
            {TENSIONS.map((t, i) => (
              <div 
                key={i} 
                className="bg-neutral-900 border border-neutral-700 rounded-lg p-4"
              >
                {/* Mobile: stacked layout */}
                <div className="flex flex-col gap-3 sm:hidden">
                  <div>
                    <div className="font-mono text-[10px] tracking-widest uppercase text-neutral-500 mb-1">
                      Current reality
                    </div>
                    <div className="text-sm text-neutral-300 leading-relaxed">{t.cr}</div>
                  </div>
                  <div className="flex items-center gap-2 text-amber-500">
                    <div className="flex-1 border-t border-dashed border-amber-500/40" />
                    <span className="font-mono text-lg">↓</span>
                    <div className="flex-1 border-t border-dashed border-amber-500/40" />
                  </div>
                  <div>
                    <div className="font-mono text-[10px] tracking-widest uppercase text-amber-500 mb-1">
                      Desired outcome
                    </div>
                    <div className="text-sm text-neutral-100 leading-relaxed">{t.doutcome}</div>
                  </div>
                </div>
                
                {/* Desktop: side by side */}
                <div className="hidden sm:grid sm:grid-cols-[1fr_auto_1fr] sm:gap-4 sm:items-center">
                  <div>
                    <div className="font-mono text-[10px] tracking-widest uppercase text-neutral-500 mb-1">
                      Current reality
                    </div>
                    <div className="text-sm text-neutral-300 leading-relaxed">{t.cr}</div>
                  </div>
                  <span className="font-mono text-xl text-amber-500">→</span>
                  <div>
                    <div className="font-mono text-[10px] tracking-widest uppercase text-amber-500 mb-1">
                      Desired outcome
                    </div>
                    <div className="text-sm text-neutral-100 leading-relaxed">{t.doutcome}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* In this section (navigator link) */}
        <Section eyebrow="In this section" title="Docs & surfaces">
          <div className="space-y-3">
            {NAV_ITEMS.map(n => (
              <Link key={n.href} href={n.href} className="block group">
                <div className="bg-neutral-900 border border-neutral-700 hover:border-neutral-500 rounded-xl p-4 transition-colors">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[10px] px-2 py-1 border border-amber-600 rounded-full text-amber-500 shrink-0">
                      {n.badge}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm sm:text-base group-hover:text-amber-400 transition-colors">
                        {n.label}
                      </div>
                      <div className="text-xs sm:text-sm text-neutral-500 mt-0.5 leading-relaxed">
                        {n.desc}
                      </div>
                    </div>
                    <span className="text-neutral-600 group-hover:text-neutral-400 transition-colors text-lg">
                      →
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </Section>

        {/* Footer issues */}
        <footer className="mt-12 pt-6 border-t border-neutral-800">
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-mono text-neutral-600">
            {[
              ["jgwill/Miadi#250", "Hermes Agent runtime boundary"],
              ["jgwill/Miadi#265", "Hermes Navigator v1 focus contract"],
              ["jgwill/Miadi#270", "Navigator docs UI"],
            ].map(([ref, label]) => (
              <span key={ref} className="whitespace-nowrap">
                <strong className="text-neutral-500">{ref}</strong>
                <span className="hidden sm:inline"> — {label}</span>
              </span>
            ))}
          </div>
        </footer>

      </div>
    </main>
  )
}

function Section({ eyebrow, title, children }: { eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <section className="mb-10 sm:mb-12">
      <div className="font-mono text-[10px] sm:text-xs tracking-widest uppercase text-amber-500 mb-1">
        {eyebrow}
      </div>
      <h2 className="font-mono text-lg sm:text-xl lg:text-2xl font-bold mb-4">
        {title}
      </h2>
      {children}
    </section>
  )
}

function SchemaBlock({ title, schema }: { title: string; schema: string }) {
  return (
    <div>
      <div className="font-mono text-xs text-amber-500 mb-2">{title}</div>
      <pre className="font-mono text-[10px] sm:text-xs leading-relaxed bg-neutral-950 border border-neutral-700 rounded-lg p-3 sm:p-4 text-neutral-300 overflow-x-auto">
        {schema}
      </pre>
    </div>
  )
}
