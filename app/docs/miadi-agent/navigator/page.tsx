'use client'

import { useState } from 'react'
import Link from 'next/link'
import { MultiverseWheel, UniversePanel, TerminalSwarm } from './_wheel'
import { HnavigWidget, FauxTerminal, DesktopStage } from './_widget'
import { SessionsPanel, ApprovalQueue, TelegramFlow } from './_sessions'
import { ReflectionsView } from './_reflections'
import { UNIVERSES, type Session } from './_data'

const NAV = [
  { id: "overview",   num: "00", label: "Overview",             section: "Concept" },
  { id: "discreet",   num: "01", label: "Discreet widget",      section: "Surfaces" },
  { id: "multiverse", num: "02", label: "Multiverse view",      section: "Surfaces" },
  { id: "sessions",   num: "03", label: "Named sessions",       section: "Surfaces" },
  { id: "approval",   num: "04", label: "Approval queue",       section: "Surfaces" },
  { id: "telegram",   num: "05", label: "Telegram continuity",  section: "Surfaces" },
  { id: "swarm",      num: "06", label: "120-terminal swarm",   section: "Scale" },
  { id: "reflect",    num: "07", label: "Reflections",          section: "Dialogue" },
] as const

type SectionId = typeof NAV[number]["id"]

export default function NavigatorPage() {
  const [section, setSection] = useState<SectionId>("overview")
  const [selectedU, setSelectedU] = useState("miadi")
  const [peeking, setPeeking] = useState(false)

  const onResume = (_s: Session) => setSection("telegram")

  const grouped = NAV.reduce<Record<string, typeof NAV[number][]>>((acc, n) => {
    (acc[n.section] = acc[n.section] || []).push(n)
    return acc
  }, {})

  return (
    <div style={{
      display: "grid", gridTemplateColumns: "260px 1fr",
      minHeight: "100vh", background: "oklch(0.145 0 0)",
      color: "oklch(0.985 0 0)", fontFamily: "'Nunito', system-ui, sans-serif",
    }}>
      {/* Sidebar */}
      <aside style={{
        borderRight: "1px solid #404040", padding: "24px 18px",
        position: "sticky", top: 0, height: "100vh", overflowY: "auto",
        background: "oklch(0.145 0 0)",
      }}>
        <div style={{ paddingBottom: 16, borderBottom: "1px solid #404040", marginBottom: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: "monospace", fontSize: 16, letterSpacing: ".04em", marginBottom: 4 }}>
            <span style={{ width: 14, height: 14, borderRadius: "50%", background: "conic-gradient(from 225deg, #FFD700 0 25%, #DC143C 25% 50%, #5a5a80 50% 75%, #E8E8E8 75% 100%)", flexShrink: 0 }} />
            Hermes Navigator
          </div>
          <div style={{ fontFamily: "monospace", fontSize: 11, color: "#959595" }}>/docs/miadi-agent/navigator</div>
        </div>

        {Object.entries(grouped).map(([sect, items]) => (
          <div key={sect}>
            <div style={{ fontSize: 10, letterSpacing: ".14em", textTransform: "uppercase", color: "#959595", margin: "16px 0 6px" }}>{sect}</div>
            {items.map(n => (
              <button key={n.id}
                onClick={() => setSection(n.id)}
                style={{
                  display: "flex", alignItems: "center", gap: 10,
                  padding: "7px 10px", margin: "0 -10px", borderRadius: 6,
                  color: section === n.id ? "#d4a843" : "#f9f9f9",
                  background: section === n.id ? "rgba(212,168,67,0.1)" : "none",
                  border: "none", cursor: "pointer", fontSize: 14,
                  textAlign: "left", width: "calc(100% + 20px)", fontFamily: "inherit",
                }}
              >
                <span style={{ fontFamily: "monospace", fontSize: 11, color: section === n.id ? "#d4a843" : "#959595", width: 18 }}>{n.num}</span>
                <span>{n.label}</span>
              </button>
            ))}
          </div>
        ))}

        <div style={{ marginTop: 24, paddingTop: 16, borderTop: "1px solid #404040" }}>
          <Link href="/docs/miadi-agent" style={{ fontFamily: "monospace", fontSize: 11, color: "#555", textDecoration: "none" }}>← miadi-agent</Link>
        </div>
      </aside>

      {/* Main */}
      <main style={{ padding: "48px 56px", maxWidth: 1100 }}>
        {section === "overview"   && <OverviewSection selectedU={selectedU} setSelectedU={setSelectedU} />}
        {section === "discreet"   && <DiscreetSection selectedU={selectedU} peeking={peeking} setPeeking={setPeeking} />}
        {section === "multiverse" && <MultiverseSection selectedU={selectedU} setSelectedU={setSelectedU} />}
        {section === "sessions"   && <SessionsSection onResume={onResume} />}
        {section === "approval"   && <ApprovalSection />}
        {section === "telegram"   && <TelegramSection />}
        {section === "swarm"      && <SwarmSection />}
        {section === "reflect"    && <ReflectSection />}
      </main>
    </div>
  )
}

