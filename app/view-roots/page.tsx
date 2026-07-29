"use client"

// /view-roots — the door onto config/view-roots.json.
//
// Adding a root here grants read access to every .md and .html file beneath it.
// So this page asks for the WRITER token rather than exempting the browser:
// app/api/view-roots keeps the same second wall app/api/stc/steering uses, which
// does not trust loopback — and not trusting loopback is exactly what held on
// 2026-07-29 when a Host-header bypass opened every read route on the tailnet.
// The token is held in component state for the session and never persisted.

import { useCallback, useEffect, useState } from "react"

type RootEntry = { path: string; why?: string }
type Payload = { configured: RootEntry[]; implicit: RootEntry[]; configPath: string }

export default function ViewRootsPage() {
  const [data, setData] = useState<Payload | null>(null)
  const [token, setToken] = useState("")
  const [newPath, setNewPath] = useState("")
  const [why, setWhy] = useState("")
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/view-roots")
      if (!res.ok) throw new Error(`the list refused: ${res.status}`)
      setData((await res.json()) as Payload)
    } catch (e) {
      setMessage({ kind: "err", text: e instanceof Error ? e.message : "could not load" })
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const authHeaders = (): Record<string, string> => ({
    "Content-Type": "application/json",
    ...(token.trim() ? { Authorization: `Bearer ${token.trim()}` } : {}),
  })

  async function add() {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch("/api/view-roots", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ path: newPath.trim(), why: why.trim() }),
      })
      const body = (await res.json()) as { message?: string; error?: string }
      if (!res.ok) throw new Error(body.message ?? body.error ?? `refused: ${res.status}`)
      setNewPath("")
      setWhy("")
      setMessage({ kind: "ok", text: "added — the viewer can read it now, no rebuild needed" })
      await load()
    } catch (e) {
      setMessage({ kind: "err", text: e instanceof Error ? e.message : "failed" })
    } finally {
      setBusy(false)
    }
  }

  async function remove(target: string) {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch(`/api/view-roots?path=${encodeURIComponent(target)}`, {
        method: "DELETE",
        headers: authHeaders(),
      })
      const body = (await res.json()) as { message?: string; error?: string }
      if (!res.ok) throw new Error(body.message ?? body.error ?? `refused: ${res.status}`)
      setMessage({ kind: "ok", text: `removed ${target}` })
      await load()
    } catch (e) {
      setMessage({ kind: "err", text: e instanceof Error ? e.message : "failed" })
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-10 font-sans">
      <h1 className="text-2xl font-semibold tracking-tight">View roots</h1>
      <p className="mt-2 text-sm leading-relaxed opacity-80">
        Directories the <code>/v</code> viewer may read. Everything <code>.md</code> or{" "}
        <code>.html</code> beneath a listed root is readable by any caller holding a token — so a
        root is a publishing decision, not a convenience. Paths are compared after{" "}
        <code>realpath</code>, so a symlink cannot lead out of one.
      </p>

      {data?.configPath ? (
        <p className="mt-1 text-xs opacity-60">
          stored in <code>{data.configPath}</code>
        </p>
      ) : null}

      {message ? (
        <p
          className={`mt-4 rounded-md px-3 py-2 text-sm ${
            message.kind === "ok" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-red-500/10 text-red-700 dark:text-red-300"
          }`}
        >
          {message.text}
        </p>
      ) : null}

      <section className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wide opacity-70">Configured</h2>
        <ul className="mt-3 space-y-3">
          {(data?.configured ?? []).map((r) => (
            <li key={r.path} className="rounded-lg border border-black/10 p-3 dark:border-white/15">
              <div className="flex items-start justify-between gap-4">
                <code className="text-sm">{r.path}</code>
                <button
                  onClick={() => void remove(r.path)}
                  disabled={busy}
                  className="shrink-0 rounded-md border border-red-500/40 px-2 py-1 text-xs text-red-600 disabled:opacity-40 dark:text-red-400"
                >
                  remove
                </button>
              </div>
              {r.why ? <p className="mt-2 text-xs leading-relaxed opacity-70">{r.why}</p> : null}
            </li>
          ))}
          {(data?.configured ?? []).length === 0 ? (
            <li className="text-sm opacity-60">none configured</li>
          ) : null}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-semibold uppercase tracking-wide opacity-70">
          Implicit — resolved at runtime, not editable here
        </h2>
        <ul className="mt-3 space-y-2">
          {(data?.implicit ?? []).map((r) => (
            <li key={r.path} className="text-sm">
              <code>{r.path}</code>
              {r.why ? <span className="ml-2 text-xs opacity-60">{r.why}</span> : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10 rounded-lg border border-black/10 p-4 dark:border-white/15">
        <h2 className="text-sm font-semibold uppercase tracking-wide opacity-70">Add a root</h2>
        <label className="mt-4 block text-xs font-medium opacity-70">
          Writer token
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="MIADI_API_TOKEN_WRITER"
            className="mt-1 w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm dark:border-white/20"
          />
          <span className="mt-1 block text-[11px] opacity-60">
            Held in memory for this page only. Never stored. Required because widening what the
            viewer may read is a writer action even from this machine.
          </span>
        </label>
        <label className="mt-4 block text-xs font-medium opacity-70">
          Absolute path
          <input
            value={newPath}
            onChange={(e) => setNewPath(e.target.value)}
            placeholder="/srv/miadi/episodes/miadi-chronicle"
            className="mt-1 w-full rounded-md border border-black/15 bg-transparent px-3 py-2 font-mono text-sm dark:border-white/20"
          />
        </label>
        <label className="mt-4 block text-xs font-medium opacity-70">
          Why this is safe to publish
          <textarea
            value={why}
            onChange={(e) => setWhy(e.target.value)}
            rows={3}
            placeholder="What lives here, and why nothing under it is private."
            className="mt-1 w-full rounded-md border border-black/15 bg-transparent px-3 py-2 text-sm dark:border-white/20"
          />
        </label>
        <button
          onClick={() => void add()}
          disabled={busy || !newPath.trim() || why.trim().length < 8}
          className="mt-4 rounded-md bg-black px-4 py-2 text-sm text-white disabled:opacity-40 dark:bg-white dark:text-black"
        >
          {busy ? "…" : "Add root"}
        </button>
        <p className="mt-3 text-[11px] leading-relaxed opacity-60">
          Refused by the route, not by this form: anything shallower than three path segments, a
          home directory, <code>/etc</code>, <code>/a/src</code> and its siblings, any path holding{" "}
          <code>CLAUDE.local.md</code> or <code>.env</code>, and any path containing{" "}
          <code>.ssh</code>, <code>.claude</code>, <code>.config</code> or <code>.git</code>.
        </p>
      </section>
    </main>
  )
}
