import Link from "next/link"

export const metadata = {
  title: "Miadi-Agent — Docs",
  description: "Agentic runtime for the Miadi service boundary",
}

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
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "20px 0 40px" }}>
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

        {/* Intent */}
        <Section eyebrow="Core creative intent" title="A stable runtime layer">
          <p style={{ fontSize: 15, lineHeight: 1.7, color: "#d8d8d8", maxWidth: 720, margin: 0 }}>
            Miadi-Agent is not a duplicate of an old agent folder. It is a{" "}
            <strong>stable runtime layer</strong> that can converse with the user inside the Miadi
            space, execute delegated work reliably, preserve continuity across sessions, and remain
            replaceable as a forked runtime boundary — without becoming tangled in app code.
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
        </Section>

        {/* Tensions */}
        <Section eyebrow="Structural tension" title="What this is navigating">
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {[
              ["Capability parity vs. implementation freedom", "Must match Miadi-Code behaviors — but not share its internals."],
              ["Service boundary vs. codebase entanglement", "Lives inside the Miadi ecosystem, but upgrades and replacement must stay possible."],
              ["Forked runtime vs. long-term maintenance", "The fork is a starting point, not an unbounded rewrite."],
              ["Single provider vs. multi-provider parity", "Orchestration must work across claude-code, gemini, copilot, ava-pi-coding-agent."],
            ].map(([t, d]) => (
              <div key={t} style={{
                background: "#242424", border: "1px solid #404040", borderRadius: 8, padding: "10px 14px",
              }}>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 2 }}>{t}</div>
                <div style={{ fontSize: 13, color: "#959595" }}>{d}</div>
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