// ── Section shells ────────────────────────────────────────────────────────

function Crumb({ path }: { path: string }) {
  return <div style={{ fontFamily: "monospace", fontSize: 12, color: "#959595", marginBottom: 12 }}>{path}</div>
}
function Eyebrow({ text }: { text: string }) {
  return <div style={{ fontFamily: "monospace", fontSize: 11, letterSpacing: ".14em", textTransform: "uppercase", color: "#d4a843", marginBottom: 4 }}>{text}</div>
}
function H1({ children }: { children: React.ReactNode }) {
  return <h1 style={{ fontFamily: "monospace", fontSize: 36, lineHeight: 1.1, margin: "0 0 8px", letterSpacing: ".01em" }}>{children}</h1>
}
function Lede({ children }: { children: React.ReactNode }) {
  return <p style={{ fontSize: 17, lineHeight: 1.6, color: "#959595", maxWidth: 720, margin: "0 0 28px" }}>{children}</p>
}
function DemoBox({ label, children, flush }: { label: string; children: React.ReactNode; flush?: boolean }) {
  return (
    <div style={{ margin: "24px 0", border: "1px solid #404040", borderRadius: 12, background: "#242424", overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 16px", borderBottom: "1px solid #404040", background: "#2a2a2a", fontFamily: "monospace", fontSize: 11, color: "#959595" }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#d4a843", animation: "pulse 2.5s ease-in-out infinite" }} />
        <span style={{ letterSpacing: ".12em", textTransform: "uppercase" }}>{label}</span>
      </div>
      <div style={{ padding: flush ? 0 : 28 }}>{children}</div>
    </div>
  )
}

// ── Overview ──────────────────────────────────────────────────────────────

function OverviewSection({ selectedU, setSelectedU }: { selectedU: string; setSelectedU: (id: string) => void }) {
  return (
    <>
      <Crumb path="docs / miadi-agent / navigator" />
      <H1>Hermes Navigator</H1>
      <Lede>
        A multiverse context layer for terminal-heavy development. Three active universes,
        ~120 terminals, and a fourth universe still <em style={{ color: "#f9f9f9" }}>unborn</em> — designed to learn from
        the three. Transforms an environment where intelligence is buried into one where context surfaces instantly.
      </Lede>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "0 0 36px" }}>
        {[["Issue","jgwill/Miadi#265"],["Phase","1 · R1+R4"],["Mode","observer (default)"],["Daemon","hnavig"]].map(([k,v]) => (
          <span key={k} style={{ fontFamily: "monospace", fontSize: 11, padding: "4px 10px", border: "1px solid #404040", borderRadius: 999, color: "#959595" }}>
            <strong style={{ color: "#f9f9f9", marginRight: 4 }}>{k}</strong>{v}
          </span>
        ))}
      </div>

      <Eyebrow text="Creative intent" />
      <h2 style={{ fontFamily: "monospace", fontSize: 24, margin: "0 0 12px" }}>"Research is Ceremony"</h2>
      <div style={{ fontSize: 15, lineHeight: 1.7, color: "#d8d8d8", maxWidth: 720, marginBottom: 36 }}>
        <p style={{ margin: "0 0 12px" }}>The system exists not to <em>fix fragmentation</em>, but to <em>create cohesion</em>: every terminal, editor buffer, and session becomes a knowable node in a visible landscape.</p>
        <p style={{ margin: 0 }}>The discreet widget is the resting state — 95% of the time, a small badge. The expanded view is for when you ask.</p>
      </div>

      <Eyebrow text="The four directions of the navigator" />
      <h2 style={{ fontFamily: "monospace", fontSize: 24, margin: "0 0 12px" }}>One wheel, four universes</h2>
      <DemoBox label="overview · click a quadrant">
        <MultiverseWheel selected={selectedU} onSelect={setSelectedU} />
        <div style={{ textAlign: "center", marginTop: 12, fontFamily: "monospace", fontSize: 12, color: "#959595" }}>
          selected: <span style={{ color: UNIVERSES.find(u => u.id === selectedU)?.color }}>{selectedU}</span>
        </div>
      </DemoBox>
      <p style={{ fontSize: 13, color: "#959595", margin: "-8px 0 24px", maxWidth: 720 }}>
        Each quadrant is a development universe. The west quadrant (Epangishmok) is the unborn fourth — drawn dashed.
        Selecting it reveals the inheritance edges from the three active universes.
      </p>

      <Eyebrow text="What you build with it" />
      <h2 style={{ fontFamily: "monospace", fontSize: 24, margin: "0 0 12px" }}>The four scenarios</h2>
      <div style={{ fontSize: 15, lineHeight: 1.7, color: "#d8d8d8", maxWidth: 720 }}>
        {[
          ["Morning orientation.", "Sit at the desk, glance at the widget. 14 Miadi terminals, last cwd ~/src/Miadi/rispecs/, 14 hours since last touch. No reconstruction."],
          ["Walking with continuity.", "Name a session. Walk away. Continue on Telegram. Return home to a desktop already prepared."],
          ["Safe active control.", '"Close all Aureon test terminals." Three proposals appear in the queue. Approve in one keystroke. Never drop into a script.'],
          ["Adopting the unborn.", "When the fourth universe is named, its first context is composed from the patterns it descends from."],
        ].map(([title, body]) => (
          <p key={title} style={{ margin: "0 0 12px" }}>
            <strong>{title}</strong> {body}
          </p>
        ))}
      </div>
    </>
  )
}

