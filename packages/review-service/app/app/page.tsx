import { CodeBlock } from "@/components/code-block"

export default function Page() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      {/* Hero */}
      <section className="border-b border-border bg-card">
        <div className="mx-auto max-w-3xl px-5 py-16 md:py-24">
          <div className="mb-6 flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-primary">
            <span className="inline-block h-2 w-2 rounded-full bg-primary" aria-hidden />
            Miadi Review API
          </div>
          <h1 className="text-balance text-3xl font-semibold leading-tight md:text-5xl">
            From loop engineering to graph engineering.
          </h1>
          <p className="mt-5 max-w-2xl text-pretty leading-relaxed text-muted-foreground md:text-lg">
            An API-first review engine for your live-event podcasting. An agent
            sends one YouTube URL; Gemini watches the video, writes the review in
            the Miadi style, stores every version in Postgres, and returns a
            full, human-readable URL. No transcript required.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 font-mono text-xs">
            <span className="rounded-md border border-border bg-secondary px-3 py-2 text-secondary-foreground">
              Gemini watches the video
            </span>
            <span className="rounded-md border border-border bg-secondary px-3 py-2 text-secondary-foreground">
              Miadi-style analysis
            </span>
            <span className="rounded-md border border-border bg-secondary px-3 py-2 text-secondary-foreground">
              versioned in Neon
            </span>
            <span className="rounded-md border border-border bg-secondary px-3 py-2 text-secondary-foreground">
              unguessable public URLs
            </span>
          </div>
        </div>
      </section>

      {/* Auth */}
      <Section title="Authentication">
        <p className="mb-4 leading-relaxed text-foreground/90">
          Every API request is guarded by a single secret,{" "}
          <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-sm">
            MIADI_REVIEW_TOKEN
          </code>
          . Send it as a bearer token. The public review pages need no token —
          they are reachable only by their full, unguessable review id.
        </p>
        <CodeBlock>{`Authorization: Bearer $MIADI_REVIEW_TOKEN`}</CodeBlock>
      </Section>

      {/* Create */}
      <Section title="Create a review">
        <Endpoint method="POST" path="/api/reviews" />
        <p className="mb-4 leading-relaxed text-foreground/90">
          Send only a YouTube <code className="font-mono text-sm">url</code> — that
          is all the agent needs. A new review is created with its own id, and
          the response includes the structured review, the rendered markdown, and
          a full <code className="font-mono text-sm">url</code> a human can open.
        </p>
        <CodeBlock>{`curl -X POST "$BASE_URL/api/reviews" \\
  -H "Authorization: Bearer $MIADI_REVIEW_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{ "url": "https://youtu.be/BOOfy3Yshtw" }'`}</CodeBlock>
        <p className="mb-4 mt-4 leading-relaxed text-sm text-muted-foreground">
          Optional: include a{" "}
          <code className="font-mono text-sm">transcript</code> string in the body
          to have the model analyze your own text instead of watching the video.
          Omit it and Gemini watches the video itself.
        </p>
        <p className="mb-4 mt-4 leading-relaxed text-sm text-muted-foreground">
          Idempotent by video: if the same YouTube video was already reviewed,
          the existing review is returned immediately (status{" "}
          <code className="font-mono text-sm">200</code>,{" "}
          <code className="font-mono text-sm">{`"reused": true`}</code>) with no
          new generation. A brand-new video returns status{" "}
          <code className="font-mono text-sm">201</code>. To force a fresh take,
          add a version with{" "}
          <code className="font-mono text-sm">POST /api/reviews/:id/versions</code>.
        </p>
        <p className="mb-2 mt-6 font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Response (201 new · 200 reused)
        </p>
        <CodeBlock>{`{
  "id": "0358a694-a940-4749-86dc-b018f05622fb",
  "review_url": "/review/0358a694-a940-4749-86dc-b018f05622fb",
  "url": "https://your-app.vercel.app/review/0358a694-...",
  "reused": false,
  "version": 1,
  "model": "gemini-3.7-flash",
  "title": "Loop engineering to graph engineering",
  "data": { "summary": "...", "aspects": [...], "results": [...] },
  "markdown": "# ...",
  "created_at": "2026-08-26T12:00:00.000Z"
}`}</CodeBlock>
      </Section>

      {/* Manual import */}
      <Section title="Import Markdown verbatim">
        <Endpoint method="POST" path="/api/reviews/import" />
        <p className="mb-4 leading-relaxed text-foreground/90">
          Use this path when an agent has already written the completed review.
          The supplied Markdown is stored byte-for-byte and Gemini is never
          called. Importing the same video again appends a new version rather
          than discarding the new content.
        </p>
        <CodeBlock>{`curl -X POST "$BASE_URL/api/reviews/import" \\
  -H "Authorization: Bearer $MIADI_REVIEW_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{
    "url": "youtube.com/watch?v=PIdETjcXNIk",
    "markdown": "# Completed Miadi review\\n\\nExact review content..."
  }'`}</CodeBlock>
        <p className="mb-2 mt-6 font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Response (201)
        </p>
        <CodeBlock>{`{
  "id": "0358a694-a940-4749-86dc-b018f05622fb",
  "review_url": "/review/0358a694-a940-4749-86dc-b018f05622fb",
  "url": "https://your-app.vercel.app/review/0358a694-...",
  "version": 2,
  "model": "manual-import",
  "source": "manual-import",
  "title": "Completed Miadi review"
}`}</CodeBlock>
      </Section>

      {/* Get */}
      <Section title="Retrieve full content">
        <Endpoint method="GET" path="/api/reviews/:id" />
        <p className="mb-4 leading-relaxed text-foreground/90">
          Returns the review with every version, so an agent can pull the full
          content it created and generate downstream podcast or community
          material. Add <code className="font-mono text-sm">?version=2</code> for
          a single version.
        </p>
        <CodeBlock>{`curl "$BASE_URL/api/reviews/$ID" \\
  -H "Authorization: Bearer $MIADI_REVIEW_TOKEN"`}</CodeBlock>
      </Section>

      {/* New version */}
      <Section title="Add a new version">
        <Endpoint method="POST" path="/api/reviews/:id/versions" />
        <p className="mb-4 leading-relaxed text-foreground/90">
          Re-runs the pipeline for an existing review and appends a new version.
          Prior versions are kept intact, so you can maintain multiple takes over
          the days a live event runs.
        </p>
        <CodeBlock>{`curl -X POST "$BASE_URL/api/reviews/$ID/versions" \\
  -H "Authorization: Bearer $MIADI_REVIEW_TOKEN"`}</CodeBlock>
      </Section>

      {/* Transcript */}
      <Section title="Attach or read a transcript">
        <Endpoint method="POST" path="/api/reviews/:id/transcript" />
        <p className="mb-4 leading-relaxed text-foreground/90">
          Stores a timestamped transcript on the review. With an empty body,
          Gemini watches the review&apos;s video and transcribes it (long videos
          can take minutes). Send <code className="font-mono text-sm">transcript</code>{" "}
          to store your own text instead. An existing transcript returns{" "}
          <code className="font-mono text-sm">409</code> unless{" "}
          <code className="font-mono text-sm">overwrite</code> is true.{" "}
          <code className="font-mono text-sm">GET /api/reviews/:id</code> reports{" "}
          <code className="font-mono text-sm">has_transcript</code>.
        </p>
        <CodeBlock>{`# Let Gemini transcribe the video
curl -X POST "$BASE_URL/api/reviews/$ID/transcript" \\
  -H "Authorization: Bearer $MIADI_REVIEW_TOKEN"

# Or supply your own (optionally replacing an existing one)
curl -X POST "$BASE_URL/api/reviews/$ID/transcript" \\
  -H "Authorization: Bearer $MIADI_REVIEW_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d '{"transcript": "[00:00] Hello…", "overwrite": true}'

# Read it back
curl "$BASE_URL/api/reviews/$ID/transcript" \\
  -H "Authorization: Bearer $MIADI_REVIEW_TOKEN"`}</CodeBlock>
      </Section>

      {/* Delete */}
      <Section title="Delete one review">
        <Endpoint method="DELETE" path="/api/reviews/:id" />
        <p className="mb-4 leading-relaxed text-foreground/90">
          Permanently deletes one review and all of its stored versions. This
          operation requires the bearer token and cannot be undone.
        </p>
        <CodeBlock>{`curl -X DELETE "$BASE_URL/api/reviews/$ID" \\
  -H "Authorization: Bearer $MIADI_REVIEW_TOKEN"`}</CodeBlock>
        <p className="mb-2 mt-6 font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Response (200)
        </p>
        <CodeBlock>{`{
  "deleted": true,
  "id": "0358a694-a940-4749-86dc-b018f05622fb",
  "versions_deleted": 2
}`}</CodeBlock>
      </Section>

      {/* List */}
      <Section title="List reviews">
        <Endpoint method="GET" path="/api/reviews" />
        <p className="leading-relaxed text-foreground/90">
          A lightweight index so an agent knows what already exists. Supports{" "}
          <code className="font-mono text-sm">?limit</code> and{" "}
          <code className="font-mono text-sm">?offset</code>. This list is only
          available with the token — it is never exposed publicly.
        </p>
      </Section>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-3xl px-5 py-8 font-mono text-xs text-muted-foreground">
          Miadi Review · loop → graph engineering
        </div>
      </footer>
    </main>
  )
}

function Section({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="border-b border-border">
      <div className="mx-auto max-w-3xl px-5 py-10 md:py-14">
        <h2 className="mb-5 text-xs font-semibold uppercase tracking-widest text-primary">
          {title}
        </h2>
        {children}
      </div>
    </section>
  )
}

function Endpoint({ method, path }: { method: string; path: string }) {
  return (
    <div className="mb-5 flex items-center gap-3 font-mono text-sm">
      <span className="rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground">
        {method}
      </span>
      <span className="text-foreground">{path}</span>
    </div>
  )
}
