import Link from "next/link"
import { MermaidRenderer } from "@/components/mermaid-renderer"
import { pageTitle } from "@/lib/page-title"

export const metadata = {
  title: pageTitle("Miadi-Agent"),
  description: "Agentic runtime for the Miadi service boundary",
}

const DIAGRAM_SYSTEM_LANDSCAPE = `
flowchart TD
  User(["User · human-in-the-loop"])
  subgraph Surfaces["Access surfaces"]
    direction LR
    Term["Standard terminal<br/>(local CLI)"]
    Nav["Hermes Navigator<br/>(multi-domain UI)"]
    TG["Telegram bot<br/>(mobile / remote)"]
  end
  Agent{{"Miadi-Agent<br/>orchestrator · session handles"}}
  subgraph Domains["Domains (project contexts)"]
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
    color: "border-amber-400",
    bgColor: "bg-amber-400/10",
    textColor: "text-amber-400",
    items: ["orchestration entrypoints", "routing & service integration", "issue/spec traceability", "persistence & product concerns"],
  },
  {
    owner: "runtime/hermes-agent",
    color: "border-red-500",
    bgColor: "bg-red-500/10",
    textColor: "text-red-500",
    items: ["agent bootstrap", "task execution lifecycle", "session continuity", "provider dispatch shim", "logs & trace emission"],
  },
  {
    owner: "miadi-orchestration-kit",
    color: "border-neutral-400",
    bgColor: "bg-neutral-400/10",
    textColor: "text-neutral-300",
    items: ["reusable orchestration recipes/plugins", "cross-provider workflow composition", "parity rules for coding agents", "contribution & maintenance flows"],
  },
]

const NAV_ITEMS = [
  { href: "/docs/miadi-agent/tide", label: "Tide Cockpit", badge: "Live", desc: "ironsilk runtime, contract, client and /tide — read, answer and review agents in their panes, restore them after a reboot" },
  { href: "/docs/miadi-agent/teams", label: "Teams", badge: "Live", desc: "Which team each agent session belongs to, read live from the kit's teams.json, and mct new to start a tmux session on one" },
  { href: "/docs/miadi-agent/navigator", label: "Tide Navigator (design mock)", badge: "Mock", desc: "Design mock of the overlay, sessions, approvals and Telegram — not a running surface" },
  { href: "/docs/miadi-agent/terminal-ios", label: "Terminal iOS Compatibility", badge: "Mobile", desc: "xterm.js iOS fixes — keyboard, viewport, paste, renderer fallback" },
  { href: "/docs/miadi-agent/storyweaver", label: "Storyweaver Portal", badge: "Kit", desc: "13 agents · 9 skills · RISE pipeline — narrative orchestration kit" },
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
  "domainId": "miadi",
  "continuity": { /* SessionContinuity */ },
  "constraints": {
    "allowedActions": [
      "read_files","write_files",
      "run_commands","spawn_subagents",
      "send_terminal_input",
      "focus_domain","use_mcp_tools"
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
  "activeDomainId": "miadi",
  "conversationSummary": "string",
  "openWork": [{
    "id": "w-1",
    "description": "string",
    "status": "pending|in_progress|blocked",
    "domainId": "miadi"
  }],
  "rispecRefs": [
    "rispecs/tide-runtime/..."
  ],
  "approvalState": {
    "mode": "observer|active-controller",
    "pendingProposalIds": ["prop-..."]
  }
}`

