"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import type { IOSTerminalHandle } from "@/components/ios-terminal"
import {
  ArrowLeft,
  Clipboard,
  ExternalLink,
  Keyboard,
  ListRestart,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  Search,
  Square,
  TerminalSquare,
  X,
} from "lucide-react"

const IOSTerminal = dynamic(
  () => import("@/components/ios-terminal").then(mod => mod.IOSTerminal),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-72 items-center justify-center bg-neutral-950">
        <div className="text-sm text-neutral-500">Loading terminal...</div>
      </div>
    ),
  }
)

type TmuxSession = {
  user: string
  id: string
  name: string
  target: string
  attachTarget?: string
  windows: number
  attached: number
  created: number
  activity: number
  raw: string
}

type TmuxSessionResponse = {
  command: string
  users?: string[]
  raw: string
  tmuxSessions: TmuxSession[]
  warning?: string
  refreshedAt?: string
}

type UrlPreset = {
  label: string
  httpBase: string
  wsBase: string
  note: string
}

const TMUX_KEYS = [
  { label: "Prefix", keys: "\x02", icon: Keyboard },
  { label: "Detach", keys: "\x02d", icon: Pause },
  { label: "Split H", keys: "\x02\"", icon: ListRestart },
  { label: "Split V", keys: "\x02%", icon: ListRestart },
  { label: "Next", keys: "\x02n", icon: Play },
  { label: "Zoom", keys: "\x02z", icon: Maximize2 },
]

