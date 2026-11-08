import type React from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { MermaidRenderer } from "@/components/mermaid-renderer"
import { Code, DiagramCard, IssuePill, Pill, Section, SpecRef } from "../mighty-eagle/_components/ui"
import { DIAGRAM_ONE_RESOLVER, DIAGRAM_TWO_CLICK_PATHS } from "./_diagrams"
import {
  ARTIFACT_SEGMENTS,
  CHRONICLE_ADDRESS_ISSUE_REFS,
  CONSUMERS,
  DOORS,
  FLAGS,
  FORMS,
  FRAGMENTS,
  STATUS,
  TERMINAL_FILES,
  TRANSCRIBED_ON,
} from "./_data"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = {
  title: pageTitle("Addressing"),
  description:
    "miadi-chronicle: — one reference, resolved into every door it opens: the episode room, the medicine wheel, the bytes on this disk. The terminal, the HTTP route and article prose all ask the same resolver.",
}

function AddressShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="max-w-4xl mx-auto px-4 py-6 md:px-6 md:py-12 lg:px-8">
        <nav className="font-mono text-xs text-neutral-500 mb-4">
          <Link href="/docs" className="hover:text-neutral-300 transition-colors">
            docs
          </Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-200">chronicle-address</span>
        </nav>
        {children}
      </div>
    </main>
  )
}

