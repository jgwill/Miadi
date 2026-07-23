import Link from "next/link"

export const metadata = {
  title: "Voice — Miadi Docs",
  description: "@miadi/voice — the pipeline that lets Mia, Miette, and Salix be heard, not only read.",
}

/** A jgwill/Miadi#NNN reference as a link — never a bare #NNN. */
function IssuePill({ n, label }: { n: number; label?: string }) {
  return (
    <a
      href={`https://github.com/jgwill/Miadi/issues/${n}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-full border border-neutral-700 px-2.5 py-1 font-mono text-xs text-neutral-300 transition-colors hover:border-sky-500/60 hover:text-sky-400"
    >
      <span>jgwill/Miadi#{n}</span>
      {label && <span className="text-neutral-500">{label}</span>}
    </a>
  )
}

function Stage({ glyph, name, role }: { glyph: string; name: string; role: string }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-neutral-800 bg-neutral-900 px-3 py-2.5">
      <span className="text-lg" aria-hidden="true">
        {glyph}
      </span>
      <div className="min-w-0">
        <div className="font-mono text-sm font-semibold text-sky-300">{name}</div>
        <div className="text-xs leading-snug text-neutral-500">{role}</div>
      </div>
    </div>
  )
}

const PIPELINE = [
  { glyph: "🎭", name: "personas", role: "Mia, Miette, Salix — identity, tone, and the voice-map that binds each to a spoken voice" },
  { glyph: "✍", name: "producer", role: "turns a message + persona into a voice-message record against the schema" },
  { glyph: "🐍", name: "tts-generate", role: "the TTS step that renders text into an audio artifact" },
  { glyph: "🗄", name: "audio-store", role: "keeps the rendered audio and serves it back by key" },
  { glyph: "📒", name: "ledger", role: "records what was produced, reviewed, and listened to" },
  { glyph: "🔊", name: "portal", role: "the /voice listening room — review, publish, stream, mark-listened" },
]

const ROUTES: [string, string][] = [
  ["/api/voice/messages", "list · unlistened · mark-listened · listen-all"],
  ["/api/voice/publish", "publish a produced message"],
  ["/api/voice/review", "the review gate before a voice is released"],
  ["/api/voice/stream", "stream a message as it is spoken"],
  ["/api/voice/audio/[...key]", "serve a stored audio artifact"],
  ["/api/voice/agents", "the personas available to speak"],
]

export default function VoiceDocsPage() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="mx-auto max-w-4xl px-4 py-6 md:px-6 md:py-12 lg:px-8">
        <nav className="mb-4 font-mono text-xs text-neutral-500">
          <Link href="/docs" className="transition-colors hover:text-neutral-300">
            docs
          </Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-200">voice</span>
        </nav>

        <header className="mb-8">
          <div className="mb-2 flex items-center gap-3">
            <span className="text-3xl" aria-hidden="true">
              🔊
            </span>
            <h1 className="font-mono text-2xl font-bold tracking-tight md:text-3xl">Voice</h1>
            <span className="rounded-full border border-sky-500/40 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-sky-300">
              in PR #525
            </span>
          </div>
          <p className="max-w-2xl text-base leading-relaxed text-neutral-400 md:text-lg">
            <span className="font-mono text-sky-300">@miadi/voice</span> is the pipeline that lets
            the platform be <em>heard</em>, not only read. A message and a persona go in; a reviewed,
            listenable voice comes out — and the listening portal is where Mia, Miette, and Salix
            speak.
          </p>
        </header>

        <section className="mb-10">
          <h2 className="mb-3 font-mono text-sm font-semibold uppercase tracking-widest text-neutral-300">
            The pipeline
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {PIPELINE.map((s) => (
              <Stage key={s.name} {...s} />
            ))}
          </div>
        </section>

        <section className="mb-10">
          <h2 className="mb-3 font-mono text-sm font-semibold uppercase tracking-widest text-neutral-300">
            Portal API
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <tbody>
                {ROUTES.map(([route, what]) => (
                  <tr key={route} className="border-b border-neutral-800/70">
                    <td className="whitespace-nowrap py-2 pr-4 font-mono text-xs text-sky-300">
                      {route}
                    </td>
                    <td className="py-2 text-neutral-400">{what}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-xl border border-neutral-800 bg-neutral-900/50 p-5">
          <h2 className="mb-2 font-mono text-sm font-semibold uppercase tracking-widest text-neutral-300">
            Where it lives
          </h2>
          <p className="mb-4 text-sm leading-relaxed text-neutral-400">
            The package (<span className="font-mono text-sky-300">packages/voice</span>) and the
            portal (<span className="font-mono text-sky-300">app/voice</span>) arrive with the voice
            layer PR. Until it merges, this page documents the capability; the running portal is
            hosted per its host-setup issue.
          </p>
          <div className="flex flex-wrap gap-2">
            <IssuePill n={457} label="voice layer" />
            <IssuePill n={527} label="host setup / portal" />
            <IssuePill n={528} label="follow-up" />
            <IssuePill n={529} label="Atlas — the docs entity" />
          </div>
        </section>
      </div>
    </main>
  )
}
