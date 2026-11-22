"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { authenticatedFetch } from "@/lib/client-auth"
import {
  JOBS_URL,
  confirmationProblem,
  isTerminalState,
  jobUrl,
  manualRequest,
  prepareGeneration,
  sendGeneration,
  takeMediaUrl,
  type Confirmation,
  type GenerationOptions,
  type MediaKind,
  type MusicalDesire,
  type PreparedGeneration,
  type ShootJob,
  type ShootPrompt,
  type ShootSegment,
  type ShootTake,
  type ShootVersion,
  type ShootView,
} from "@/lib/shoot"

/** ElevenLabs asks for no more than one poll of a video every 10 seconds. */
const POLL_MS = 10_000

const input = "w-full rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-base text-slate-100 placeholder:text-slate-500 focus:border-indigo-400 focus:outline-none"
const button = "min-h-11 rounded-md px-4 py-2 text-base font-semibold disabled:cursor-not-allowed disabled:opacity-50"
const label = "block text-sm font-medium text-slate-300"

const when = (iso: string | null | undefined) => (iso && !Number.isNaN(new Date(iso).getTime()) ? `${new Date(iso).toISOString().slice(0, 16).replace("T", " ")} UTC` : (iso ?? "unknown"))
const size = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`)

function stateTone(state: string): string {
  if (state === "succeeded") return "bg-emerald-900/60 text-emerald-200"
  if (state === "failed" || state === "expired" || state === "cancelled") return "bg-rose-900/60 text-rose-200"
  if (state === "ready to shoot") return "bg-indigo-900/60 text-indigo-200"
  return "bg-slate-800 text-slate-200"
}

function Badge({ children, tone }: { children: React.ReactNode; tone: string }) {
  return <span className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${tone}`}>{children}</span>
}

function Note({ tone = "info", children }: { tone?: "info" | "error" | "ok"; children: React.ReactNode }) {
  const tones = { info: "border-slate-700 bg-slate-900 text-slate-200", error: "border-rose-800 bg-rose-950/60 text-rose-100", ok: "border-emerald-800 bg-emerald-950/50 text-emerald-100" }
  return <div className={`rounded-md border px-3 py-2 text-sm ${tones[tone]}`}>{children}</div>
}

// ---------------------------------------------------------------------------

interface LiveJob {
  state: string
  take: string | null
  failure: string | null
  checked_at: string
  error?: string
}

