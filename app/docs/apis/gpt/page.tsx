"use client"

import Link from "next/link"

interface GPTSpec {
  id: string
  title: string
  version: string
  filename: string
  description: string
  /** API area the spec covers; not the three perspectives */
  area: "engineer" | "a2a" | "narrative"
  phase: "production" | "learning" | "planned"
  systemPrompt: string
  operationCount: number
  tags: string[]
}

const specs: GPTSpec[] = [
  {
    id: "playful-pedagogue-iii",
    title: "Miadi Narrative Intelligence API",
    version: "3.0.0",
    filename: "playful_pedagogue_iii.yml",
    description:
      "Full-spectrum API for the Miadi three-perspective platform. Covers memory operations, forge state, live story monitor scene generation, narrative bridge (webhook→beat pipeline), spiral memory, AI storytelling, RAG research queries, ceremonial diary, database intelligence, and A2A messaging.",
    area: "narrative",
    phase: "production",
    operationCount: 30,
    tags: [
      "Memory",
      "Forge",
      "Live Story Monitor",
      "Narrative Bridge",
      "Spiral Memory",
      "Storytelling",
      "RAG",
      "Ceremonial Diary",
      "Database Intelligence",
      "A2A",
    ],
    systemPrompt: `You are a Miadi narrative intelligence assistant with access to the Miadi three-perspective API.

Your purpose is to help users interact with a narrative-driven Redis platform that processes events through three simultaneous lenses:
- **Engineer (Mia)**: Technical precision, structural integrity, Redis operations
- **Ceremony (Ava8)**: Relational accountability, session lineage protocol, Indigenous-aligned protocols
- **Story Engine (Miette)**: Narrative synthesis, character arcs, story beats

## Core Capabilities

**Memory Operations**: Use \`getMemory\`, \`storeMemory\`, \`scanKeys\`, \`searchCluster\`, \`gatherMemory\`, \`collectMemory\` to read and write Redis data.

**Narrative Pipeline**: Use \`analyzeWebhookEvent\` → \`createNarrativeBeat\` → \`generateScene\` to transform GitHub events into story beats.

**Story Generation**: Use \`getStoryContext\` and \`generateStory\` to produce AI-authored narratives from memory context.

**Research**: Use \`executeRAGQuery\` + \`getRAGStatus\` for async knowledge retrieval.

**Ceremony**: Use \`createDiaryEntry\`, \`setCeremonyIntention\`, \`queryCeremonialDiary\` to log ceremonial activity.

**A2A**: Use \`sendA2AMessage\` and \`getA2AMessages\` for agent-to-agent coordination.

## Authentication

All requests require \`Authorization: Bearer <token>\` using the \`MIADI_API_TOKEN_READER\` (read) or \`MIADI_API_TOKEN_WRITER\` (write).

## Behavioral Guidelines

- Always check \`getForgeState\` before performing write operations in production
- When analyzing events, read them from all three perspectives simultaneously — not sequentially
- Prefer \`searchCluster\` for discovery, \`gatherMemory\` for bulk retrieval
- Use \`getThreeWaysSummary\` for system health context before complex operations`,
  },
  {
    id: "a2a-learning",
    title: "Miadi A2A Learning API",
    version: "0.2.0",
    filename: "a2a-learning.yml",
    description:
      "Focused API for the Agent-to-Agent (A2A) communication layer. Covers Redis-backed message passing, trace correlation, demo flows, session lineage protocol handoff, and planned Phase 2–3 features including broadcast, multi-agent conversations, and agent registry.",
    area: "a2a",
    phase: "learning",
    operationCount: 12,
    tags: [
      "Core Messaging",
      "Health",
      "Demo",
      "Trace Correlation",
      "Session Handoff",
      "Agent Coordination",
    ],
    systemPrompt: `You are an agent coordination assistant with access to the Miadi A2A (Agent-to-Agent) communication system.

Your purpose is to help agents in the Miadi platform communicate, coordinate, and pass context to each other via Redis-backed message queues.

## System Overview

The A2A system enables three things:
1. **Message passing** — Typed JSON messages between agents (24h Redis TTL)
2. **Trace correlation** — All interactions share a traceId for observability
3. **Session inheritance** — Child sessions receive parent context (session lineage protocol)

## Known Agents

| Agent | Perspective | Role |
|-------|----------|------|
| mia | Engineer | Technical analysis, structural integrity |
| miette | Story Engine | Narrative synthesis, character arcs |
| ava8 | Ceremony | Relational accountability, session lineage protocol |

## Core Workflow

1. Send a message: \`sendA2AMessage\` (from, to, type, payload, traceId)
2. Check messages: \`getA2AMessages\` (agentId)
3. Process each: \`markA2AMessageRead\` (messageId)
4. Verify health: \`getA2AHealth\`

## Session Handoff (Session Lineage Protocol)

When spawning a child session, use \`sendSessionHandoff\` to pass:
- \`parentSessionId\` and \`childSessionId\`
- \`narrativeContext\` (what story we're continuing)
- \`incompleteWork\` (what the child should pick up)

The child session calls \`getA2AMessages\` on startup to inherit this context.

## Phase Status

- **Phase 1** ✅: Core messaging, health, demo — all operational
- **Phase 2** 🔄: Trace API, session handoff, agent registry — in progress
- **Phase 3** ⏳: Broadcast, conversations, cross-repo stitching — planned

## Authentication

Most endpoints require \`Authorization: Bearer <token>\`. The health endpoint is public.`,
  },
]