// ── Discreet Widget ───────────────────────────────────────────────────────

function DiscreetSection({ selectedU, peeking, setPeeking }: { selectedU: string; peeking: boolean; setPeeking: (v: boolean) => void }) {
  const u = UNIVERSES.find(x => x.id === selectedU) || UNIVERSES[0]
  return (
    <>
      <Crumb path="surfaces / discreet widget" />
      <Eyebrow text="R6 · the resting state" />
      <H1>Discreet widget</H1>
      <Lede>
        At rest, ~168×28 pixels. Lives at the corner of your desktop. Tells you which universe the active pane
        belongs to and how many siblings it has. Hover to peek; click the pin to expand fullscreen.
      </Lede>
      <DemoBox label="desktop · widget docked bottom-right" flush>
        <DesktopStage accent={u.color} widget={
          <HnavigWidget universe={selectedU} peeking={peeking}
            onPeek={() => setPeeking(true)}
            onCollapse={() => setPeeking(false)}
            onPin={() => setPeeking(false)} />
        }>
          <FauxTerminal title="miadi-spec:0.0" highlight lines={[
            { prompt: "$", text: "git status" },
            { kind: "out", text: "On branch feat/hermes-navigator-docs-265" },
            { kind: "out", text: "Changes not staged for commit:" },
            { kind: "out", text: "  modified:   rispecs/00-master.spec.md" },
            { prompt: "$", text: "hnavig detect --cwd ." },
            { kind: "hl",  text: "miadi  EXPLICIT/100" },
            { prompt: "$", text: "" },
          ]} />
          <FauxTerminal title="miadi-spec:0.1" lines={[
            { prompt: "$", text: "claude --resume miadi-spec-sprint" },
            { kind: "out", text: "✓ session resumed" },
            { kind: "out", text: "  47 context refs · last 14:30" },
            { kind: "out", text: "  awaiting input…" },
            { prompt: "$", text: "" },
          ]} />
        </DesktopStage>
      </DemoBox>
      <p style={{ fontSize: 13, color: "#959595", margin: "-8px 0 24px", maxWidth: 720 }}>
        Hover the widget at the bottom-right of the desktop to peek. The peek shows terminal count, last cwd, the active named session, and any pending approvals.
      </p>

      <Eyebrow text="The contract" />
      <h2 style={{ fontFamily: "monospace", fontSize: 22, margin: "0 0 12px" }}>What it always tells you</h2>
      <pre style={{
        fontFamily: "monospace", fontSize: 12.5, lineHeight: 1.65,
        background: "#0f0f0f", border: "1px solid #404040", borderRadius: 8,
        padding: "14px 18px", color: "#d8d8d8", overflowX: "auto",
      }}>
        <span style={{ color: "#707070" }}># the resting state, never bigger than this</span>{"\n"}
        [<span style={{ color: "#5a9ec6" }}>●</span> <span style={{ color: "#d4a843" }}>miadi</span> · <span style={{ color: "#4a9e5c" }}>14</span>]   <span style={{ color: "#707070" }}>← universe · terminal count</span>{"\n"}
        [<span style={{ color: "#5a9ec6" }}>●</span> <span style={{ color: "#d4a843" }}>miadi</span> · <span style={{ color: "#4a9e5c" }}>14</span> <span style={{ color: "#d4a843" }}>⚡2</span>]   <span style={{ color: "#707070" }}>← + pending approvals (pulses)</span>{"\n"}
        [<span style={{ color: "#404040" }}>○</span> <span style={{ color: "#707070" }}>unknown</span>]   <span style={{ color: "#707070" }}>← below confidence threshold</span>
      </pre>
    </>
  )
}

