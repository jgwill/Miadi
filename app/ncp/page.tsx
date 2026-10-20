import Link from "next/link"
import { storyCompleteness, validateNcpDocument } from "@miadi/ncp-story-studio/schema"
import { CredentialPanel } from "./components/credential-panel"
import { NewProjectPanel } from "./components/new-project-panel"
import { Chip } from "./components/ui"
import { NcpReadDoor } from "./components/read-door"
import { canRead, credential } from "./lib/auth"
import { bundledStoryCount, resolveStore } from "./lib/store"
import { pageTitle } from "@/lib/page-title"

export const dynamic = "force-dynamic"

export const metadata = {
  title: pageTitle("Story Studio"),
  description: "Narrative Context Protocol story projects: structure, validate, and read a story lattice",
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`
}

export default async function NcpIndexPage() {
  if (!(await canRead())) return <NcpReadDoor />

  const resolved = await resolveStore()
  const summaries = await resolved.store.list()
  const bundled = bundledStoryCount()
  const { tier, signedInAs } = await credential()
  const writer = tier === "writer"

  const rows = await Promise.all(
    summaries.map(async (summary) => {
      const project = await resolved.store.get(summary.project_id)
      const document = project?.document
      const validation = document ? validateNcpDocument(document) : undefined
      const completeness = document ? storyCompleteness(document.story) : undefined
      const tags = (summary.meta?.tags ?? []).filter((tag): tag is string => typeof tag === "string")
      const dialect = tags.find((tag) => tag.startsWith("dialect:"))?.slice("dialect:".length)
      const family = tags.find((tag) => tag.startsWith("family:"))?.slice("family:".length)
      return { summary, validation, completeness, dialect, family }
    }),
  )

  return (
    <main className="min-h-screen bg-slate-950 text-slate-200">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
        <header className="mb-6 text-center sm:mb-10">
          <p className="font-mono text-xs uppercase tracking-widest text-slate-500">
            Narrative Context Protocol
          </p>
          <h1 className="mt-2 bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-3xl font-extrabold tracking-tight text-transparent sm:mt-3 sm:text-5xl">
            Story Studio
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-400 sm:mt-4 sm:text-base">
            Structure deeply, rewrite freely. Subtext — perspectives, players, dynamics, storypoints,
            storybeats — held apart from the telling, so the telling can change without losing the story.
          </p>
        </header>

        <section>
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-xl font-bold text-white">Projects ({rows.length})</h2>
            <Link
              href="/ncp/terminology"
              className="flex min-h-10 items-center text-sm text-indigo-400 underline-offset-4 hover:text-indigo-300 hover:underline"
            >
              Terminology →
            </Link>
          </div>
          {rows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-800 p-6 text-sm text-slate-500">
              No projects yet. Create one above, or import an NCP document.
            </p>
          ) : (
            <div className="space-y-8">
              {(
                [
                  ["miadi", "The studio's own stories", "Written for this studio, each beat toned."],
                  ["ncp", "Protocol examples", "Shipped with the Narrative Context Protocol."],
                  [undefined, "Yours", "Created or imported here."],
                ] as const
              ).map(([family, heading, blurb]) => {
                const group = rows.filter((row) =>
                  family === undefined
                    ? row.family !== "miadi" && row.family !== "ncp"
                    : row.family === family,
                )
                if (group.length === 0) return null
                return (
                  <div key={heading}>
                    <h3 className="flex items-center gap-2 text-sm font-bold text-slate-200">
                      <span className="h-4 w-1.5 rounded-full bg-indigo-500" />
                      {heading}
                    </h3>
                    <p className="mb-3 ml-3.5 text-xs text-slate-500">{blurb}</p>
                    <ul className="space-y-3">
              {group.map(({ summary, validation, completeness, dialect }) => (
                <li
                  key={summary.project_id}
                  className="group relative rounded-xl border border-slate-800 bg-slate-900 p-4 transition-all hover:border-indigo-500/50 active:border-indigo-500/60 sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      {/* The whole card is the link: a title is a small target
                          on a phone, and nothing else on the card is interactive. */}
                      <Link
                        href={`/ncp/studio/${summary.project_id}`}
                        className="text-lg font-bold text-slate-200 transition-colors after:absolute after:inset-0 after:rounded-xl after:content-[''] group-hover:text-white sm:text-xl"
                      >
                        {summary.title}
                      </Link>
                      <p className="mt-1 font-mono text-xs text-slate-500">{summary.project_id}</p>
                      {summary.logline ? (
                        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">{summary.logline}</p>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      {summary.genre ? <Chip>{summary.genre}</Chip> : null}
                      {summary.read_only ? <Chip>read-only</Chip> : null}
                      {dialect ? <Chip>{dialect}</Chip> : null}
                      {validation ? (
                        <Chip tone={validation.valid ? "emerald" : "rose"}>
                          {validation.valid
                            ? `valid · ${validation.warnings.length} note${validation.warnings.length === 1 ? "" : "s"}`
                            : `${validation.errors.length} error${validation.errors.length === 1 ? "" : "s"}`}
                        </Chip>
                      ) : null}
                    </div>
                  </div>
                  <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-1 border-t border-slate-800 pt-3 font-mono text-xs text-slate-500">
                    <div>
                      <dt className="inline">beats </dt>
                      <dd className="inline text-slate-300">{summary.beat_count}</dd>
                    </div>
                    <div>
                      <dt className="inline">narratives </dt>
                      <dd className="inline text-slate-300">{summary.narrative_count}</dd>
                    </div>
                    {completeness ? (
                      <div>
                        <dt className="inline">structure </dt>
                        <dd className="inline text-slate-300">{percent(completeness.overall)}</dd>
                      </div>
                    ) : null}
                    {completeness ? (
                      <div>
                        <dt className="inline">toned beats </dt>
                        <dd className="inline text-slate-300">{percent(completeness.toned_beats)}</dd>
                      </div>
                    ) : null}
                    <div>
                      <dt className="inline">updated </dt>
                      <dd className="inline text-slate-300">{summary.updated_at.slice(0, 16).replace("T", " ")}</dd>
                    </div>
                  </dl>
                </li>
              ))}
                    </ul>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* The stories come first: a reader opens the studio to open a story.
            Where they are kept, and who may write to them, follows the list. */}
        <div className="mt-10 space-y-4">
        <section className="rounded-xl border border-slate-800 bg-slate-900 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Store</p>
              <p className="mt-1 truncate font-mono text-sm text-slate-300">{resolved.description}</p>
            </div>
            <div className="flex items-center gap-3">
              <CredentialPanel tier={tier} signedInAs={signedInAs} />
              <span
              className={`rounded border px-2 py-1 font-mono text-xs ${
                resolved.writable && writer
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                  : "border-slate-700 bg-slate-800/60 text-slate-400"
              }`}
            >
              {!resolved.writable ? "read-only store" : writer ? "writable" : "read-only — no credential"}
              </span>
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {bundled} bundled stor{bundled === 1 ? "y" : "ies"} in the package · provider{" "}
            <code className="font-mono text-slate-400">{resolved.store.kind}</code>
          </p>
        </section>

        <NewProjectPanel
          writable={resolved.writable && writer}
          reason={
            resolved.writable
              ? "This browser can read but not write. Use “enable editing” above with the writer token to create or import projects."
              : `This store is read-only. Set ${resolved.configuredBy} to author.`
          }
        />

        </div>

        <footer className="mt-10 border-t border-slate-800 pt-4 text-xs text-slate-500">
          Built from <code className="font-mono">@miadi/ncp-story-studio</code> — schema, graph, store, agents,
          terminology. Canonical schema and terminology come from the Narrative Context Protocol repository.
        </footer>
      </div>
    </main>
  )
}