export function ShootClient({ initialView, initialOptions }: { initialView: ShootView; initialOptions: GenerationOptions }) {
  const [view, setView] = useState(initialView)
  const [options, setOptions] = useState(initialOptions)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshError, setRefreshError] = useState<string | null>(null)
  const [live, setLive] = useState<Record<string, LiveJob>>({})
  // `poll=1` asks the provider itself; it needs a writer token in a header. Through the cookie alone it is refused, and the page reads the job as the webhook left it.
  const askProvider = useRef(true)

  const refresh = useCallback(async () => {
    setRefreshing(true)
    try {
      const response = await authenticatedFetch(`/api/shoot/${encodeURIComponent(view.episode.path)}`, { cache: "no-store" })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(body.message ?? `HTTP ${response.status}`)
      setView(body.view)
      setOptions(body.generation)
      setRefreshError(null)
    } catch (error) {
      setRefreshError((error as Error).message)
    } finally {
      setRefreshing(false)
    }
  }, [view.episode.path])

  const allJobs = useMemo(() => [...view.segments.flatMap((s) => s.jobs), ...view.unplaced.jobs], [view])
  const watched = allJobs.filter((j) => !j.terminal && !isTerminalState(live[j.job_id]?.state ?? j.state))

  useEffect(() => {
    if (watched.length === 0) return
    let stopped = false
    const check = async () => {
      let ended = false
      for (const job of watched) {
        let response = await authenticatedFetch(jobUrl(job.job_id, askProvider.current), { cache: "no-store" }).catch(() => null)
        if (response && (response.status === 401 || response.status === 403) && askProvider.current) {
          askProvider.current = false
          response = await authenticatedFetch(jobUrl(job.job_id, false), { cache: "no-store" }).catch(() => null)
        }
        const body = response ? await response.json().catch(() => ({})) : {}
        if (stopped) return
        const state = typeof body.state === "string" ? body.state : job.state
        const failure = body.job?.failure ? [body.job.failure.reason, body.job.failure.message].filter(Boolean).join(": ") : null
        setLive((prev) => ({
          ...prev,
          [job.job_id]: { state, take: body.take ?? null, failure, checked_at: new Date().toISOString(), ...(response?.ok ? {} : { error: body.message ?? (response ? `HTTP ${response.status}` : "no answer") }) },
        }))
        if (isTerminalState(state)) ended = true
      }
      // A job that ended has a take to show, or a failure: read the whole view, even if this watch was replaced meanwhile.
      if (ended) void refresh()
    }
    void check()
    const timer = setInterval(check, POLL_MS)
    return () => {
      stopped = true
      clearInterval(timer)
    }
    // Restart only when the set of jobs being watched changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watched.map((j) => j.job_id).join(","), refresh])

  const desiresAfter = (segmentId: string) => view.musical_desires.filter((d) => d.after_segment_id === segmentId)
  const ws = view.workspace

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-2xl space-y-5 px-4 py-6">
        <header className="space-y-2">
          <p className="text-xs uppercase tracking-wide text-slate-400">Shoot · {view.episode.address}</p>
          <h1 className="text-2xl font-bold leading-tight">
            Episode {view.episode.number}: {view.episode.title}
          </h1>
          {ws.file === "ok" && (
            <p className="text-sm text-slate-300">
              {ws.title ?? ws.workspace_id} · workspace {ws.state}
              {ws.numbering_frozen_at ? ` · numbering frozen ${when(ws.numbering_frozen_at)}` : " · numbering not frozen"}
              {ws.derived_from?.path ? ` · from ${ws.derived_from.path}` : ""}
            </p>
          )}
          <ProviderLine options={options} />
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => void refresh()} disabled={refreshing} className={`${button} bg-slate-800 text-slate-100 hover:bg-slate-700`}>
              {refreshing ? "Reading…" : "Read again"}
            </button>
            <span className="text-xs text-slate-500">read {when(view.read_at)}</span>
          </div>
          {refreshError && <Note tone="error">Could not read the workspace again: {refreshError}</Note>}
        </header>

        {ws.file === "absent" && <Note>This episode has no workspace.json, so there are no segments to shoot. Takes and jobs it already holds are listed below.</Note>}
        {ws.file === "invalid" && (
          <Note tone="error">
            <p className="font-semibold">workspace.json does not read:</p>
            <ul className="mt-1 list-disc pl-5">
              {ws.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </Note>
        )}

        {view.segments.map((segment) => (
          <div key={segment.segment_id} className="space-y-3">
            <Segment segment={segment} view={view} options={options} live={live} onChanged={refresh} />
            {desiresAfter(segment.segment_id).map((d) => (
              <Desire key={d.desire_id} desire={d} />
            ))}
          </div>
        ))}

        {(view.unplaced.takes.length > 0 || view.unplaced.jobs.length > 0) && (
          <section className="space-y-3 rounded-lg border border-amber-800/60 bg-slate-900/60 p-4">
            <h2 className="text-lg font-semibold">Not placed in the workspace</h2>
            <p className="text-sm text-slate-400">Takes and jobs whose segment workspace.json does not name.</p>
            <Takes takes={view.unplaced.takes} episodePath={view.episode.path} />
            <Jobs jobs={view.unplaced.jobs} live={live} />
          </section>
        )}
      </div>
    </main>
  )
}

function ProviderLine({ options }: { options: GenerationOptions }) {
  const avatar = options.unavailable.find((u) => u.feature === "avatar-video")
  return (
    <div className="space-y-1 text-sm">
      <p className="text-slate-300">
        Generation through {options.provider}: key {options.configured ? "set" : "not set"} on this host · completion by{" "}
        {options.webhook ? "webhook" : "polling (no webhook secret)"}
      </p>
      {avatar && <p className="text-slate-400">Avatar video has no API ({avatar.reason}). Make avatar clips in ElevenLabs and record them here as a clip made by hand.</p>}
    </div>
  )
}