// ── Multiverse ────────────────────────────────────────────────────────────

function MultiverseSection({ selectedU, setSelectedU }: { selectedU: string; setSelectedU: (id: string) => void }) {
  return (
    <>
      <Crumb path="surfaces / multiverse view" />
      <Eyebrow text="expanded · pin from widget" />
      <H1>The multiverse view</H1>
      <Lede>
        Medicine Wheel as overview, cards as detail. Click a quadrant to drill in.
        The west quadrant — Epangishmok — is the <em style={{ color: "#f9f9f9" }}>unborn</em> fourth universe; its inheritance lines appear when selected.
      </Lede>
      <DemoBox label="multiverse · overview + drill-down" flush>
        <div style={{ display: "grid", gridTemplateColumns: "440px 1fr", gap: 24, alignItems: "start", padding: 24 }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
            <MultiverseWheel selected={selectedU} onSelect={setSelectedU} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, width: "100%" }}>
              {UNIVERSES.map(u => (
                <button key={u.id}
                  onClick={() => setSelectedU(u.id)}
                  style={{
                    padding: "10px 12px", borderRadius: 8, cursor: "pointer",
                    background: selectedU === u.id ? "rgba(255,255,255,0.04)" : "#242424",
                    border: `1px ${u.unborn ? "dashed" : "solid"} ${selectedU === u.id ? u.color : "#404040"}`,
                    borderTop: `3px ${u.unborn ? "dashed" : "solid"} ${u.color}`,
                    textAlign: "left", fontFamily: "inherit", color: "#f9f9f9",
                    opacity: u.unborn ? 0.65 : 1,
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 13, color: u.color }}>{u.id}</div>
                  <div style={{ fontSize: 11, color: "#959595", marginTop: 2 }}>{u.role}</div>
                </button>
              ))}
            </div>
          </div>
          <UniversePanel universeId={selectedU} />
        </div>
      </DemoBox>
    </>
  )
}

