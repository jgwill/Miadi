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

const DIAGRAM_RESPONSIBILITY_FLOW =`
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
    color: "#FFD700",
    items: ["orchestration entrypoints", "routing & service integration", "issue/spec traceability", "persistence & product concerns"],
  },
  {
    owner: "runtime/hermes-agent",
    color: "#DC143C",
    items: ["agent bootstrap", "task execution lifecycle", "session continuity", "provider dispatch shim", "logs & trace emission"],
  },
  {
    owner: "miadi-orchestration-kit",
    color: "#E8E8E8",
    items: ["reusable orchestration recipes/plugins", "cross-provider workflow composition", "parity rules for coding agents", "contribution & maintenance flows"],
  },
]

const NAV_ITEMS = [
  { href: "/docs/miadi-agent/navigator", label: "Hermes Navigator", badge: "UI", desc: "Multiverse context surface — 8-section interactive docs" },
]

export default function MiadiAgentDocsPage() {
  return (
    <main
      style={{
        background: "oklch(0.145 0 0)",
        color: "oklch(0.985 0 0)",
        minHeight: "100vh",
        fontFamily: "'Nunito', system-ui, sans-serif",
      }}
    >
      <div style={{ maxWidth: 900, margin: "0 auto", padding: "48px 32px" }}>

        {/* Breadcrumb */}
        <div style={{ fontFamily: "monospace", fontSize: 12, color: "#959595", marginBottom: 12 }}>
          <Link href="/docs" style={{ color: "#959595", textDecoration: "none" }}>docs</Link>
          {" / "}
          <span style={{ color: "#f9f9f9" }}>miadi-agent</span>
        </div>

        {/* Hero */}
        <div style={{ display: "flex", alignItems: "flex-start", gap: 20, marginBottom: 8 }}>
          <div
            style={{
              width: 48, height: 48, borderRadius: "50%", flexShrink: 0, marginTop: 4,
              background: "conic-gradient(from 225deg, #FFD700 0 25%, #DC143C 25% 50%, #5a5a80 50% 75%, #E8E8E8 75% 100%)",
            }}
          />
          <div>
            <h1 style={{ fontFamily: "monospace", fontSize: 36, margin: 0, letterSpacing: "0.01em", fontWeight: 700 }}>
              Miadi-Agent
            </h1>
            <p style={{ fontSize: 17, color: "#959595", margin: "6px 0 0", lineHeight: 1.5, maxWidth: 680 }}>
              The agentic runtime that lets Miadi operate as a living, conversational service.{" "}
              <em style={{ color: "#f9f9f9" }}>Hermes-Agent</em> is the technical runtime boundary;{" "}
              <em style={{ color: "#f9f9f9" }}>Miadi-Agent</em> is the product identity it is becoming.
            </p>
          </div>
        </div>

        {/* Status pills */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "20px 0 32px" }}>
          {STATUS_ITEMS.map(s => (
            <span key={s.label} style={{
              fontFamily: "monospace", fontSize: 11, padding: "4px 10px",
              border: "1px solid #404040", borderRadius: 999, color: "#959595",
            }}>
              <strong style={{ color: "#f9f9f9", marginRight: 4 }}>{s.label}</strong>
              {s.value}
            </span>
          ))}
        </div>

        {/* System landscape — "you are here" */}
        <Section eyebrow="System landscape · you are here" title="User · Surfaces · Agent · Universes">
          <p style={{ fontSize: 14, lineHeight: 1.6, color: "#d8d8d8", maxWidth: 720, margin: "0 0 14px" }}>
            One picture before the architecture: the user reaches the Miadi-Agent through several access surfaces.
            The agent holds <em style={{ color: "#f9f9f9" }}>session handles</em> — the gold-weighted threads — and
            routes them into the universes (project domains: repositories, issues, and runtimes).
            The agent is the bridge, not the destination.
          </p>
          <div style={{ background: "#fff", border: "1px solid #404040", borderRadius: 10, padding: 14 }}>
            <MermaidRenderer chart={DIAGRAM_SYSTEM_LANDSCAPE} />
          </div>
          <p style={{ fontSize: 12, color: "#707070", margin: "10px 0 0", maxWidth: 720, fontStyle: "italic" }}>
            One session can target multiple universes over its lifetime — that&apos;s the &quot;walking with continuity&quot; promise.
            Universe = project domain (see the glossary on the Navigator page).
          </p>
        </Section>

        {/* Intent */}
        <Section eyebrow="Core creative intent" title="A stable runtime layer">
          <p style={{ fontSize: 15, lineHeight: 1.7, color: "#d8d8d8", maxWidth: 720, margin: 0 }}>
            Miadi-Agent is not a duplicate of an old agent folder. It is a{" "}
            <strong>stable runtime layer</strong> that can converse with the user inside the Miadi
            space, execute delegated work reliably, preserve continuity across sessions, and remain
            replaceable as a forked runtime boundary — without becoming tangled in app code.
          </p>
          <p style={{ fontSize: 15, lineHeight: 1.7, color: "#d8d8d8", maxWidth: 720, margin: "12px 0 0" }}>
            A working session has a <em>name</em>, not a location. Once named, you{" "}
            <code style={codeStyle}>attach</code> it from any terminal, any device — the desktop pane,
            a fresh window, the phone — and every attached client sees the same live byte stream as
            it happens. The original shell may be running in window 47 of 120; you never have to find
            it. Long-running agents (claude-code, gemini, copilot) live inside named sessions and
            survive detach without losing state.
          </p>
          <p style={{ fontSize: 15, lineHeight: 1.7, color: "#d8d8d8", maxWidth: 720, margin: "12px 0 0" }}>
            The runtime lives under <code style={codeStyle}>runtime/hermes-agent</code>. The product
            and spec name is <code style={codeStyle}>miadi-agent</code>. The rename happens when the
            launch contract and fork policy are stable — not before.
          </p>
        </Section>

        {/* Ownership split */}
        <Section eyebrow="Responsibility split" title="Who owns what">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
            {OWNERSHIP.map(o => (
              <div key={o.owner} style={{
                background: "#242424", border: "1px solid #404040",
                borderTop: `3px solid ${o.color}`,
                borderRadius: 10, padding: "14px 16px",
              }}>
                <div style={{ fontFamily: "monospace", fontSize: 12, fontWeight: 700, color: o.color, marginBottom: 10 }}>
                  {o.owner}
                </div>
                <ul style={{ margin: 0, padding: "0 0 0 16px", listStyle: "disc" }}>
                  {o.items.map(item => (
                    <li key={item} style={{ fontSize: 13, color: "#d8d8d8", lineHeight: 1.6 }}>{item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 18, fontFamily: "monospace", fontSize: 11, letterSpacing: ".12em", textTransform: "uppercase", color: "#959595" }}>What flows between them</div>
          <div style={{ marginTop: 6, background: "#fff", border: "1px solid #404040", borderRadius: 10, padding: 12 }}>
            <MermaidRenderer chart={DIAGRAM_RESPONSIBILITY_FLOW} />
          </div>
          <p style={{ fontSize: 13, color: "#959595", margin: "10px 0 0", maxWidth: 720 }}>
            The platform speaks A2A envelopes; the runtime executes them and emits trace + continuity payloads;
            the orchestration-kit chooses recipes the platform applies. The provider shim is the runtime&apos;s
            boundary with claude-code, gemini, and copilot.
          </p>
        </Section>

        {/* Phase 1 contracts */}
        <Section eyebrow="Phase 1 · in progress" title="Contract surface">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {CONTRACTS.map(c => (
              <div key={c.id} style={{
                background: "#2a2a2a", border: "1px solid #404040",
                borderLeft: "3px solid #d4a843",
                borderRadius: 8, padding: "12px 16px",
                display: "flex", alignItems: "flex-start", gap: 14,
              }}>
                <span style={{ fontFamily: "monospace", fontSize: 13, color: "#d4a843", width: 22, flexShrink: 0, paddingTop: 1 }}>
                  {c.id}
                </span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 3 }}>{c.title}</div>
                  <div style={{ fontSize: 13, color: "#959595" }}>{c.desc}</div>
                  <div style={{ fontFamily: "monospace", fontSize: 11, color: "#555", marginTop: 6 }}>
                    rispecs/miadi-code/miadi-agent/{c.file}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 22, fontFamily: "monospace", fontSize: 11, letterSpacing: ".12em", textTransform: "uppercase", color: "#959595" }}>What the contract data actually looks like</div>
          <p style={{ fontSize: 13, color: "#959595", margin: "6px 0 10px", maxWidth: 720 }}>
            Two excerpts from the canonical JSON schemas in{" "}
            <code style={codeStyle}>rispecs/hermes-navigator/deep-dive-review/schemas/</code>.
            These are the shapes the runtime accepts and emits — not illustrations.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <div style={{ fontFamily: "monospace", fontSize: 11, color: "#d4a843", marginBottom: 6 }}>a2a-task-request.v1</div>
              <pre style={{
                fontFamily: "monospace", fontSize: 11, lineHeight: 1.5,
                background: "#0f0f0f", border: "1px solid #404040", borderRadius: 8,
                padding: "12px 14px", color: "#d8d8d8", overflowX: "auto", margin: 0,
              }}>{`{
  "schemaVersion": "a2a-task-request.v1",
  "taskId": "task-2026-05-12-08c4",
  "intent": "string",
  "instructions": "string",
  "universeId": "miadi",
  "continuity": { /* SessionContinuity */ },
  "constraints": {
    "allowedActions": [
      "read_files","write_files","run_commands",
      "spawn_subagents","send_terminal_input",
      "focus_universe","use_mcp_tools"
    ],
    "requiresApprovalFor": [
      "write_files","run_commands","spawn_terminal"
    ],
    "timeBudgetSeconds": 600,
    "maxOutputBytes": 1048576
  },
  "expectedResult": {
    "kind": "analysis|patch|artifact|continuation|status",
    "acceptanceCriteria": [ ... ]
  }
}`}</pre>
            </div>
            <div>
              <div style={{ fontFamily: "monospace", fontSize: 11, color: "#d4a843", marginBottom: 6 }}>session-continuity-payload.v1</div>
              <pre style={{
                fontFamily: "monospace", fontSize: 11, lineHeight: 1.5,
                background: "#0f0f0f", border: "1px solid #404040", borderRadius: 8,
                padding: "12px 14px", color: "#d8d8d8", overflowX: "auto", margin: 0,
              }}>{`{
  "schemaVersion": "session-continuity-payload.v1",
  "parentSessionId": "string",
  "childSessionId": "string",
  "traceId": "string",
  "activeUniverseId": "miadi",
  "conversationSummary": "string",
  "openWork": [{
    "id": "w-1",
    "description": "string",
    "status": "pending|in_progress|blocked|needs_human|done",
    "universeId": "miadi"
  }],
  "rispecRefs": [
    "rispecs/hermes-navigator/00-...spec.md"
  ],
  "approvalState": {
    "mode": "observer|active-controller",
    "pendingProposalIds": [ "prop-..." ]
  }
}`}</pre>
            </div>
          </div>
        </Section>

        {/* Tensions */}
        <Section eyebrow="Structural tension" title="Current reality → Desired outcome">
          <p style={{ fontSize: 14, lineHeight: 1.6, color: "#959595", margin: "0 0 14px", maxWidth: 720 }}>
            Each row holds two truths at once. The tension between them is what advances the work — not a gap to close.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[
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
            ].map((t, i) => (
              <div key={i} style={{
                background: "#242424", border: "1px solid #404040", borderRadius: 8,
                padding: "12px 14px",
                display: "grid", gridTemplateColumns: "1fr auto 1fr", gap: 14, alignItems: "center",
              }}>
                <div>
                  <div style={{ fontFamily: "monospace", fontSize: 10, letterSpacing: ".14em", textTransform: "uppercase", color: "#959595", marginBottom: 3 }}>Current reality</div>
                  <div style={{ fontSize: 13, color: "#d8d8d8", lineHeight: 1.5 }}>{t.cr}</div>
                </div>
                <span style={{ fontFamily: "monospace", fontSize: 18, color: "#d4a843", lineHeight: 1 }}>→</span>
                <div>
                  <div style={{ fontFamily: "monospace", fontSize: 10, letterSpacing: ".14em", textTransform: "uppercase", color: "#d4a843", marginBottom: 3 }}>Desired outcome</div>
                  <div style={{ fontSize: 13, color: "#f9f9f9", lineHeight: 1.5 }}>{t.doutcome}</div>
                </div>
              </div>
            ))}
          </div>
        </Section>

        {/* In this section (navigator link) */}
        <Section eyebrow="In this section" title="Docs & surfaces">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {NAV_ITEMS.map(n => (
              <Link key={n.href} href={n.href} style={{ textDecoration: "none" }}>
                <div style={{
                  background: "#242424", border: "1px solid #404040",
                  borderRadius: 10, padding: "14px 18px",
                  display: "flex", alignItems: "center", gap: 14,
                  transition: "border-color .2s",
                  cursor: "pointer",
                }}>
                  <span style={{
                    fontFamily: "monospace", fontSize: 10, padding: "2px 8px",
                    border: "1px solid #d4a843", borderRadius: 999, color: "#d4a843",
                    flexShrink: 0,
                  }}>{n.badge}</span>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{n.label}</div>
                    <div style={{ fontSize: 13, color: "#959595", marginTop: 2 }}>{n.desc}</div>
                  </div>
                  <span style={{ marginLeft: "auto", color: "#555", fontSize: 18 }}>→</span>
                </div>
              </Link>
            ))}
          </div>
        </Section>

        {/* Issues */}
        <div style={{ marginTop: 48, paddingTop: 24, borderTop: "1px solid #404040" }}>
          <div style={{ fontFamily: "monospace", fontSize: 11, color: "#555", display: "flex", flexWrap: "wrap", gap: 12 }}>
            {[
              ["jgwill/Miadi#250", "Hermes Agent runtime boundary"],
              ["jgwill/Miadi#265", "Hermes Navigator v1 focus contract"],
              ["jgwill/Miadi#270", "Navigator docs UI"],
            ].map(([ref, label]) => (
              <span key={ref}>
                <strong style={{ color: "#707070" }}>{ref}</strong>
                {" — "}{label}
              </span>
            ))}
          </div>
        </div>

      </div>
    </main>
  )
}

function Section({ eyebrow, title, children }: { eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 40 }}>
      <div style={{ fontFamily: "monospace", fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: "#d4a843", marginBottom: 4 }}>
        {eyebrow}
      </div>
      <h2 style={{ fontFamily: "monospace", fontSize: 22, margin: "0 0 14px", fontWeight: 700 }}>{title}</h2>
      {children}
    </div>
  )
}

const codeStyle: React.CSSProperties = {
  fontFamily: "monospace", fontSize: 13,
  background: "#373737", padding: "1px 6px", borderRadius: 4,
}