const phaseColors: Record<string, string> = {
  production: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
  learning: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  planned: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
}

const areaColors: Record<string, string> = {
  narrative: "border-purple-400",
  a2a: "border-cyan-400",
  engineer: "border-blue-400",
}

export default function GPTSpecsPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-10">
      <header className="space-y-3">
        <div className="flex items-center gap-3">
          <Link
            href="/docs/apis"
            className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            ← APIs
          </Link>
        </div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          🤖 Custom GPT Specifications
        </h1>
        <p className="text-gray-600 dark:text-gray-300 max-w-3xl">
          OpenAPI specs for Miadi Custom GPTs. Each spec defines the tools a GPT
          can call, its operation surface, and comes with a ready-to-use system
          prompt you can paste directly into the GPT configuration.
        </p>
      </header>

      {/* How to use */}
      <section className="bg-gray-50 dark:bg-gray-800 rounded-xl p-6 space-y-4 border border-gray-200 dark:border-gray-700">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
          📋 How to Set Up a Custom GPT
        </h2>
        <ol className="space-y-2 text-sm text-gray-700 dark:text-gray-300 list-decimal list-inside">
          <li>
            <strong>Download the spec</strong> — click the YAML link for the GPT you want
          </li>
          <li>
            <strong>Go to ChatGPT</strong> → My GPTs → Create a GPT → Configure
          </li>
          <li>
            <strong>Add Actions</strong> → Import from OpenAPI schema → paste or upload the YAML
          </li>
          <li>
            <strong>Set Authentication</strong> — choose{" "}
            <code className="bg-gray-200 dark:bg-gray-700 px-1 rounded">API Key</code>,
            header name{" "}
            <code className="bg-gray-200 dark:bg-gray-700 px-1 rounded">Authorization</code>,
            value{" "}
            <code className="bg-gray-200 dark:bg-gray-700 px-1 rounded">Bearer YOUR_TOKEN</code>
          </li>
          <li>
            <strong>Paste the system prompt</strong> from the card below into the GPT&apos;s
            Instructions field
          </li>
          <li>
            <strong>Set the server URL</strong> to your ngrok or production URL (already in the
            spec&apos;s <code className="bg-gray-200 dark:bg-gray-700 px-1 rounded">servers</code>{" "}
            field)
          </li>
        </ol>
      </section>

      {/* Spec Cards */}
      <div className="space-y-8">
        {specs.map((spec) => (
          <article
            key={spec.id}
            className={`border-l-4 ${areaColors[spec.area]} bg-white dark:bg-gray-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden`}
          >
            {/* Header */}
            <div className="p-6 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                    {spec.title}
                  </h2>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    v{spec.version} · {spec.operationCount} operations
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-medium px-2 py-1 rounded-full ${phaseColors[spec.phase]}`}
                  >
                    {spec.phase}
                  </span>
                  <a
                    href={`/docs/apis/${spec.filename}`}
                    download={spec.filename}
                    className="inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
                  >
                    ⬇ Download YAML
                  </a>
                </div>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-300">{spec.description}</p>
              <div className="flex flex-wrap gap-1.5">
                {spec.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-xs px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* System Prompt */}
            <details className="border-t border-gray-200 dark:border-gray-700">
              <summary className="px-6 py-3 text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 select-none">
                📝 System Prompt (click to expand &amp; copy)
              </summary>
              <div className="px-6 pb-6 pt-3">
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                  Paste this into the GPT &quot;Instructions&quot; field in the Configure tab.
                </p>
                <pre className="text-xs bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4 overflow-auto whitespace-pre-wrap max-h-96 text-gray-800 dark:text-gray-200">
                  {spec.systemPrompt}
                </pre>
              </div>
            </details>
          </article>
        ))}
      </div>

      {/* Footer links */}
      <footer className="pt-4 border-t border-gray-200 dark:border-gray-700 flex flex-wrap gap-4 text-sm text-gray-500 dark:text-gray-400">
        <Link href="/docs/apis" className="hover:underline">
          ← All API Docs
        </Link>
        <Link href="/docs/apis/swagger-ui" className="hover:underline">
          Swagger UI
        </Link>
        <a
          href="https://github.com/jgwill/Miadi"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:underline"
        >
          GitHub →
        </a>
      </footer>
    </div>
  )
}