function formatAge(timestamp: number) {
  if (!timestamp) return "unknown"

  const elapsed = Math.max(0, Date.now() - timestamp * 1000)
  const minutes = Math.floor(elapsed / 60000)

  if (minutes < 1) return "now"
  if (minutes < 60) return `${minutes}m ago`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`

  return `${Math.floor(hours / 24)}d ago`
}

function toWsUrl(wsBase: string, target: string) {
  return `${wsBase.replace(/\/$/, "")}/tmux-terminal?target=${encodeURIComponent(target)}`
}

export default function TmuxTerminalAttachPage() {
  const terminalPanelRef = useRef<HTMLDivElement>(null)
  const terminalControlRef = useRef<IOSTerminalHandle | null>(null)
  const [urlPresets, setUrlPresets] = useState<UrlPreset[]>([])
  const [httpBase, setHttpBase] = useState("")
  const [wsBase, setWsBase] = useState("")
  const [tmuxSessions, setTmuxSessions] = useState<TmuxSession[]>([])
  const [selectedTarget, setSelectedTarget] = useState("")
  const [activeTarget, setActiveTarget] = useState("")
  const [terminalUrl, setTerminalUrl] = useState("")
  const [isLoadingTmuxSessions, setIsLoadingTmuxSessions] = useState(false)
  const [sessionError, setSessionError] = useState("")
  const [sessionWarning, setSessionWarning] = useState("")
  const [rawTmuxLs, setRawTmuxLs] = useState("")
  const [query, setQuery] = useState("")
  const [isConnected, setIsConnected] = useState(false)
  const [isConnecting, setIsConnecting] = useState(false)
  const [isImmersive, setIsImmersive] = useState(false)
  const [fullscreenError, setFullscreenError] = useState("")

  useEffect(() => {
    const host = window.location.hostname
    const originHost = window.location.host
    const isSecure = window.location.protocol === "https:"
    const nextPresets: UrlPreset[] = isSecure && host
      ? [
          {
            label: "Secure page",
            httpBase: window.location.origin,
            wsBase: `wss://${originHost}`,
            note: "same-origin Tailscale Serve",
          },
        ]
      : [
          {
            label: "Local",
            httpBase: "http://127.0.0.1:3002",
            wsBase: "ws://127.0.0.1:3002",
            note: "browser on Gaia",
          },
          {
            label: "This host",
            httpBase: `http://${host}:3002`,
            wsBase: `ws://${host}:3002`,
            note: "same host as page",
          },
          {
            label: "Gaia Tailnet",
            httpBase: "http://gaia.tail3b11eb.ts.net:3002",
            wsBase: "ws://gaia.tail3b11eb.ts.net:3002",
            note: "Tailnet devices",
          },
        ]

    setUrlPresets(nextPresets)
    const first = nextPresets[0]
    if (first) {
      setHttpBase(first.httpBase)
      setWsBase(first.wsBase)
    }
  }, [])

  const filteredTmuxSessions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    if (!normalizedQuery) return tmuxSessions

    return tmuxSessions.filter((session) => {
      return [
        session.user,
        session.id,
        session.name,
        session.target,
        session.raw,
      ].some(value => value.toLowerCase().includes(normalizedQuery))
    })
  }, [query, tmuxSessions])

  const selectedTmuxSession = useMemo(() => {
    return tmuxSessions.find((session) => {
      return session.target === selectedTarget ||
        session.id === selectedTarget ||
        session.name === selectedTarget ||
        `${session.user}:${session.name}` === selectedTarget ||
        `${session.user}:${session.id}` === selectedTarget
    })
  }, [selectedTarget, tmuxSessions])

  const fetchTmuxSessions = useCallback(async () => {
    setIsLoadingTmuxSessions(true)
    setSessionError("")
    setSessionWarning("")

    try {
      const response = await fetch(`${httpBase.replace(/\/$/, "")}/tmux-sessions`, {
        cache: "no-store",
      })
      const data = await response.json() as TmuxSessionResponse | { error?: string; detail?: string }

      if (!response.ok) {
        throw new Error("detail" in data && data.detail ? data.detail : "Unable to load tmux sessions")
      }

      const tmuxData = data as TmuxSessionResponse
      setTmuxSessions(tmuxData.tmuxSessions || [])
      setRawTmuxLs(tmuxData.raw || "")
      setSessionWarning(tmuxData.warning || "")
      setSelectedTarget((current) => {
        if (current && tmuxData.tmuxSessions.some((session) => {
          return session.target === current ||
            session.id === current ||
            session.name === current ||
            `${session.user}:${session.name}` === current ||
            `${session.user}:${session.id}` === current
        })) {
          return current
        }
        return tmuxData.tmuxSessions[0]?.target || ""
      })
    } catch (error) {
      setTmuxSessions([])
      setRawTmuxLs("")
      setSessionError(error instanceof Error ? error.message : "Unable to load tmux sessions")
    } finally {
      setIsLoadingTmuxSessions(false)
    }
  }, [httpBase])

  useEffect(() => {
    if (httpBase) {
      fetchTmuxSessions()
    }
  }, [fetchTmuxSessions, httpBase])

  useEffect(() => {
    const syncFullscreenState = () => {
      if (document.fullscreenElement !== terminalPanelRef.current) {
        setIsImmersive(false)
      }
      window.setTimeout(() => {
        terminalControlRef.current?.fit()
        terminalControlRef.current?.focus()
      }, 80)
    }

    document.addEventListener("fullscreenchange", syncFullscreenState)
    return () => document.removeEventListener("fullscreenchange", syncFullscreenState)
  }, [])

  useEffect(() => {
    if (!isImmersive) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"

    window.setTimeout(() => {
      terminalControlRef.current?.fit()
      terminalControlRef.current?.focus()
    }, 80)

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [isImmersive])

  const attachSelectedTmuxSession = useCallback(() => {
    if (!selectedTarget) return

    const url = toWsUrl(wsBase, selectedTarget)
    setActiveTarget(selectedTarget)
    setIsConnecting(true)
    setTerminalUrl("")
    window.setTimeout(() => {
      setTerminalUrl(url)
      terminalControlRef.current?.focus()
    }, 50)
  }, [selectedTarget, wsBase])

  const disconnect = useCallback(() => {
    terminalControlRef.current?.disconnect()
    setTerminalUrl("")
    setActiveTarget("")
    setIsConnected(false)
    setIsConnecting(false)
  }, [])

  const sendTmuxKeys = useCallback((keys: string) => {
    terminalControlRef.current?.send(keys)
    terminalControlRef.current?.focus()
  }, [])

  const sendCommand = useCallback((command: string) => {
    terminalControlRef.current?.send(`${command}\r`)
    terminalControlRef.current?.focus()
  }, [])

  const toggleImmersive = useCallback(async () => {
    const panel = terminalPanelRef.current
    if (!panel) return

    setFullscreenError("")

    if (isImmersive) {
      if (document.fullscreenElement === panel) {
        await document.exitFullscreen()
      }
      setIsImmersive(false)
      window.setTimeout(() => {
        terminalControlRef.current?.fit()
        terminalControlRef.current?.focus()
      }, 80)
      return
    }

    setIsImmersive(true)

    try {
      if (panel.requestFullscreen && !document.fullscreenElement) {
        await panel.requestFullscreen({ navigationUI: "hide" })
      }
    } catch {
      setFullscreenError("Browser fullscreen was not granted; using in-page immersive mode.")
    } finally {
      window.setTimeout(() => {
        terminalControlRef.current?.fit()
        terminalControlRef.current?.focus()
      }, 80)
    }
  }, [isImmersive])

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <header className="sticky top-0 z-50 border-b border-neutral-800 bg-neutral-900/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/docs/miadi-agent/terminal-ios"
              className="rounded-md p-2 text-neutral-400 transition hover:bg-neutral-800 hover:text-neutral-100 active:scale-95"
              aria-label="Back to terminal iOS docs"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold">tmux Attach Console</h1>
              <p className="truncate text-xs text-neutral-500">Lists live tmux sessions by OS user from <code>tmux ls</code></p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className={`h-2 w-2 rounded-full ${isConnected ? "bg-green-400" : isConnecting ? "bg-yellow-400" : "bg-neutral-600"}`} />
            <span className="hidden text-neutral-400 sm:inline">
              {isConnected ? "attached" : isConnecting ? "connecting" : "detached"}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-4 px-4 py-5 lg:grid-cols-[360px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <section className="rounded-md border border-neutral-800 bg-neutral-900">
            <div className="border-b border-neutral-800 px-4 py-3">
              <h2 className="text-sm font-medium text-neutral-200">tmux Server</h2>
              <p className="mt-1 text-xs text-neutral-500">Standalone server, not the application session API.</p>
            </div>
            <div className="space-y-3 p-4">
              <div className="flex flex-wrap gap-2">
                {urlPresets.map((preset) => (
                  <button
                    key={`${preset.httpBase}-${preset.wsBase}`}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setHttpBase(preset.httpBase)
                      setWsBase(preset.wsBase)
                      disconnect()
                    }}
                    className={`rounded-md border px-3 py-2 text-left transition active:scale-95 ${
                      httpBase === preset.httpBase && wsBase === preset.wsBase
                        ? "border-emerald-500 bg-emerald-950/40 text-emerald-100"
                        : "border-neutral-700 bg-neutral-800 text-neutral-300 hover:border-neutral-500"
                    }`}
                  >
                    <span className="block text-xs font-medium">{preset.label}</span>
                    <span className="block text-[10px] text-neutral-500">{preset.note}</span>
                  </button>
                ))}
              </div>

              <label className="block text-xs text-neutral-400">
                HTTP base for <code>tmux ls</code>
                <input
                  value={httpBase}
                  onChange={(event) => setHttpBase(event.target.value)}
                  className="mt-1 w-full rounded-md border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 outline-none focus:border-emerald-500"
                />
              </label>
              <label className="block text-xs text-neutral-400">
                WebSocket base for attach
                <input
                  value={wsBase}
                  onChange={(event) => setWsBase(event.target.value)}
                  className="mt-1 w-full rounded-md border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm text-neutral-100 outline-none focus:border-emerald-500"
                />
              </label>

              <button
                onMouseDown={(event) => event.preventDefault()}
                onClick={fetchTmuxSessions}
                disabled={isLoadingTmuxSessions || !httpBase}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-emerald-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:bg-neutral-700 disabled:text-neutral-500"
              >
                <RefreshCw className={`h-4 w-4 ${isLoadingTmuxSessions ? "animate-spin" : ""}`} />
                Refresh tmux list
              </button>
            </div>
          </section>

          <section className="rounded-md border border-neutral-800 bg-neutral-900">
            <div className="flex items-center justify-between gap-3 border-b border-neutral-800 px-4 py-3">
              <div>
                <h2 className="text-sm font-medium text-neutral-200">Attach Target</h2>
                <p className="mt-1 text-xs text-neutral-500">{tmuxSessions.length} tmux target{tmuxSessions.length === 1 ? "" : "s"}</p>
              </div>
              <TerminalSquare className="h-5 w-5 text-emerald-400" />
            </div>

            <div className="space-y-3 p-4">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Filter tmux sessions"
                  className="w-full rounded-md border border-neutral-700 bg-neutral-950 py-2 pl-9 pr-3 text-sm text-neutral-100 outline-none focus:border-emerald-500"
                />
              </div>

              {sessionError && (
                <div className="rounded-md border border-red-900/70 bg-red-950/40 px-3 py-2 text-xs text-red-200">
                  {sessionError}
                </div>
              )}

              {sessionWarning && (
                <div className="rounded-md border border-amber-900/70 bg-amber-950/40 px-3 py-2 text-xs text-amber-200">
                  {sessionWarning}
                </div>
              )}

              <div className="max-h-[340px] space-y-2 overflow-y-auto pr-1">
                {filteredTmuxSessions.map((session) => {
                  const isSelected = selectedTarget === session.target ||
                    selectedTarget === `${session.user}:${session.name}` ||
                    selectedTarget === `${session.user}:${session.id}`

                  return (
                    <button
                      key={session.target}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => setSelectedTarget(session.target || session.id)}
                      className={`w-full rounded-md border p-3 text-left transition active:scale-[0.99] ${
                        isSelected
                          ? "border-emerald-500 bg-emerald-950/40"
                          : "border-neutral-800 bg-neutral-950 hover:border-neutral-600"
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate font-mono text-sm text-neutral-100">{session.name}</span>
                        <span className="flex shrink-0 items-center gap-1">
                          <span className="rounded bg-blue-950 px-1.5 py-0.5 font-mono text-[10px] text-blue-200">{session.user}</span>
                          <span className="rounded bg-neutral-800 px-1.5 py-0.5 font-mono text-[10px] text-neutral-400">{session.id}</span>
                        </span>
                      </span>
                      <span className="mt-2 grid grid-cols-3 gap-2 text-[11px] text-neutral-500">
                        <span>{session.windows} win</span>
                        <span>{session.attached} client</span>
                        <span>{formatAge(session.activity)}</span>
                      </span>
                    </button>
                  )
                })}

                {!isLoadingTmuxSessions && filteredTmuxSessions.length === 0 && !sessionError && (
                  <div className="rounded-md border border-neutral-800 bg-neutral-950 px-3 py-6 text-center text-xs text-neutral-500">
                    No tmux attach targets found.
                  </div>
                )}
              </div>

              <button
                onMouseDown={(event) => event.preventDefault()}
                onClick={attachSelectedTmuxSession}
                disabled={!selectedTarget}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white transition hover:bg-blue-500 disabled:bg-neutral-700 disabled:text-neutral-500"
              >
                <Play className="h-4 w-4" />
                Attach selected tmux session
              </button>
            </div>
          </section>

          <section className="rounded-md border border-neutral-800 bg-neutral-900 p-4">
            <h2 className="text-sm font-medium text-neutral-200">Local Launch</h2>
            <div className="mt-3 space-y-2 rounded-md bg-neutral-950 p-3 font-mono text-xs">
              <div className="text-neutral-500"># tmux-aware server</div>
              <div className="text-emerald-300">pnpm terminal:tmux</div>
              <div className="pt-2 text-neutral-500"># allowlisted OS users</div>
              <div className="text-emerald-300">pnpm terminal:tmux:multiuser</div>
              <div className="pt-2 text-neutral-500"># LAN/mobile mode</div>
              <div className="text-emerald-300">pnpm terminal:tmux:lan</div>
              <div className="pt-2 text-neutral-500"># secure Tailscale Serve paths</div>
              <div className="text-blue-300">tailscale serve --service=svc:miadi --set-path /tmux-sessions http://127.0.0.1:3002/tmux-sessions</div>
              <div className="text-blue-300">tailscale serve --service=svc:miadi --set-path /tmux-terminal http://127.0.0.1:3002/tmux-terminal</div>
            </div>
            <p className="mt-3 text-xs text-neutral-500">
              The server runs <code>tmux ls</code> per allowlisted OS user, then attaches with <code>tmux attach-session -t &lt;id&gt;</code>.
            </p>
          </section>
        </aside>

        <section className="min-w-0 space-y-4">
          <div
            ref={terminalPanelRef}
            className={
              isImmersive
                ? "fixed inset-0 z-[100] flex flex-col border-0 bg-neutral-950"
                : "rounded-md border border-neutral-800 bg-neutral-900"
            }
          >
            <div className="flex flex-col gap-3 border-b border-neutral-800 px-4 py-3 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <h2 className="truncate text-sm font-medium text-neutral-200">
                  {selectedTmuxSession ? `${selectedTmuxSession.user}:${selectedTmuxSession.name}` : "No tmux session selected"}
                </h2>
                <p className="mt-1 truncate font-mono text-xs text-neutral-500">
                  {terminalUrl || "Choose a tmux session, then attach."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => terminalControlRef.current?.focus()}
                  className="rounded-md border border-neutral-700 p-2 text-neutral-300 transition hover:border-neutral-500 hover:text-white"
                  aria-label="Focus terminal"
                  title="Focus terminal"
                >
                  <Keyboard className="h-4 w-4" />
                </button>
                <button
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => terminalControlRef.current?.clear()}
                  className="rounded-md border border-neutral-700 p-2 text-neutral-300 transition hover:border-neutral-500 hover:text-white"
                  aria-label="Clear terminal"
                  title="Clear terminal"
                >
                  <X className="h-4 w-4" />
                </button>
                <button
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={toggleImmersive}
                  className="rounded-md border border-neutral-700 p-2 text-neutral-300 transition hover:border-neutral-500 hover:text-white"
                  aria-label={isImmersive ? "Exit full screen terminal" : "Full screen terminal"}
                  title={isImmersive ? "Exit full screen terminal" : "Full screen terminal"}
                >
                  {isImmersive ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </button>
                <button
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={disconnect}
                  className="rounded-md border border-neutral-700 p-2 text-neutral-300 transition hover:border-red-500 hover:text-red-200"
                  aria-label="Disconnect"
                  title="Disconnect"
                >
                  <Square className="h-4 w-4" />
                </button>
              </div>
            </div>

            {fullscreenError && (
              <div className="border-b border-amber-900/70 bg-amber-950/40 px-4 py-2 text-xs text-amber-200">
                {fullscreenError}
              </div>
            )}

            <div className={isImmersive ? "min-h-0 flex-1" : "h-[56vh] min-h-[420px]"}>
              <IOSTerminal
                key={terminalUrl || "tmux-local"}
                websocketUrl={terminalUrl || undefined}
                controlRef={terminalControlRef}
                onReady={(term) => {
                  if (!terminalUrl) {
                    term.write("tmux attach console ready.\r\n")
                    term.write("Refresh tmux list, choose a live tmux session, then attach.\r\n")
                  }
                  window.setTimeout(() => terminalControlRef.current?.focus(), 80)
                }}
                onConnectionChange={({ connected, connecting }) => {
                  setIsConnected(connected)
                  setIsConnecting(connecting)
                }}
                onTerminalMessage={(message) => {
                  if (typeof message === "object" && message && "type" in message && message.type === "exit") {
                    setActiveTarget("")
                  }
                }}
                initialMessage=""
                className="h-full"
              />
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
            <section className="rounded-md border border-neutral-800 bg-neutral-900 p-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-sm font-medium text-neutral-200">tmux Controls</h2>
                <span className="font-mono text-xs text-neutral-500">{activeTarget || "no target"}</span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {TMUX_KEYS.map(({ label, keys, icon: Icon }) => (
                  <button
                    key={label}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => sendTmuxKeys(keys)}
                    disabled={!terminalUrl}
                    className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-md border border-neutral-700 bg-neutral-950 px-2 py-2 text-xs text-neutral-300 transition hover:border-neutral-500 disabled:cursor-not-allowed disabled:text-neutral-600"
                    title={`Send tmux ${label}`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => sendCommand("clear")}
                  disabled={!terminalUrl}
                  className="rounded-md border border-neutral-700 px-3 py-2 text-xs text-neutral-300 transition hover:border-neutral-500 disabled:text-neutral-600"
                >
                  clear
                </button>
                <button
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => sendCommand("tmux display-message -p '#S:#I.#P'")}
                  disabled={!terminalUrl}
                  className="rounded-md border border-neutral-700 px-3 py-2 text-xs text-neutral-300 transition hover:border-neutral-500 disabled:text-neutral-600"
                >
                  current pane
                </button>
                <button
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => sendCommand("tmux list-windows")}
                  disabled={!terminalUrl}
                  className="rounded-md border border-neutral-700 px-3 py-2 text-xs text-neutral-300 transition hover:border-neutral-500 disabled:text-neutral-600"
                >
                  list windows
                </button>
              </div>
            </section>

            <section className="rounded-md border border-neutral-800 bg-neutral-900 p-4">
              <h2 className="text-sm font-medium text-neutral-200">Raw <code>tmux ls</code></h2>
              <pre className="mt-3 max-h-56 overflow-auto rounded-md bg-neutral-950 p-3 text-xs leading-relaxed text-neutral-400">
                {rawTmuxLs || "No tmux ls output yet."}
              </pre>
              <div className="mt-3 flex gap-2">
                <button
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => navigator.clipboard.writeText(rawTmuxLs)}
                  disabled={!rawTmuxLs}
                  className="rounded-md border border-neutral-700 p-2 text-neutral-300 transition hover:border-neutral-500 disabled:text-neutral-600"
                  aria-label="Copy tmux ls output"
                  title="Copy tmux ls output"
                >
                  <Clipboard className="h-4 w-4" />
                </button>
                <a
                  href={`${httpBase.replace(/\/$/, "")}/tmux-sessions`}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-md border border-neutral-700 p-2 text-neutral-300 transition hover:border-neutral-500"
                  aria-label="Open tmux sessions JSON"
                  title="Open tmux sessions JSON"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            </section>
          </div>
        </section>
      </main>
    </div>
  )
}
