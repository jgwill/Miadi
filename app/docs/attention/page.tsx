import type React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { MermaidRenderer } from "@/components/mermaid-renderer";
import {
  Code,
  DiagramCard,
  IssuePill,
  Pill,
  Section,
  SpecRef,
} from "../mighty-eagle/_components/ui";
import { DIAGRAM_ATTENTION_LOOP } from "./_diagrams";
import {
  ATTENTION_ISSUE_REFS,
  BADGES,
  EXIT_CODES,
  FIELDS,
  OWNERS,
  STATUS,
  TRANSCRIBED_ON,
  VERBS,
} from "./_data";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = {
  title: pageTitle("Attention"),
  description:
    "The chronicle ATTENTION loop: agents store what needs a human inside the episode, the board renders it first, and a badge shows exactly when the file and the wheel disagree.",
};

function AttentionShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="max-w-4xl mx-auto px-4 py-6 md:px-6 md:py-12 lg:px-8">
        <nav className="font-mono text-xs text-neutral-500 mb-4">
          <Link
            href="/docs"
            className="hover:text-neutral-300 transition-colors"
          >
            docs
          </Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-200">attention</span>
        </nav>
        {children}
      </div>
    </main>
  );
}

const BADGE_TONE: Record<"ok" | "warn", { border: string; text: string }> = {
  ok: { border: "border-emerald-500/40", text: "text-emerald-400" },
  warn: { border: "border-amber-500/40", text: "text-amber-400" },
};