function Desire({ desire }: { desire: MusicalDesire }) {
  return (
    <section className="rounded-lg border border-violet-800/60 bg-violet-950/30 p-4 text-sm">
      <p className="flex flex-wrap items-baseline gap-2">
        <span className="font-bold">{desire.desire_id}</span>
        <span className="font-semibold">{desire.label}</span>
        <Badge tone="bg-violet-900/60 text-violet-100">{desire.status}</Badge>
      </p>
      {desire.cue && <p className="mt-1 text-slate-300">{desire.cue}{desire.composition ? ` · ${desire.composition}` : ""}</p>}
      {desire.status_note && <p className="mt-1 text-slate-400">{desire.status_note}</p>}
      {desire.open_question && <p className="mt-1 text-amber-200">Open: {desire.open_question}</p>}
    </section>
  )
}

// ---------------------------------------------------------------------------
// One segment

function latest(prompt: ShootPrompt | undefined): ShootVersion | null {
  if (!prompt || prompt.versions.length === 0) return null
  return [...prompt.versions].reverse().find((v) => !v.superseded) ?? prompt.versions[prompt.versions.length - 1]!
}

function Segment({ segment, view, options, live, onChanged }: { segment: ShootSegment; view: ShootView; options: GenerationOptions; live: Record<string, LiveJob>; onChanged: () => Promise<void> }) {
  const written = segment.prompts.filter((p) => p.versions.length > 0)
  return (
    <section id={`segment-${segment.segment_id}`} className={`space-y-4 rounded-lg border border-slate-800 bg-slate-900/60 p-4 ${segment.omitted ? "opacity-60" : ""}`}>
      <div className="space-y-1">
        <h2 className="flex flex-wrap items-baseline gap-2 text-lg font-semibold">
          <span className="text-2xl font-bold text-slate-400">{segment.number}</span>
          <span>{segment.title}</span>
          <Badge tone={stateTone(segment.status)}>{segment.omitted ? "omitted" : segment.status}</Badge>
        </h2>
        <p className="text-sm text-slate-400">
          {segment.field ?? "no field named"}
          {segment.field_note ? ` (${segment.field_note})` : ""}
          {segment.source_script ? ` · ${segment.source_script}` : ""}
        </p>
        {segment.status_note && <p className="text-sm text-slate-300">{segment.status_note}</p>}
      </div>

      {written.length === 0 ? (
        <p className="text-sm text-slate-400">No clip prompt written yet.</p>
      ) : (
        written.map((prompt) => <PromptVersions key={prompt.prompt_id} prompt={prompt} />)
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Takes</h3>
        {segment.takes.length === 0 ? <p className="text-sm text-slate-500">No take kept in the episode.</p> : <Takes takes={segment.takes} episodePath={view.episode.path} />}
      </div>

      {segment.jobs.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Jobs</h3>
          <Jobs jobs={segment.jobs} live={live} />
        </div>
      )}

      <ManualForm segment={segment} episode={view.episode.number} onChanged={onChanged} />
      <GenerateForm segment={segment} episode={view.episode.number} options={options} onChanged={onChanged} />
    </section>
  )
}

function VersionWords({ version }: { version: ShootVersion }) {
  return (
    <dl className="space-y-2 text-sm">
      {version.does && (
        <div>
          <dt className="font-semibold text-slate-400">She does</dt>
          <dd className="text-slate-100">{version.does}</dd>
        </div>
      )}
      {version.why && (
        <div>
          <dt className="font-semibold text-slate-400">Why</dt>
          <dd className="text-slate-100">{version.why}</dd>
        </div>
      )}
      {version.says && (
        <div>
          <dt className="font-semibold text-slate-400">She says</dt>
          <dd className="border-l-2 border-indigo-500 pl-3 text-base text-white">{version.says}</dd>
        </div>
      )}
      {version.text && (
        <div>
          <dt className="font-semibold text-slate-400">Exact text sent</dt>
          <dd className="whitespace-pre-wrap text-slate-100">{version.text}</dd>
        </div>
      )}
    </dl>
  )
}

function versionLine(version: ShootVersion): string {
  const parts = [`version ${version.version}`]
  if (version.revision_of) parts.push(`revises ${version.revision_of}`)
  parts.push(`written by ${version.written_by}, ${when(version.written_at)}`)
  if (version.sent.jobs) parts.push(`sent ${version.sent.jobs}×`)
  return parts.join(" · ")
}

function PromptVersions({ prompt }: { prompt: ShootPrompt }) {
  const current = latest(prompt)!
  const others = prompt.versions.filter((v) => v !== current).reverse()
  return (
    <div className="space-y-2 rounded-md border border-slate-800 bg-slate-950/50 p-3">
      <p className="text-xs text-slate-400">
        Clip prompt {prompt.prompt_id} · {versionLine(current)}
      </p>
      {current.sent.other_words && <Note tone="error">This version was already sent with other words. Write the change as version {prompt.next_version}.</Note>}
      <VersionWords version={current} />
      {current.reason && <p className="text-xs text-slate-400">Why revised: {current.reason}</p>}
      {others.map((v) => (
        <details key={v.version} className="text-sm">
          <summary className="cursor-pointer text-slate-400">
            {versionLine(v)}
            {v.superseded ? " · replaced" : ""}
          </summary>
          <div className="mt-2 pl-3">
            <VersionWords version={v} />
          </div>
        </details>
      ))}
    </div>
  )
}

function Takes({ takes, episodePath }: { takes: ShootTake[]; episodePath: string }) {
  return (
    <ul className="space-y-3">
      {takes.map((take) => (
        <li key={take.tlid} className="space-y-2 rounded-md border border-slate-800 p-3 text-sm">
          <p className="font-semibold">
            Take {take.segment_id ?? "?"}/{take.shot}/{take.take_no} · prompt version {take.prompt_version}
          </p>
          <p className="text-slate-400">
            {take.origin === "manual" ? "made by hand" : "generated here"} · {take.provider}
            {take.model !== "unknown" ? ` · ${take.model}` : ""} · {take.media_kind} · {size(take.bytes)} · {take.tlid}
          </p>
          <p className="break-all font-mono text-xs text-slate-500">{take.address}</p>
          {take.media_path && take.media_present ? (
            take.media_kind === "video" ? (
              <video controls preload="none" playsInline className="w-full rounded" src={takeMediaUrl(episodePath, take.media_path)} />
            ) : take.media_kind === "music" ? (
              <audio controls preload="none" className="w-full" src={takeMediaUrl(episodePath, take.media_path)} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img alt={`take ${take.tlid}`} className="w-full rounded" src={takeMediaUrl(episodePath, take.media_path)} />
            )
          ) : (
            <p className="text-xs text-amber-300">The media is not on this host&apos;s disk.</p>
          )}
        </li>
      ))}
    </ul>
  )
}

function Jobs({ jobs, live }: { jobs: ShootJob[]; live: Record<string, LiveJob> }) {
  return (
    <ul className="space-y-2">
      {jobs.map((job) => {
        const now = live[job.job_id]
        const state = now?.state ?? job.state
        const failure = now?.failure ?? (job.failure ? [job.failure.reason, job.failure.message].filter(Boolean).join(": ") : null)
        return (
          <li key={job.job_id} className="space-y-1 rounded-md border border-slate-800 p-3 text-sm">
            <p className="flex flex-wrap items-center gap-2">
              <Badge tone={stateTone(state)}>{state}</Badge>
              <span>
                {job.prompt_id} v{job.prompt_version} · {job.origin === "manual" ? "made by hand" : job.model} · {job.provider}
              </span>
            </p>
            <p className="text-xs text-slate-400">
              sent by {job.submitted_by}, {when(job.submitted_at)}
              {job.ended_at ? ` · ended ${when(job.ended_at)}` : ""}
              {job.completion_via ? ` · by ${job.completion_via}` : ""}
            </p>
            {!isTerminalState(state) && <p className="text-xs text-indigo-300">Watching: read every 10 s{now ? `, last ${when(now.checked_at)}` : ""}.</p>}
            {now?.error && <p className="text-xs text-amber-300">Last read: {now.error}</p>}
            {failure && <p className="text-xs text-rose-300">{failure}</p>}
            {(now?.take ?? job.take) && <p className="break-all font-mono text-xs text-emerald-300">{now?.take ?? job.take}</p>}
            <p className="break-all font-mono text-xs text-slate-500">{job.reference}</p>
          </li>
        )
      })}
    </ul>
  )
}

// ---------------------------------------------------------------------------
// Forms

function useShotChoice(segment: ShootSegment) {
  const [shot, setShot] = useState(segment.prompts[0]?.shot ?? "A")
  const prompt = segment.prompts.find((p) => p.shot === shot) ?? segment.prompts[0]
  return { shot, setShot, prompt }
}

function ShotSelect({ segment, shot, setShot }: { segment: ShootSegment; shot: string; setShot: (s: string) => void }) {
  if (segment.prompts.length < 2) return null
  return (
    <label className="block space-y-1">
      <span className={label}>Shot</span>
      <select className={input} value={shot} onChange={(e) => setShot(e.target.value)}>
        {segment.prompts.map((p) => (
          <option key={p.shot} value={p.shot}>
            {p.prompt_id}
          </option>
        ))}
      </select>
    </label>
  )
}

const KINDS: MediaKind[] = ["video", "image", "music"]

function ManualForm({ segment, episode, onChanged }: { segment: ShootSegment; episode: number; onChanged: () => Promise<void> }) {
  const { shot, setShot, prompt } = useShotChoice(segment)
  const [choice, setChoice] = useState<string>(() => String(latest(prompt)?.version ?? "unknown"))
  const [kind, setKind] = useState<MediaKind>("video")
  const [file, setFile] = useState<File | null>(null)
  const [platform, setPlatform] = useState("ElevenLabs")
  const [model, setModel] = useState("")
  const [endedAt, setEndedAt] = useState("")
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ tone: "ok" | "error"; text: string } | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const versions = prompt ? [...prompt.versions].reverse() : []
  const nextVersion = prompt?.next_version ?? 1

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!file) return setResult({ tone: "error", text: "Choose the clip file." })
    const version = choice === "unknown" ? null : (versions.find((v) => String(v.version) === choice) ?? null)
    const request = manualRequest({
      episode,
      segment_id: segment.segment_id,
      shot,
      kind,
      version,
      unknown_version: nextVersion,
      platform,
      model,
      ended_at: endedAt ? new Date(endedAt).toISOString() : "",
      note,
    })
    const form = new FormData()
    form.set("request", JSON.stringify(request))
    form.set("clip", file, file.name)
    setBusy(true)
    setResult(null)
    try {
      const response = await authenticatedFetch(JOBS_URL, { method: "POST", body: form })
      const body = await response.json().catch(() => ({}))
      if (response.status === 201) {
        setResult({ tone: "ok", text: `Kept as ${body.take}.` })
        setFile(null)
        formRef.current?.reset()
        await onChanged()
      } else {
        setResult({ tone: "error", text: body.message ?? body.error ?? `HTTP ${response.status}` })
      }
    } catch (error) {
      setResult({ tone: "error", text: (error as Error).message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <details className="rounded-md border border-slate-800 p-3">
      <summary className="cursor-pointer text-base font-semibold">Record a clip made by hand</summary>
      <form ref={formRef} onSubmit={submit} className="mt-3 space-y-3">
        <p className="text-sm text-slate-400">A clip made in the provider&apos;s own app, uploaded and kept as a take of this segment. Free: nothing is generated.</p>
        <ShotSelect segment={segment} shot={shot} setShot={setShot} />
        <label className="block space-y-1">
          <span className={label}>The words it was made from</span>
          <select className={input} value={choice} onChange={(e) => setChoice(e.target.value)}>
            {versions.map((v) => (
              <option key={v.version} value={String(v.version)}>
                Version {v.version}
                {v.superseded ? " (replaced)" : ""}
              </option>
            ))}
            <option value="unknown">Words not copied: record as version {nextVersion}, words unknown</option>
          </select>
        </label>
        <label className="block space-y-1">
          <span className={label}>Kind</span>
          <select className={input} value={kind} onChange={(e) => setKind(e.target.value as MediaKind)}>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className={label}>Clip file</span>
          <input type="file" required accept={kind === "video" ? "video/*" : kind === "image" ? "image/*" : "audio/*"} className={input} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <label className="block space-y-1">
          <span className={label}>Made on</span>
          <input className={input} value={platform} onChange={(e) => setPlatform(e.target.value)} placeholder="ElevenLabs" />
        </label>
        <label className="block space-y-1">
          <span className={label}>Model, if known</span>
          <input className={input} value={model} onChange={(e) => setModel(e.target.value)} placeholder="unknown" />
        </label>
        <label className="block space-y-1">
          <span className={label}>Made at, if known</span>
          <input type="datetime-local" className={input} value={endedAt} onChange={(e) => setEndedAt(e.target.value)} />
        </label>
        <label className="block space-y-1">
          <span className={label}>Note</span>
          <textarea className={input} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <button type="submit" disabled={busy || !file} className={`${button} w-full bg-slate-200 text-slate-950 hover:bg-white`}>
          {busy ? "Uploading…" : "Record this clip"}
        </button>
        {result && <Note tone={result.tone}>{result.text}</Note>}
      </form>
    </details>
  )
}

const UNCONFIRMED: Confirmation = { paid: false, reviewed: null }

function GenerateForm({ segment, episode, options, onChanged }: { segment: ShootSegment; episode: number; options: GenerationOptions; onChanged: () => Promise<void> }) {
  const { shot, setShot, prompt } = useShotChoice(segment)
  const versions = prompt ? [...prompt.versions].reverse() : []
  const [choice, setChoice] = useState<string>(() => String(latest(prompt)?.version ?? ""))
  const [kind, setKind] = useState<MediaKind>("video")
  const models = options.kinds.find((k) => k.kind === kind)?.models ?? []
  const [model, setModel] = useState(models[0]?.name ?? "")
  const [parameters, setParameters] = useState("")
  const [prepared, setPrepared] = useState<PreparedGeneration | null>(null)
  const [prepareError, setPrepareError] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation>(UNCONFIRMED)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<{ tone: "ok" | "error"; text: string } | null>(null)

  const version = versions.find((v) => String(v.version) === choice) ?? null
  const chosen = models.find((m) => m.name === model)

  // Any change to the request voids its review and its confirmation.
  useEffect(() => {
    setPrepared(null)
    setPrepareError(null)
    setConfirmation(UNCONFIRMED)
  }, [shot, choice, kind, model, parameters])

  useEffect(() => {
    if (!models.some((m) => m.name === model)) setModel(models[0]?.name ?? "")
  }, [kind, models, model])

  if (versions.length === 0) {
    return (
      <details className="rounded-md border border-slate-800 p-3">
        <summary className="cursor-pointer text-base font-semibold">Generate (paid)</summary>
        <p className="mt-3 text-sm text-slate-400">This segment has no written clip prompt. Write one in the episode&apos;s workspace.json first.</p>
      </details>
    )
  }

  function review() {
    const outcome = prepareGeneration({ episode, segment_id: segment.segment_id, shot, version, kind, model, parameters })
    setConfirmation(UNCONFIRMED)
    if (outcome.ok) {
      setPrepared(outcome.prepared)
      setPrepareError(null)
    } else {
      setPrepared(null)
      setPrepareError(outcome.error)
    }
  }

  async function send() {
    setBusy(true)
    setResult(null)
    try {
      const outcome = await sendGeneration(prepared, confirmation, (url, init) => authenticatedFetch(url, init))
      if (!outcome.sent) return setResult({ tone: "error", text: outcome.error })
      const body = outcome.body as { message?: string; error?: string; state?: string; reference?: string }
      if (outcome.status === 201) {
        setResult({ tone: "ok", text: `Sent. ${body.reference ?? "The job"} is ${body.state ?? "recorded"}; it is watched below.` })
        await onChanged()
      } else {
        setResult({ tone: "error", text: `${body.message ?? body.error ?? `HTTP ${outcome.status}`}${outcome.status === 502 ? " The job is kept as sent: check it below before sending again." : ""}` })
        if (outcome.status === 502) await onChanged()
      }
    } finally {
      // A confirmation is spent by one send: another send needs another review and confirmation.
      setPrepared(null)
      setConfirmation(UNCONFIRMED)
      setBusy(false)
    }
  }

  const problem = confirmationProblem(prepared, confirmation)

  return (
    <details className="rounded-md border border-amber-800/70 p-3">
      <summary className="cursor-pointer text-base font-semibold">Generate (paid)</summary>
      <div className="mt-3 space-y-3">
        <Note>
          A generation is paid. It asks {options.provider} to make the clip and spends credits on the account whose key this host holds. Nothing is sent until you
          review the request and confirm it.
        </Note>
        {!options.configured && <Note tone="error">The provider&apos;s key is not set on this host, so the door will refuse the request (503).</Note>}
        <ShotSelect segment={segment} shot={shot} setShot={setShot} />
        <label className="block space-y-1">
          <span className={label}>Prompt version</span>
          <select className={input} value={choice} onChange={(e) => setChoice(e.target.value)}>
            {versions.map((v) => (
              <option key={v.version} value={String(v.version)}>
                Version {v.version}
                {v.superseded ? " (replaced)" : ""}
                {v.sent.jobs ? ` · sent ${v.sent.jobs}×` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className={label}>Kind</span>
          <select className={input} value={kind} onChange={(e) => setKind(e.target.value as MediaKind)}>
            {options.kinds.map((k) => (
              <option key={k.kind} value={k.kind}>
                {k.kind}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className={label}>Model</span>
          <select className={input} value={model} onChange={(e) => setModel(e.target.value)}>
            {models.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
                {m.takes_prompt ? "" : " (no prompt text)"}
              </option>
            ))}
          </select>
        </label>
        {chosen && (
          <p className="text-xs text-slate-400">
            {chosen.takes_prompt ? "" : "This model is sent no prompt text. "}
            {chosen.required.length ? `Required: ${chosen.required.join(", ")}. ` : ""}
            Documented: {chosen.parameters.join(", ") || "none"}.
          </p>
        )}
        <label className="block space-y-1">
          <span className={label}>Parameters (JSON)</span>
          <textarea className={`${input} font-mono`} rows={3} value={parameters} onChange={(e) => setParameters(e.target.value)} placeholder='{"duration_secs": 8, "aspect_ratio": "16:9"}' />
        </label>
        <button type="button" onClick={review} className={`${button} w-full bg-slate-800 text-slate-100 hover:bg-slate-700`}>
          Review the request
        </button>
        {prepareError && <Note tone="error">{prepareError}</Note>}

        {prepared && (
          <div className="space-y-3 rounded-md border border-amber-700 bg-amber-950/30 p-3">
            <p className="text-sm font-semibold text-amber-100">
              Paid generation: {kind} with {model}, segment {segment.segment_id}, shot {shot}, prompt version {version?.version}.
            </p>
            {chosen?.takes_prompt === false ? (
              <p className="text-sm text-slate-300">No prompt text is sent to this model.</p>
            ) : (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-slate-400">The words sent</p>
                <p className="whitespace-pre-wrap rounded bg-slate-950 p-2 text-sm text-slate-100">{prepared.text}</p>
              </div>
            )}
            <div className="space-y-1">
              <p className="text-xs font-semibold text-slate-400">Parameters</p>
              <pre className="overflow-x-auto rounded bg-slate-950 p-2 text-xs text-slate-200">{JSON.stringify(prepared.body.parameters, null, 2)}</pre>
            </div>
            <label className="flex items-start gap-3 text-base">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5"
                checked={confirmation.paid && confirmation.reviewed === prepared.digest}
                onChange={(e) => setConfirmation(e.target.checked ? { paid: true, reviewed: prepared.digest } : UNCONFIRMED)}
              />
              <span>I confirm this generation is paid and I want it sent.</span>
            </label>
            <button type="button" onClick={() => void send()} disabled={busy || problem !== null} className={`${button} w-full bg-amber-500 text-slate-950 hover:bg-amber-400`}>
              {busy ? "Sending…" : "Send the paid generation"}
            </button>
          </div>
        )}
        {result && <Note tone={result.tone}>{result.text}</Note>}
      </div>
    </details>
  )
}
