/**
 * The I/O a take chain needs, as one object the host passes.
 *
 * Songbird's chain saves files, asks for a transcription and attaches the take
 * to a composition. Where those land is the host's: gmtermux served them as
 * `/import`, `/api/nyro/analyze` and `/api/compositions/<slug>/{midi,clips}`,
 * and `httpSongbirdTransport()` speaks exactly those by default. A studio with
 * other routes names them; a test passes plain functions.
 */

/** A transcribed note, as the analyzer returns it (seconds). */
export interface AnalyzedNote {
  midi: number
  start: number
  duration: number
  end?: number
  hzMean?: number
  noteName?: string
}

export interface SongbirdTransport {
  /** Store a recorded file; answers the name it was stored under. `takeBase` names a take's .mid after its voice. */
  importFile(file: Blob, name: string, type: string, takeBase?: string): Promise<{ filename: string }>
  /** Transcribe a stored voice. Rejects when it cannot. */
  analyze(filename: string): Promise<{ notes: AnalyzedNote[]; meta?: { duration?: number } }>
  /** Attach a MIDI take to a composition. Rejects when it is refused. */
  attachMidi(target: string, body: MidiAttachBody): Promise<unknown>
  /** Attach the voice to the composition as a clip. Rejects when it is refused. */
  attachVoice(target: string, body: { filename: string; label: string }): Promise<unknown>
}

export interface MidiAttachBody {
  filename: string
  label: string
  source: "songbird"
  key: string
  voice: string
  songbird: {
    notes: AnalyzedNote[]
    rawNotes: AnalyzedNote[]
    keyConfidence: number
    bpm: number
    aligned: boolean
    seconds: number
  }
}

export interface HttpSongbirdRoutes {
  /** Default `/import` (multipart: `audioFile`, `takeBase`). */
  import?: string
  /** Default `/api/nyro/analyze` (JSON `{ source }`). */
  analyze?: string
  /** Default `/api/compositions/<target>/midi`. */
  attachMidi?: (target: string) => string
  /** Default `/api/compositions/<target>/clips`. */
  attachVoice?: (target: string) => string
  /** Default the global `fetch`, looked up when a request is made. */
  fetch?: typeof fetch
  /** Headers on every request, for a host's token. */
  headers?: Record<string, string>
}

async function json(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const parsed = (await response.json()) as unknown
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** The routes gmtermux's Pixel Recorder served, or a host's own, over fetch. */
export function httpSongbirdTransport(routes: HttpSongbirdRoutes = {}): SongbirdTransport {
  const request = (url: string, init: RequestInit) => {
    const doFetch = routes.fetch ?? (globalThis as { fetch?: typeof fetch }).fetch
    if (!doFetch) throw new Error("fetch is not available here")
    const headers = { ...(routes.headers ?? {}), ...((init.headers as Record<string, string>) ?? {}) }
    return doFetch(url, { ...init, headers })
  }
  const attachMidi = routes.attachMidi ?? ((target: string) => `/api/compositions/${encodeURIComponent(target)}/midi`)
  const attachVoice = routes.attachVoice ?? ((target: string) => `/api/compositions/${encodeURIComponent(target)}/clips`)
  const postJson = async (url: string, body: unknown, fallback: string) => {
    const response = await request(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    const data = await json(response)
    if (!response.ok || !data || data.success !== true) throw new Error((data && typeof data.error === "string" && data.error) || fallback)
    return data
  }
  return {
    async importFile(file, name, type, takeBase) {
      const form = new FormData()
      form.append("audioFile", new File([file], name, { type: type || file.type || "" }))
      if (takeBase) form.append("takeBase", takeBase)
      const response = await request(routes.import ?? "/import", { method: "POST", body: form })
      const data = await json(response)
      if (!response.ok || !data || data.success !== true || typeof data.filename !== "string") {
        throw new Error((data && typeof data.error === "string" && data.error) || "upload failed")
      }
      return { filename: data.filename }
    },
    async analyze(filename) {
      const response = await request(routes.analyze ?? "/api/nyro/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: filename }),
      })
      const data = await json(response)
      if (!response.ok || !data || !Array.isArray(data.notes)) {
        throw new Error((data && typeof data.error === "string" && data.error) || "transcription failed")
      }
      return { notes: data.notes as AnalyzedNote[], ...(data.meta && typeof data.meta === "object" ? { meta: data.meta as { duration?: number } } : {}) }
    },
    attachMidi: (target, body) => postJson(attachMidi(target), body, "attach failed"),
    attachVoice: (target, body) => postJson(attachVoice(target), body, "voice attach failed"),
  }
}