// ── Sessions ──────────────────────────────────────────────────────────────

function SessionsSection({ onResume }: { onResume: (s: Session) => void }) {
  return (
    <>
      <Crumb path="surfaces / named sessions" />
      <Eyebrow text="R7 · cross-channel continuity" />
      <H1>Named sessions</H1>
      <Lede>
        The session is the unit of <em style={{ color: "#f9f9f9" }}>persistent intent</em>. Once named, it can be picked up from any channel — desktop overlay, Telegram, anywhere Hermes lives. Same <code style={{ fontFamily: "monospace", fontSize: 14, background: "#373737", padding: "1px 6px", borderRadius: 4 }}>session_id</code>. Same continuation payload.
      </Lede>
      <DemoBox label="sessions · sqlite at ~/.hermes/sessions.db" flush>
        <SessionsPanel onResume={onResume} />
      </DemoBox>
    </>
  )
}

// ── Approval ──────────────────────────────────────────────────────────────

function ApprovalSection() {
  return (
    <>
      <Crumb path="surfaces / approval queue" />
      <Eyebrow text="R5 · gated active control" />
      <H1>Approval queue</H1>
      <Lede>
        Active-controller mode is opt-in. Every action arrives as a proposal in plain language.
        The underlying command is one click away. You approve, edit, or reject — you never drop into a shell script.
      </Lede>
      <DemoBox label="queue · expires after 10 min" flush>
        <ApprovalQueue />
      </DemoBox>
    </>
  )
}

// ── Telegram ──────────────────────────────────────────────────────────────

function TelegramSection() {
  return (
    <>
      <Crumb path="surfaces / telegram continuity" />
      <Eyebrow text="R6 + R7 · walk-away → walk-home" />
      <H1>Telegram continuity</H1>
      <Lede>
        Not a separate product — the <em style={{ color: "#f9f9f9" }}>same session store</em> reached through a different channel.
        Name a session at the desk, continue on the phone, return home to a desktop already prepared.
      </Lede>
      <DemoBox label="phone · @hermes_nav_bot · session miadi-spec-sprint" flush>
        <TelegramFlow />
      </DemoBox>
    </>
  )
}

// ── Swarm ─────────────────────────────────────────────────────────────────

function SwarmSection() {
  return (
    <>
      <Crumb path="scale / 120-terminal swarm" />
      <Eyebrow text="the actual problem" />
      <H1>Visualizing 120 terminals</H1>
      <Lede>
        Each cell is one tmux pane. Color is universe; brightness is recent activity.
        Hover any cell for cwd, last command, and confidence.
      </Lede>
      <DemoBox label="swarm · 35 panes rendered · scales to ~120">
        <TerminalSwarm />
      </DemoBox>
      <p style={{ fontSize: 13, color: "#959595", margin: "-8px 0 24px", maxWidth: 720 }}>
        The real environment carries ~120 panes. The density doesn't change — the layout is built to scale by row.
      </p>
    </>
  )
}

// ── Reflections ───────────────────────────────────────────────────────────

function ReflectSection() {
  return (
    <>
      <Crumb path="dialogue / reflections" />
      <Eyebrow text="a file that wants to argue with you" />
      <H1>Reflections</H1>
      <ReflectionsView />
    </>
  )
}