export default function MiadiAgentDocsPage() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      {/* Sticky mobile header */}
      <div className="sticky top-0 z-50 bg-neutral-950/95 backdrop-blur-sm border-b border-neutral-800 md:hidden">
        <div className="px-4 py-3 flex items-center justify-between">
          <Link href="/docs" className="text-neutral-400 hover:text-neutral-200 transition-colors">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </Link>
          <span className="font-mono text-sm font-semibold">Miadi-Agent</span>
          <div className="w-5" />
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-6 md:px-6 md:py-12 lg:px-8">

        {/* Breadcrumb - hidden on mobile (sticky header replaces it) */}
        <nav className="hidden md:block font-mono text-xs text-neutral-500 mb-4">
          <Link href="/docs" className="hover:text-neutral-300 transition-colors">docs</Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-200">miadi-agent</span>
        </nav>

        {/* Hero */}
        <header className="mb-8">
          <div className="flex items-start gap-4 mb-4">
            <div
              className="w-14 h-14 md:w-16 md:h-16 rounded-full flex-shrink-0 shadow-lg shadow-amber-500/20"
              style={{
                background: "conic-gradient(from 225deg, #FFD700 0 25%, #DC143C 25% 50%, #5a5a80 50% 75%, #E8E8E8 75% 100%)",
              }}
              aria-hidden="true"
            />
            <div className="flex-1 min-w-0 pt-1">
              <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance">
                Miadi-Agent
              </h1>
            </div>
          </div>
          <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
            The agentic runtime that lets Miadi operate as a living, conversational service.{" "}
            <em className="text-neutral-200">Hermes-Agent</em> is the technical runtime boundary;{" "}
            <em className="text-neutral-200">Miadi-Agent</em> is the product identity it is becoming.
          </p>
        </header>

        {/* Status pills - vertical list on mobile, wrap on larger */}
        <div className="mb-10 space-y-2 md:space-y-0 md:flex md:flex-wrap md:gap-2">
          {STATUS_ITEMS.map(s => (
            <div 
              key={s.label} 
              className="flex items-start md:items-center gap-2 py-2 px-3 bg-neutral-900 border border-neutral-800 rounded-lg md:rounded-full md:py-1.5"
            >
              <span className="font-mono text-xs font-semibold text-amber-400 shrink-0">{s.label}</span>
              <span className="text-sm md:text-xs text-neutral-400">{s.value}</span>
            </div>
          ))}
        </div>

        {/* Quick nav for mobile */}
        <div className="mb-10 md:hidden">
          <div className="font-mono text-xs uppercase tracking-wider text-neutral-500 mb-3">Jump to</div>
          <div className="flex flex-wrap gap-2">
            {["System landscape", "Core intent", "Ownership", "Contracts", "Tensions", "Navigator"].map(label => (
              <a 
                key={label}
                href={`#${label.toLowerCase().replace(/\s/g, '-')}`}
                className="px-3 py-2 text-sm bg-neutral-900 border border-neutral-700 rounded-lg text-neutral-300 active:bg-neutral-800 transition-colors"
              >
                {label}
              </a>
            ))}
          </div>
        </div>

        {/* System landscape */}
        <Section id="system-landscape" eyebrow="System landscape" title="User · Surfaces · Agent · Domains">
          <p className="text-base text-neutral-300 leading-relaxed mb-5">
            One picture before the architecture: the user reaches the Miadi-Agent through several access surfaces.
            The agent holds <em className="text-neutral-100">session handles</em> — the gold-weighted threads — and
            routes them into the domains (repositories, issues, and runtimes grouped by project context).
            The agent is the bridge, not the destination.
          </p>
          <DiagramCard>
            <MermaidRenderer chart={DIAGRAM_SYSTEM_LANDSCAPE} title="System Landscape" />
          </DiagramCard>
          <p className="text-sm text-neutral-500 mt-4 leading-relaxed">
            One session can target multiple domains over its lifetime — that&apos;s the &quot;walking with continuity&quot; promise.
            See the glossary on the Navigator page for the full domain vocabulary.
          </p>
        </Section>

        {/* Intent */}
        <Section id="core-intent" eyebrow="Core creative intent" title="A stable runtime layer">
          <div className="space-y-5 text-base text-neutral-300 leading-relaxed">
            <p>
              Miadi-Agent is not a duplicate of an old agent folder. It is a{" "}
              <strong className="text-neutral-100">stable runtime layer</strong> that can converse with the user inside the Miadi
              space, execute delegated work reliably, preserve continuity across sessions, and remain
              replaceable as a forked runtime boundary — without becoming tangled in app code.
            </p>
            <p>
              A working session has a <em>name</em>, not a location. Once named, you{" "}
              <Code>attach</Code> it from any terminal, any device — the desktop pane,
              a fresh window, the phone — and every attached client sees the same live byte stream as
              it happens. The original shell may be running in window 47 of 120; you never have to find
              it. Long-running agents (claude-code, gemini, copilot) live inside named sessions and
              survive detach without losing state.
            </p>
            <p>
              The runtime lives under <Code>runtime/hermes-agent</Code>. The product
              and spec name is <Code>miadi-agent</Code>. The rename happens when the
              launch contract and fork policy are stable — not before.
            </p>
          </div>
        </Section>

        {/* Ownership split */}
        <Section id="ownership" eyebrow="Responsibility split" title="Who owns what">
          <div className="space-y-4">
            {OWNERSHIP.map(o => (
              <div 
                key={o.owner} 
                className={`${o.bgColor} border-l-4 ${o.color} rounded-lg p-4 md:p-5`}
              >
                <div className={`font-mono text-sm font-bold ${o.textColor} mb-3`}>
                  {o.owner}
                </div>
                <ul className="space-y-2">
                  {o.items.map(item => (
                    <li key={item} className="text-sm text-neutral-300 leading-relaxed flex items-start gap-3">
                      <span className="text-neutral-500 mt-0.5">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-8 font-mono text-xs tracking-widest uppercase text-neutral-500">
            What flows between them
          </div>
          <DiagramCard className="mt-3">
            <MermaidRenderer chart={DIAGRAM_RESPONSIBILITY_FLOW} title="Responsibility Flow" />
          </DiagramCard>
          <p className="text-sm text-neutral-500 mt-4 leading-relaxed">
            The platform speaks A2A envelopes; the runtime executes them and emits trace + continuity payloads;
            the orchestration-kit chooses recipes the platform applies. The provider shim is the runtime&apos;s
            boundary with claude-code, gemini, and copilot.
          </p>
        </Section>

        {/* Phase 1 contracts */}
        <Section id="contracts" eyebrow="Phase 1 · in progress" title="Contract surface">
          <div className="space-y-3">
            {CONTRACTS.map(c => (
              <div 
                key={c.id} 
                className="bg-neutral-900/50 border-l-4 border-amber-500 rounded-lg p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="font-mono text-base text-amber-400 font-bold shrink-0">
                    {c.id}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-base mb-1">{c.title}</div>
                    <div className="text-sm text-neutral-400 leading-relaxed">{c.desc}</div>
                    <div className="font-mono text-xs text-neutral-600 mt-3 break-all">
                      rispecs/miadi-code/miadi-agent/{c.file}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 font-mono text-xs tracking-widest uppercase text-neutral-500">
            What the contract data looks like
          </div>
          <p className="text-sm text-neutral-500 mt-2 mb-5 leading-relaxed">
            Two excerpts from the canonical JSON schemas in{" "}
            <Code size="sm">rispecs/tide-runtime/deep-dive-review/schemas/</Code>.
            These are the shapes the runtime accepts and emits.
          </p>
          
          {/* Schema cards - always stack on mobile */}
          <div className="space-y-4 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
            <SchemaBlock title="a2a-task-request.v1" schema={TASK_REQUEST_SCHEMA} />
            <SchemaBlock title="session-continuity-payload.v1" schema={SESSION_CONTINUITY_SCHEMA} />
          </div>
        </Section>

        {/* Tensions */}
        <Section id="tensions" eyebrow="Structural tension" title="Current reality → Desired outcome">
          <p className="text-sm text-neutral-500 mb-5 leading-relaxed">
            Each row holds two truths at once. The tension between them is what advances the work — not a gap to close.
          </p>
          <div className="space-y-4">
            {TENSIONS.map((t, i) => (
              <div 
                key={i} 
                className="bg-neutral-900/50 rounded-xl overflow-hidden"
              >
                {/* Current reality */}
                <div className="p-4 border-b border-neutral-800">
                  <div className="font-mono text-[10px] tracking-widest uppercase text-neutral-500 mb-2">
                    Current reality
                  </div>
                  <div className="text-sm text-neutral-300 leading-relaxed">{t.cr}</div>
                </div>
                
                {/* Arrow divider */}
                <div className="flex items-center justify-center py-2 bg-amber-500/10">
                  <span className="font-mono text-amber-400 text-lg">↓</span>
                </div>
                
                {/* Desired outcome */}
                <div className="p-4 bg-amber-500/5">
                  <div className="font-mono text-[10px] tracking-widest uppercase text-amber-400 mb-2">
                    Desired outcome
                  </div>
                  <div className="text-sm text-neutral-100 leading-relaxed">{t.doutcome}</div>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* Navigator link */}
        <Section id="navigator" eyebrow="In this section" title="Docs & surfaces">
          <div className="space-y-3">
            {NAV_ITEMS.map(n => (
              <Link key={n.href} href={n.href} className="block group">
                <div className="bg-neutral-900 border border-neutral-700 hover:border-amber-500/50 rounded-xl p-5 transition-all active:scale-[0.98]">
                  <div className="flex items-center gap-4">
                    <span className="font-mono text-xs px-2.5 py-1 border border-amber-500 rounded-full text-amber-400 shrink-0">
                      {n.badge}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-base group-hover:text-amber-400 transition-colors">
                        {n.label}
                      </div>
                      <div className="text-sm text-neutral-500 mt-1 leading-relaxed">
                        {n.desc}
                      </div>
                    </div>
                    <span className="text-neutral-500 group-hover:text-amber-400 transition-colors text-xl">
                      →
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </Section>

        {/* Footer */}
        <footer className="mt-12 pt-6 border-t border-neutral-800">
          <div className="font-mono text-xs text-neutral-600 mb-3">Related issues</div>
          <div className="space-y-2 md:space-y-0 md:flex md:flex-wrap md:gap-x-4 md:gap-y-2">
            {[
              ["jgwill/Miadi#250", "Hermes Agent runtime boundary"],
              ["jgwill/Miadi#265", "Hermes Navigator v1 focus contract"],
              ["jgwill/Miadi#270", "Navigator docs UI"],
            ].map(([ref, label]) => (
              <div key={ref} className="text-sm md:text-xs font-mono">
                <span className="text-neutral-400">{ref}</span>
                <span className="text-neutral-600 ml-2">— {label}</span>
              </div>
            ))}
          </div>
        </footer>

      </div>
    </main>
  )
}

function Section({ id, eyebrow, title, children }: { id?: string; eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mb-12 scroll-mt-16">
      <div className="font-mono text-xs tracking-widest uppercase text-amber-500 mb-2">
        {eyebrow}
      </div>
      <h2 className="font-mono text-xl md:text-2xl font-bold mb-5 text-balance">
        {title}
      </h2>
      {children}
    </section>
  )
}

function DiagramCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-xl overflow-hidden ${className}`}>
      <div className="overflow-x-auto p-3 md:p-4">
        <div className="min-w-[320px]">
          {children}
        </div>
      </div>
    </div>
  )
}

function SchemaBlock({ title, schema }: { title: string; schema: string }) {
  return (
    <div className="bg-neutral-900 rounded-xl overflow-hidden">
      <div className="px-4 py-2 bg-neutral-800/50 border-b border-neutral-700">
        <span className="font-mono text-xs text-amber-400">{title}</span>
      </div>
      <div className="overflow-x-auto">
        <pre className="font-mono text-xs leading-relaxed p-4 text-neutral-300 whitespace-pre">
          {schema}
        </pre>
      </div>
    </div>
  )
}

function Code({ children, size = "base" }: { children: React.ReactNode; size?: "sm" | "base" }) {
  const sizeClasses = size === "sm" ? "text-xs px-1.5 py-0.5" : "text-sm px-2 py-1"
  return (
    <code className={`${sizeClasses} bg-neutral-800 rounded font-mono text-amber-300`}>
      {children}
    </code>
  )
}
