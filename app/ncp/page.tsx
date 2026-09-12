import Link from "next/link"
import { storyCompleteness, validateNcpDocument } from "@miadi/ncp-story-studio/schema"
import { CredentialPanel } from "./components/credential-panel"
import { NewProjectPanel } from "./components/new-project-panel"
import { canWrite, credentialTier } from "./lib/auth"
import { fixtureFilesPresent, resolveStore } from "./lib/store"

export const dynamic = "force-dynamic"

export const metadata = {
  title: "NCP Story Studio | Miadi",
  description: "Narrative Context Protocol story projects: structure, validate, and read a story lattice",
}

function percent(value: number): string {
  return `${Math.round(value * 100)}%`
}

export default async function NcpIndexPage() {
  const resolved = await resolveStore()
  const summaries = await resolved.store.list()
  const examplesOnDisk = await fixtureFilesPresent()
  const writer = await canWrite()
  const tier = await credentialTier()

  const rows = await Promise.all(
    summaries.map(async (summary) => {
      const project = await resolved.store.get(summary.project_id)
      const document = project?.document
      const validation = document ? validateNcpDocument(document) : undefined
      const completeness = document ? storyCompleteness(document.story) : undefined
      const dialect = (summary.meta?.tags ?? [])
        .filter((tag): tag is string => typeof tag === "string")
        .find((tag) => tag.startsWith("dialect:"))
        ?.slice("dialect:".length)
      return { summary, validation, completeness, dialect }
    }),
  )

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <header className="mb-8">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            Narrative Context Protocol
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Story Studio</h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Story projects held as NCP: subtext (perspectives, players, dynamics, storypoints, storybeats)
            separated from storytelling (overviews, moments). Every project is validated against the
            canonical schema, and the lattice is readable as a graph.
          </p>
        </header>

        <section className="mb-8 rounded-lg border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Store</p>
              <p className="mt-1 font-mono text-sm">{resolved.description}</p>
            </div>
            <div className="flex items-center gap-3">
              <CredentialPanel tier={tier} />
              <span
              className={`rounded px-2 py-1 font-mono text-xs ${
                resolved.writable && writer
                  ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                  : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
              }`}
            >
              {!resolved.writable ? "read-only store" : writer ? "writable" : "read-only — no credential"}
              </span>
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {examplesOnDisk} example document{examplesOnDisk === 1 ? "" : "s"} on disk · provider{" "}
            <code className="font-mono">{resolved.store.kind}</code>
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

        <section className="mt-8">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Projects ({rows.length})
          </h2>
          {rows.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">
              No projects yet. Create one above, or import an NCP document.
            </p>
          ) : (
            <ul className="space-y-3">
              {rows.map(({ summary, validation, completeness, dialect }) => (
                <li key={summary.project_id} className="rounded-lg border border-border bg-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Link
                        href={`/ncp/studio/${summary.project_id}`}
                        className="text-lg font-medium underline-offset-4 hover:underline"
                      >
                        {summary.title}
                      </Link>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">{summary.project_id}</p>
                      {summary.logline ? (
                        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{summary.logline}</p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2 font-mono text-xs">
                      {summary.read_only ? (
                        <span className="rounded bg-muted px-2 py-1 text-muted-foreground">read-only</span>
                      ) : null}
                      {dialect ? (
                        <span className="rounded bg-muted px-2 py-1 text-muted-foreground">{dialect}</span>
                      ) : null}
                      {validation ? (
                        <span
                          className={`rounded px-2 py-1 ${
                            validation.valid
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              : "bg-red-500/15 text-red-600 dark:text-red-400"
                          }`}
                        >
                          {validation.valid
                            ? `valid · ${validation.warnings.length} note${validation.warnings.length === 1 ? "" : "s"}`
                            : `${validation.errors.length} error${validation.errors.length === 1 ? "" : "s"}`}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 font-mono text-xs text-muted-foreground">
                    <div>
                      <dt className="inline">beats </dt>
                      <dd className="inline text-foreground">{summary.beat_count}</dd>
                    </div>
                    <div>
                      <dt className="inline">narratives </dt>
                      <dd className="inline text-foreground">{summary.narrative_count}</dd>
                    </div>
                    {completeness ? (
                      <div>
                        <dt className="inline">structure </dt>
                        <dd className="inline text-foreground">{percent(completeness.overall)}</dd>
                      </div>
                    ) : null}
                    {completeness ? (
                      <div>
                        <dt className="inline">toned beats </dt>
                        <dd className="inline text-foreground">{percent(completeness.toned_beats)}</dd>
                      </div>
                    ) : null}
                    <div>
                      <dt className="inline">updated </dt>
                      <dd className="inline text-foreground">{summary.updated_at.slice(0, 16).replace("T", " ")}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
          )}
        </section>

        <footer className="mt-10 border-t border-border pt-4 text-xs text-muted-foreground">
          Built from <code className="font-mono">@miadi/ncp-story-studio</code> — schema, graph, store, agents,
          terminology. Canonical schema and terminology come from the Narrative Context Protocol repository.
        </footer>
      </div>
    </main>
  )
}