export default function AttentionPage() {
  return (
    <AttentionShell>
      <header className="mb-8">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">
          Chronicle · the attention loop
        </div>
        <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance mb-4">
          What Needs a Human
        </h1>
        <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
          Agents reach questions only a human can answer — a name to rule, a
          consent to give, a direction to pick. The requirement is one sentence:
          those questions are stored{" "}
          <em className="text-neutral-200">inside the chronicle</em>, and a
          surface renders them. No terminal, no raw markdown file. An episode
          folder carries an <Code size="sm">attention.json</Code>; the board on{" "}
          <Code size="sm">/chronicle</Code> is the first thing the human meets,
          and the room now lets that human review context and answer in place.
        </p>
        <SpecRef path="packages/episodic-memory-schema/src/attention.ts · app/chronicle/lib/attention.ts" />
      </header>

      <div className="mb-10 space-y-2 md:space-y-0 md:flex md:flex-wrap md:gap-2">
        {STATUS.map((s) => (
          <Pill key={s.label} label={s.label} value={s.value} />
        ))}
      </div>

      <Section
        id="loop"
        eyebrow="The shape of it"
        title="One file, three doors, one answer transaction"
      >
        <DiagramCard className="mb-5">
          <MermaidRenderer
            chart={DIAGRAM_ATTENTION_LOOP}
            title="The attention loop"
          />
        </DiagramCard>
        <div className="bg-neutral-900/50 border-l-4 border-emerald-500 rounded-lg p-4 md:p-5">
          <div className="font-mono text-sm font-bold text-emerald-400 mb-2">
            The file is authoritative
          </div>
          <div className="text-sm text-neutral-300 leading-relaxed">
            A wheel outage never rolls back the human&apos;s question: the write
            lands, the receipt records <Code size="sm">pending</Code> loudly,
            and <Code size="sm">attention sync</Code> is the redemption path. A
            malformed existing store{" "}
            <strong className="text-neutral-100">refuses</strong> the write —
            never write over a store you could not read.
          </div>
        </div>
      </Section>

      <Section
        id="contract"
        eyebrow="The store"
        title="attention.json, field by field"
      >
        <div className="overflow-x-auto rounded-lg border border-neutral-800 bg-neutral-900/60 p-4 mb-5">
          <pre className="font-mono text-xs md:text-sm text-neutral-300 leading-relaxed">{`{
  "attention": 1,
  "items": [
    {
      "id": "d1-consent-render",
      "question": "Answer ep300's consent question — may the film render?",
      "unlocks": "the eury render (issue draft ready in the vessel), and the
                  first true visual-music object",
      "asked": "2026-08-15",
      "state": "open",
      "answer": null,
      "answered_at": null,
      "depth": [
        "2026-07-27-episode-300-from-shadow-to-song/film/consent.md",
        "ep332 vessel: DRAFT-mightyeagle-render-issue.md"
      ]
    }
  ]
}`}</pre>
        </div>
        <p className="text-sm text-neutral-500 leading-relaxed mb-5">
          The first store, transcribed from episode 332 — six open items on the
          day the loop shipped, one line wrapped here to fit the page.
        </p>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-800">
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Field
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Required
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                  Is
                </th>
              </tr>
            </thead>
            <tbody>
              {FIELDS.map((f) => (
                <tr
                  key={f.name}
                  className="border-b border-neutral-900 align-top"
                >
                  <td className="font-mono text-xs text-emerald-400 py-3 pr-4 whitespace-nowrap">
                    {f.name}
                  </td>
                  <td className="font-mono text-xs py-3 pr-4 whitespace-nowrap">
                    {f.required ? (
                      <span className="text-amber-300">required</span>
                    ) : (
                      <span className="text-neutral-600">optional</span>
                    )}
                  </td>
                  <td className="text-neutral-300 py-3 leading-relaxed">
                    {f.is}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-neutral-500 leading-relaxed">
          Reading is tolerant but never silent: an item missing{" "}
          <Code size="sm">id</Code> or <Code size="sm">question</Code> is
          dropped, and a store that cannot be parsed at all returns its parse
          error alongside an empty list — so an empty answer stays
          distinguishable from a failed look.
        </p>
        <SpecRef path="packages/episodic-memory-schema/src/attention.ts:22" />
      </Section>

      <Section
        id="surfaces"
        eyebrow="Where it shows"
        title="The board, and the room"
      >
        <div className="grid gap-3 md:grid-cols-2 mb-5">
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
            <div className="font-mono text-sm font-bold text-neutral-200 mb-2">
              /chronicle — the board
            </div>
            <p className="text-sm text-neutral-400 leading-relaxed">
              Every <strong className="text-neutral-100">open</strong> item
              across the chronicle, newest-asked first, above the explorer. Each
              row carries its question, what it unlocks, its episode, and links
              into that room. A quiet board renders nothing at all — an empty
              statement is still a true one.
            </p>
          </div>
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
            <div className="font-mono text-sm font-bold text-neutral-200 mb-2">
              /chronicle/&lt;episode&gt; — the room
            </div>
            <p className="text-sm text-neutral-400 leading-relaxed">
              Open items render first and stay actionable. Answered decisions
              live under <strong className="text-neutral-100">History</strong>;
              when 0 remain open, the entire surface becomes one quiet
              completion row with the full decision record available on demand.
            </p>
          </div>
        </div>
        <p className="text-sm text-neutral-500 leading-relaxed">
          Existence is checked per folder before anything is read, so a
          175-episode chronicle costs 175 stats rather than 175 reads.
        </p>
        <SpecRef path="packages/attention-ui/src/attention-panel.tsx · app/chronicle/components/EpisodeAttention.tsx" />
      </Section>

      <Section
        id="conversation"
        eyebrow="Human and agent doors"
        title="The question can now be pulled, discussed, and answered"
      >
        <div className="grid gap-3 md:grid-cols-3 mb-5">
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
            <div className="font-mono text-sm font-bold text-neutral-200 mb-2">
              Reusable React
            </div>
            <p className="text-sm text-neutral-400 leading-relaxed">
              <Code size="sm">@miadi/attention-ui</Code> accepts items and an
              explicit <Code size="sm">answer</Code> or{" "}
              <Code size="sm">read-only</Code> interaction. It owns no route or
              credential, so another page can reuse the same
              open/history/context surface safely.
            </p>
          </div>
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
            <div className="font-mono text-sm font-bold text-neutral-200 mb-2">
              Public Read · Gated Answer
            </div>
            <p className="text-sm text-neutral-400 leading-relaxed">
              <Code size="sm">GET /api/chronicle/attention</Code> is public
              testimony. It reports answer capability so the room renders
              honestly. <Code size="sm">POST</Code> still requires loopback, an
              allowlisted TailScale human, or the writer token; a public reader
              sees no answer form.
            </p>
          </div>
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
            <div className="font-mono text-sm font-bold text-neutral-200 mb-2">
              Agent MCP
            </div>
            <p className="text-sm text-neutral-400 leading-relaxed">
              <Code size="sm">chronicle_attention_list</Code>,{" "}
              <Code size="sm">_get</Code>, and <Code size="sm">_answer</Code>{" "}
              let an agent carry the same item through a discussion.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto rounded-lg border border-neutral-800 bg-neutral-900/60 p-4 mb-5">
          <pre className="font-mono text-xs md:text-sm text-neutral-300 leading-relaxed">{`pnpm add @miadi/attention-ui

import { AttentionPanel } from "@miadi/attention-ui"
import "@miadi/attention-ui/styles.css"

// A public host may render the same record without a write door:
<AttentionPanel items={items} interaction="read-only" />`}</pre>
        </div>
        <p className="text-sm text-neutral-500 leading-relaxed">
          API, MCP, and <Code size="sm">passages attention answer</Code>{" "}
          converge on <Code size="sm">answerChronicleAttention</Code>. A caller
          supplies episode + item identity, never a filesystem path; malformed,
          already-answered, empty, concurrent, and episode-escaping writes
          refuse.
        </p>
        <SpecRef path="packages/attention-ui/src/attention-panel.tsx · attention-panel.css · packages/inquiry-weave/src/attention.ts · packages/inquiry-weave/src/mcp-server.ts · app/api/chronicle/attention/route.ts" />
      </Section>

      <Section
        id="badge"
        eyebrow="Honesty on the surface"
        title="The badge that shows a disagreement"
      >
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          Two surfaces read two different sources: this app reads the file,
          forgewright reads the wheel. They can disagree, and the disagreement
          is exactly what a reader needs to know — so each item is annotated
          from the <Code size="sm">.mw-attention.json</Code> receipt and wears
          the weaker word on the surface the human is already looking at.
        </p>
        <div className="space-y-3 mb-4">
          {BADGES.map((b) => {
            const tone = BADGE_TONE[b.tone];
            return (
              <div
                key={b.badge}
                className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4"
              >
                <span
                  className={`inline-block font-mono text-[10px] uppercase tracking-widest ${tone.text} border ${tone.border} rounded-full px-2 py-0.5 mb-2`}
                >
                  wheel: {b.badge}
                </span>
                <p className="text-sm text-neutral-400 leading-relaxed">
                  {b.means}
                </p>
              </div>
            );
          })}
        </div>
        <SpecRef path="packages/inquiry-weave/src/attention.ts" />
      </Section>

      <Section
        id="verbs"
        eyebrow="From an agent's hands"
        title="passages attention"
      >
        <div className="overflow-x-auto rounded-lg border border-neutral-800 bg-neutral-900/60 p-4 mb-5">
          <pre className="font-mono text-xs md:text-sm text-neutral-300 leading-relaxed">{`npm i -g passages

passages attention add --episode 332 \\
  --question "Which name does the composer workspace take?" \\
  --unlocks "the folder can be created and the env var pinned"`}</pre>
        </div>
        <div className="overflow-x-auto mb-5">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-800">
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Verb
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                  Does
                </th>
              </tr>
            </thead>
            <tbody>
              {VERBS.map((v) => (
                <tr
                  key={v.verb}
                  className="border-b border-neutral-900 align-top"
                >
                  <td className="py-3 pr-4">
                    <div className="font-mono text-xs text-emerald-400 whitespace-nowrap">
                      {v.verb}
                    </div>
                    <div className="font-mono text-[11px] text-neutral-600 mt-1 md:whitespace-nowrap">
                      {v.args}
                    </div>
                  </td>
                  <td className="text-neutral-300 py-3 leading-relaxed">
                    {v.does}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap gap-2 mb-3">
          {EXIT_CODES.map((e) => (
            <span
              key={e.code}
              className="inline-flex items-center gap-2 rounded-full border border-neutral-700 px-2.5 py-1 font-mono text-xs text-neutral-300"
            >
              <span className="text-amber-300">exit {e.code}</span>
              <span className="text-neutral-500">{e.means}</span>
            </span>
          ))}
        </div>
        <p className="text-sm text-neutral-500 leading-relaxed">
          The wheel is read from <Code size="sm">MW_API_URL_OVERRIDE</Code> →{" "}
          <Code size="sm">MW_API_URL</Code> →{" "}
          <Code size="sm">MIADI_CHRONICLE_MW_URL</Code>, in that order; the
          vessel root from <Code size="sm">MIADI_CHRONICLE_ROOT</Code>. Without
          a wheel URL the file still writes and the receipt says pending — exit
          3, loudly.
        </p>
        <SpecRef path="packages/passages/js/lib/attention.js:27" />
      </Section>

      <Section
        id="owners"
        eyebrow="Who owns which relation"
        title="One contract, five owners"
      >
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          Every surface types against the same module, so the shape cannot fork
          into drifting copies. The dependency edge stays one-directional: the
          app and passages call inquiry-weave, inquiry-weave imports the schema,
          the reusable UI accepts structural data + callbacks, and the schema
          imports nobody.
        </p>
        <div className="space-y-3">
          {OWNERS.map((o) => (
            <div
              key={o.owner}
              className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4 md:p-5"
            >
              <div className="font-mono text-sm font-bold text-emerald-400 mb-2">
                {o.owner}
              </div>
              <div className="text-sm text-neutral-300 leading-relaxed">
                {o.owns}
              </div>
              <div className="font-mono text-[11px] text-neutral-600 border-t border-neutral-800 mt-3 pt-2 break-all">
                {o.file}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section id="next" eyebrow="Where to look next" title="Two doors">
        <div className="space-y-3">
          <Link href="/chronicle" className="block group">
            <div className="bg-neutral-900 border border-neutral-700 hover:border-amber-500/50 rounded-xl p-4 md:p-5 transition-all active:scale-[0.98]">
              <div className="flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="font-mono font-semibold text-base group-hover:text-amber-400 transition-colors">
                    /chronicle
                  </div>
                  <div className="text-sm text-neutral-500 mt-1 leading-relaxed">
                    The board itself, above the episodes it belongs to.
                  </div>
                </div>
                <span className="text-neutral-500 group-hover:text-amber-400 transition-colors text-xl">
                  →
                </span>
              </div>
            </div>
          </Link>
          <Link href="/docs/chronicle-address" className="block group">
            <div className="bg-neutral-900 border border-neutral-700 hover:border-emerald-500/50 rounded-xl p-4 md:p-5 transition-all active:scale-[0.98]">
              <div className="flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="font-mono font-semibold text-base group-hover:text-emerald-400 transition-colors">
                    /docs/chronicle-address
                  </div>
                  <div className="text-sm text-neutral-500 mt-1 leading-relaxed">
                    How an episode — and one item inside it — is named,
                    resolved, and clicked.
                  </div>
                </div>
                <span className="text-neutral-500 group-hover:text-emerald-400 transition-colors text-xl">
                  →
                </span>
              </div>
            </div>
          </Link>
        </div>
      </Section>

      <footer className="mt-12 pt-6 border-t border-neutral-800">
        <div className="font-mono text-xs text-neutral-600 mb-3">
          Related issues
        </div>
        <div className="flex flex-wrap gap-2 mb-4">
          {ATTENTION_ISSUE_REFS.map(([issueRef, label]) => (
            <IssuePill key={issueRef} issue={issueRef} label={label} />
          ))}
        </div>
        <div className="font-mono text-xs text-neutral-600">
          @miadi/episodic-memory-schema 0.8.0 · passages 0.3.0 ·
          @miadi/inquiry-weave 0.8.3 · @miadi/attention-ui 0.1.2 · transcribed{" "}
          {TRANSCRIBED_ON}
        </div>
      </footer>
    </AttentionShell>
  );
}