export default function ChronicleAddressPage() {
  return (
    <AddressShell>
      <header className="mb-8">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">
          Reference · miadi-chronicle:
        </div>
        <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance mb-4">
          The Chronicle, Addressed
        </h1>
        <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
          An episode is a folder on a disk, a room on three fronts, and a node on the medicine wheel.{" "}
          <Code size="sm">miadi-chronicle:311</Code> is the <em className="text-neutral-200">name</em> of that
          one thing — host-free, so the same reference reads correctly from this host, from the tailnet, or
          from the public front. One resolver turns it into every door it opens, and the terminal, the HTTP
          route and article prose all ask that same resolver rather than each keeping a parser of its own.
        </p>
        <SpecRef path="packages/inquiry-weave/src/chronicle-dsl.ts · chronicle-terminal.ts · rispecs/miadi-chronicle-dsl/SPEC.md" />
      </header>

      <div className="mb-10 space-y-2 md:space-y-0 md:flex md:flex-wrap md:gap-2">
        {STATUS.map((s) => (
          <Pill key={s.label} label={s.label} value={s.value} />
        ))}
      </div>

      <Section id="one-reference" eyebrow="What resolve answers" title="One reference, every door">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          <Code size="sm">inquiry-weave resolve</Code> prints the doors as a row of brackets, each its own
          OSC 8 hyperlink, with the canonical reference visible beside them — the OSC 8 specification says a
          hyperlink &ldquo;should not be the only means of figuring out the target&rdquo;, and there is no way
          to detect whether a terminal supports one.
        </p>
        <div className="overflow-x-auto rounded-lg border border-neutral-800 bg-neutral-900/60 p-4 mb-5">
          <pre className="font-mono text-xs md:text-sm text-neutral-300 leading-relaxed">{`$ inquiry-weave resolve "miadi-chronicle:311/services-inventory"

écoute factorisation logiciels — the relational software factory
  [room·local] [room·tailnet] [room·public] [wheel·captures]
  [wheel·graph] [wheel·node] [wheel·relations] [file·inventory]
  <miadi-chronicle:311/services-inventory>
  episode 311 · 2026-08-05-episode-311-coute-… · matched by number
  path: /srv/miadi/episodes/…/services-inventory.json
  modality: relational`}</pre>
        </div>

        <div className="grid gap-3 md:grid-cols-2 mb-5">
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-4">
            <div className="font-mono text-sm font-bold text-emerald-400 mb-2">open</div>
            <p className="text-sm text-neutral-400 leading-relaxed">
              Where a human click should land — the episode room. An earlier draft returned only the file, and
              clicking it opened a text editor on raw JSON.
            </p>
          </div>
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-4">
            <div className="font-mono text-sm font-bold text-emerald-400 mb-2">path</div>
            <p className="text-sm text-neutral-400 leading-relaxed">
              The bytes on this host. Local-first is about data ownership and availability, not about
              presentation — so the two answers are never collapsed into one field.
            </p>
          </div>
        </div>

        <p className="text-base text-neutral-300 leading-relaxed mb-4">
          <Code size="sm">modality</Code> is the third answer, and it is printed on every human-readable run:
          a discretised harvest report in Fox &amp; Brewer&apos;s sense — <Code size="sm">relational</Code> when
          the reference reached what it named, <Code size="sm">standalone</Code> when an artifact was asked for
          and not found although the episode resolved. HTTP shipped this field once as RFC 7234&apos;s{" "}
          <Code size="sm">Warning</Code> header and RFC 9111 obsoleted it for never being surfaced to users; a
          modality nobody renders is dead metadata within two releases.
        </p>

        <div className="space-y-2 mb-5">
          {DOORS.map((d) => (
            <div
              key={d.label}
              className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-3 md:flex md:gap-4"
            >
              <div className="font-mono text-xs text-emerald-400 shrink-0 md:w-56 mb-1 md:mb-0">
                {d.label}
              </div>
              <div className="text-sm text-neutral-400 leading-relaxed">{d.is}</div>
            </div>
          ))}
        </div>

        <div className="overflow-x-auto mb-3">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-800">
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Flag
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                  Does
                </th>
              </tr>
            </thead>
            <tbody>
              {FLAGS.map((f) => (
                <tr key={f.flag} className="border-b border-neutral-900">
                  <td className="font-mono text-xs text-amber-300 py-3 pr-4 align-top whitespace-nowrap">
                    {f.flag}
                  </td>
                  <td className="text-neutral-300 py-3 leading-relaxed">{f.does}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SpecRef path="packages/inquiry-weave/README.md · src/chronicle-terminal.ts" />
      </Section>

      <Section id="one-resolver" eyebrow="Why it lives in a package" title="One resolver, three consumers">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          The parser and resolver moved into <Code size="sm">@miadi/inquiry-weave</Code> — the package that
          already ships built ESM, a bin, the catalog builder and the root precedence rule — so §7.1 of the
          spec stops living inside whichever of the three consumers happened to need it first.
        </p>
        <DiagramCard className="mb-5">
          <MermaidRenderer chart={DIAGRAM_ONE_RESOLVER} title="One resolver, three consumers" />
        </DiagramCard>
        <div className="space-y-3">
          {CONSUMERS.map((c) => (
            <div key={c.who} className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
              <div className="font-mono text-sm font-bold text-neutral-200 mb-1">{c.who}</div>
              <div className="font-mono text-xs text-amber-300 break-all mb-2">{c.reaches}</div>
              <div className="font-mono text-[11px] text-neutral-600 break-all">{c.through}</div>
            </div>
          ))}
        </div>
      </Section>

      <Section id="forms" eyebrow="The shape of a reference" title="Rootless, and why">
        <div className="space-y-3 mb-4">
          {FORMS.map((f) => (
            <div key={f.form} className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
              <div className="flex flex-wrap items-baseline gap-3 mb-2">
                <span className="font-mono text-sm text-amber-300 break-all">{f.form}</span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-emerald-400/80 border border-emerald-500/30 rounded-full px-2 py-0.5">
                  {f.verdict}
                </span>
              </div>
              <p className="text-sm text-neutral-400 leading-relaxed">{f.note}</p>
            </div>
          ))}
        </div>
        <p className="text-sm text-neutral-500 leading-relaxed">
          Producers emit rootless; parsers accept both, forever. The reserved{" "}
          <Code size="sm">//root@…/</Code> growth slot the spec kept was unreachable while episode data
          occupied the authority position.
        </p>
        <SpecRef path="packages/inquiry-weave/src/chronicle-dsl.ts:44" />
      </Section>

      <Section id="artifacts" eyebrow="Naming a part of an episode" title="Artifact segments">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          A reserved segment in the last position names an artifact inside the episode — and it is a registry,
          not a constant compared by <Code size="sm">===</Code>. The tail is stripped before the episode is
          matched, so the reference resolves its episode either way. <Code size="sm">mc.show=</Code> is the
          second, independent trigger; the segment wins when the two disagree.
        </p>
        <div className="overflow-x-auto mb-4">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-800">
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Segment
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Kind
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Served by
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                  Note
                </th>
              </tr>
            </thead>
            <tbody>
              {ARTIFACT_SEGMENTS.map((a) => (
                <tr key={a.segment} className="border-b border-neutral-900 align-top">
                  <td className="font-mono text-xs text-emerald-400 py-3 pr-4 whitespace-nowrap">
                    {a.segment}
                  </td>
                  <td className="font-mono text-xs text-neutral-400 py-3 pr-4 whitespace-nowrap">{a.kind}</td>
                  <td className="text-neutral-400 py-3 pr-4 whitespace-nowrap">{a.servedBy}</td>
                  <td className="text-neutral-300 py-3 leading-relaxed">{a.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="bg-amber-500/5 border-l-4 border-amber-500 rounded-lg p-4 md:p-5">
          <div className="font-mono text-sm font-bold text-amber-400 mb-2">
            The number is a nickname; the folder name is the key
          </div>
          <div className="text-sm text-neutral-300 leading-relaxed">
            Every wheel-backed kind is keyed by <Code size="sm">episode_path</Code> — the full folder name.
            Measured 2026-08-16: <Code size="sm">?episode_number=320</Code> returns 0 records for an episode
            whose <Code size="sm">?episode_path=&lt;folder&gt;</Code> returns 1, because the records carry no{" "}
            <Code size="sm">episode_number</Code> field and the filter compares strictly.
          </div>
        </div>
        <SpecRef path="packages/inquiry-weave/src/chronicle-dsl.ts:52" />
      </Section>

      <Section id="fragments" eyebrow="Addressing inside the episode" title="Which fragments are spellable">
        <div className="space-y-3 mb-4">
          {FRAGMENTS.map((f) => (
            <div key={f.keys} className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
              <div className="flex flex-wrap items-baseline gap-3 mb-2">
                <span className="font-mono text-sm text-amber-300">{f.keys}</span>
                <span className="font-mono text-[10px] uppercase tracking-widest text-neutral-500 border border-neutral-700 rounded-full px-2 py-0.5">
                  {f.verdict}
                </span>
              </div>
              <p className="text-sm text-neutral-400 leading-relaxed">{f.why}</p>
            </div>
          ))}
        </div>
        <p className="text-sm text-neutral-500 leading-relaxed">
          Name-keyed fragments are durable against structural motion and{" "}
          <strong className="text-neutral-300">fragile against rename</strong>: SMDF&apos;s V002 gives
          uniqueness at a point in time, not immutability. The rename policy is named and pending
          (<Code size="sm">alias-table-pending</Code>) rather than assumed away.
        </p>
        <SpecRef path="packages/inquiry-weave/src/chronicle-dsl.ts:238 · SPEC-TERMINAL.md §4.3a" />
      </Section>

      <Section id="verify" eyebrow="Why --verify exists" title="A 200 proves nothing">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          The wheel&apos;s <Code size="sm">/graph</Code>, <Code size="sm">/nodes</Code> and{" "}
          <Code size="sm">/relations</Code> pages all begin <Code size="sm">&quot;use client&quot;</Code>, and
          so does forgewright&apos;s chronicle view. The HTML shell is byte-identical for any parameter — focus
          happens in the browser, after it fetches <Code size="sm">/api/nodes</Code>. Measured 2026-08-16:{" "}
          <Code size="sm">?episode=9999-99-99-episode-000-nope</Code> answers{" "}
          <strong className="text-neutral-100">200</strong>. Two services, two codebases, one trap.
        </p>
        <div className="bg-neutral-900/50 border-l-4 border-emerald-500 rounded-lg p-4 md:p-5 mb-4">
          <div className="text-sm text-neutral-300 leading-relaxed">
            Only <Code size="sm">GET /api/nodes/&lt;id&gt;</Code> discriminates — it returns the node or a real
            404. That is what <Code size="sm">--verify</Code> asks, and it stays opt-in because it is a network
            call: a resolution answered from the catalog on disk is already true about the disk. Both answers
            are real, and they can disagree.
          </div>
        </div>
        <p className="text-sm text-neutral-500 leading-relaxed">
          Unreachable is not absent. A wheel that cannot be asked has not said no — the verdict carries the
          error rather than reporting the episode missing.
        </p>
        <SpecRef path="packages/inquiry-weave/src/chronicle-terminal.ts:388" />
      </Section>

      <Section id="terminal" eyebrow="In the terminal" title="Clickable references: desktop, Terminator, tmux">
        <div className="overflow-x-auto rounded-lg border border-neutral-800 bg-neutral-900/60 p-4 mb-5">
          <pre className="font-mono text-xs md:text-sm text-neutral-300 leading-relaxed">{`sudo apt install miadi-terminal
miadi-terminal front https://<your Miadi>   # when MIADI_URL_BASE is not already it
miadi-terminal enable                       # per user: desktop, terminator, tmux`}</pre>
        </div>
        <div className="space-y-2 mb-5">
          {TERMINAL_FILES.map((f) => (
            <div key={f.path} className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-3">
              <div className="font-mono text-xs text-emerald-400 break-all mb-1">{f.path}</div>
              <div className="text-sm text-neutral-400 leading-relaxed">{f.is}</div>
            </div>
          ))}
        </div>
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          Restart Terminator, then <strong className="text-neutral-100">Ctrl+click</strong> a{" "}
          <Code size="sm">miadi-chronicle:</Code> reference anywhere in its output. In tmux, a click on the
          reference opens it, with <Code size="sm">set -g mouse on</Code>; on Termux that is a tap, from the
          Termux build of the same package. <Code size="sm">miadi-terminal status</Code> says what a click
          opens here, <Code size="sm">miadi-terminal disable</Code> reverses it. Running enable twice is safe.
        </p>
        <DiagramCard className="mb-5">
          <MermaidRenderer chart={DIAGRAM_TWO_CLICK_PATHS} title="Terminator's two click paths" />
        </DiagramCard>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-4">
            <div className="font-mono text-sm font-bold text-neutral-200 mb-2">
              Why a plugin when OSC 8 exists
            </div>
            <p className="text-sm text-neutral-400 leading-relaxed">
              An OSC 8 hyperlink calls <Code size="sm">open_url(prepare=False)</Code> and goes straight to{" "}
              <Code size="sm">xdg-open</Code>; only a regex match calls <Code size="sm">prepare=True</Code>,
              the sole path that consults <Code size="sm">url_handler</Code> plugins. The plugin covers what
              OSC 8 structurally cannot: a bare reference in output that knows nothing about miadi.
            </p>
          </div>
          <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-4">
            <div className="font-mono text-sm font-bold text-neutral-200 mb-2">
              Why the server resolves
            </div>
            <p className="text-sm text-neutral-400 leading-relaxed">
              A click builds <Code size="sm">&lt;front&gt;/api/chronicle/open?uri=…</Code> and the browser
              follows the server&apos;s redirect to the room. The client holds no catalog and runs no node, so
              the same click works on a laptop, on a phone and on the host itself. The front is{" "}
              <Code size="sm">MIADI_CHRONICLE_OPEN_URL</Code>, else <Code size="sm">MIADI_URL_BASE</Code>, read
              through <Code size="sm">miadi-config</Code> at click time — nothing is baked in at install.
            </p>
          </div>
        </div>
        <SpecRef path="jgwill/miadi-orchestration-kit packages/miadi/deb/miadi-terminal · SPEC-TERMINAL.md §3" />
      </Section>

      <Section id="browser" eyebrow="In the browser" title="The same reference, in prose and over HTTP">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          <Code size="sm">GET /api/chronicle/resolve?uri=&lt;url-encoded&gt;</Code> — the whole URI travels
          url-encoded so its <Code size="sm">#fragment</Code> survives HTTP. A parseable-but-unknown episode is
          a <strong className="text-neutral-100">200 with resolved:false</strong>: a broken reference is data,
          not a server error. Missing or invalid input is a 400 carrying a usage document, so the endpoint
          describes itself.
        </p>
        <p className="text-base text-neutral-300 leading-relaxed mb-4">
          In an article, the same reference written as a directive —{" "}
          <Code size="sm">{"{{ miadi-chronicle:311/state-machine }}"}</Code> — renders as a chip, a diagram
          card, or an inventory, resolved server-side. The <Code size="sm">+ chronicle ref</Code> helper in the
          article editor drops the directive for you.
        </p>
        <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-4">
          <div className="text-sm text-neutral-400 leading-relaxed">
            A missing diagram renders as an invitation rather than an error, and an artifact reference answers{" "}
            <Code size="sm">{"{kind, name, path, exists}"}</Code> — resolve, then hand the path to an editor or
            a canvas.
          </div>
        </div>
        <SpecRef path="app/api/chronicle/resolve/route.ts · app/articles/components/ChronicleDiagram.tsx" />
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
                    The episodes themselves — the rooms every one of these references opens.
                  </div>
                </div>
                <span className="text-neutral-500 group-hover:text-amber-400 transition-colors text-xl">→</span>
              </div>
            </div>
          </Link>
          <Link href="/docs/attention" className="block group">
            <div className="bg-neutral-900 border border-neutral-700 hover:border-emerald-500/50 rounded-xl p-4 md:p-5 transition-all active:scale-[0.98]">
              <div className="flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="font-mono font-semibold text-base group-hover:text-emerald-400 transition-colors">
                    /docs/attention
                  </div>
                  <div className="text-sm text-neutral-500 mt-1 leading-relaxed">
                    What an episode asks of a human — the attention store, its board, and the badge that shows
                    when the file and the wheel disagree.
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
        <div className="font-mono text-xs text-neutral-600 mb-3">Related issues</div>
        <div className="flex flex-wrap gap-2 mb-4">
          {CHRONICLE_ADDRESS_ISSUE_REFS.map(([issueRef, label]) => (
            <IssuePill key={issueRef} issue={issueRef} label={label} />
          ))}
        </div>
        <div className="font-mono text-xs text-neutral-600">
          @miadi/inquiry-weave 0.8.0 · SPEC v1.1 · SPEC-TERMINAL v1.2 · transcribed {TRANSCRIBED_ON}
        </div>
      </footer>
    </AddressShell>
  )
}
