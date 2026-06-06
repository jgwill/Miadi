"use client"

import { useState, useCallback, useEffect } from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import type { Terminal } from "@xterm/xterm"

// Dynamic import to avoid SSR issues with xterm
const IOSTerminal = dynamic(
  () => import("@/components/ios-terminal").then(mod => mod.IOSTerminal),
  { 
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-64 bg-neutral-950 rounded-lg">
        <div className="text-neutral-500 text-sm">Loading terminal...</div>
      </div>
    )
  }
)

export default function TerminalDemoPage() {
  const [terminal, setTerminal] = useState<Terminal | null>(null)
  const [wsUrl, setWsUrl] = useState("")
  const [isConnecting, setIsConnecting] = useState(false)
  const [commandHistory, setCommandHistory] = useState<string[]>([])
  const [isSecurePage, setIsSecurePage] = useState(false)
  const [urlPresets, setUrlPresets] = useState([
    { label: "Local", value: "ws://localhost:3001", note: "browser on Gaia" },
    { label: "Gaia Tailnet", value: "ws://gaia.tail3b11eb.ts.net:3001", note: "Tailnet devices" },
  ])

  useEffect(() => {
    const host = window.location.hostname
    const securePage = window.location.protocol === "https:"
    const presets = securePage && host ? [
      { label: "Secure page", value: `wss://${host}/terminal-ws`, note: "Tailscale Serve" },
      { label: "Local", value: "ws://localhost:3001", note: "browser on Gaia" },
      { label: "Gaia Tailnet", value: "ws://gaia.tail3b11eb.ts.net:3001", note: "raw Tailnet" },
    ] : [
      { label: "Local", value: "ws://localhost:3001", note: "browser on Gaia" },
      { label: "Gaia Tailnet", value: "ws://gaia.tail3b11eb.ts.net:3001", note: "Tailnet devices" },
    ]

    if (!securePage && host && host !== "localhost" && host !== "127.0.0.1") {
      presets.splice(1, 0, { label: "This host", value: `ws://${host}:3001`, note: "same host as page" })
    }

    setUrlPresets(presets)
    setIsSecurePage(securePage)
    setWsUrl(current => current || (
      securePage && host
        ? `wss://${host}/terminal-ws`
        : host && host !== "127.0.0.1"
          ? `ws://${host}:3001`
          : "ws://localhost:3001"
    ))
  }, [])

  const handleTerminalReady = useCallback((term: Terminal) => {
    setTerminal(term)
    
    // Demo mode - simple echo terminal with some commands
    let inputBuffer = ""
    const prompt = "\x1b[32m$\x1b[0m "
    
    term.write("Welcome to the iOS-compatible terminal demo.\r\n")
    term.write("Type 'help' for available commands.\r\n\r\n")
    term.write(prompt)

    term.onData((data) => {
      // Handle special keys
      if (data === "\r") {
        // Enter key
        term.write("\r\n")
        
        const cmd = inputBuffer.trim()
        if (cmd) {
          setCommandHistory(prev => [...prev.slice(-19), cmd])
          processCommand(term, cmd, prompt)
        } else {
          term.write(prompt)
        }
        inputBuffer = ""
      } else if (data === "\x7f" || data === "\b") {
        // Backspace
        if (inputBuffer.length > 0) {
          inputBuffer = inputBuffer.slice(0, -1)
          term.write("\b \b")
        }
      } else if (data === "\x03") {
        // Ctrl+C
        term.write("^C\r\n" + prompt)
        inputBuffer = ""
      } else if (data >= " " || data === "\t") {
        // Printable characters
        inputBuffer += data
        term.write(data)
      }
    })
  }, [])

  const processCommand = (term: Terminal, cmd: string, prompt: string) => {
    const args = cmd.split(/\s+/)
    const command = args[0].toLowerCase()

    switch (command) {
      case "help":
        term.write("\x1b[36mAvailable commands:\x1b[0m\r\n")
        term.write("  help     - Show this help message\r\n")
        term.write("  clear    - Clear the terminal\r\n")
        term.write("  echo     - Echo text back\r\n")
        term.write("  date     - Show current date/time\r\n")
        term.write("  info     - Show device info\r\n")
        term.write("  connect  - Connect to WebSocket PTY\r\n")
        term.write("  history  - Show command history\r\n")
        term.write("  colors   - Display color test\r\n")
        break

      case "clear":
        term.clear()
        break

      case "echo":
        term.write(args.slice(1).join(" ") + "\r\n")
        break

      case "date":
        term.write(new Date().toLocaleString() + "\r\n")
        break

      case "info":
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || 
          (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
        term.write("\x1b[36mDevice Information:\x1b[0m\r\n")
        term.write(`  Platform: ${navigator.platform}\r\n`)
        term.write(`  iOS Mode: ${isIOS ? "\x1b[32mYes\x1b[0m" : "No"}\r\n`)
        term.write(`  Touch Points: ${navigator.maxTouchPoints}\r\n`)
        term.write(`  Screen: ${window.innerWidth}x${window.innerHeight}\r\n`)
        if (window.visualViewport) {
          term.write(`  Viewport: ${Math.round(window.visualViewport.width)}x${Math.round(window.visualViewport.height)}\r\n`)
        }
        term.write(`  User Agent: ${navigator.userAgent.slice(0, 60)}...\r\n`)
        break

      case "connect":
        if (args[1]) {
          term.write(`\x1b[33mConnecting to ${args[1]}...\x1b[0m\r\n`)
          setWsUrl(args[1])
          setIsConnecting(true)
        } else {
          term.write("\x1b[31mUsage: connect ws://host:port/path\x1b[0m\r\n")
        }
        break

      case "history":
        term.write("\x1b[36mCommand history:\x1b[0m\r\n")
        commandHistory.forEach((c, i) => {
          term.write(`  ${i + 1}. ${c}\r\n`)
        })
        if (commandHistory.length === 0) {
          term.write("  (empty)\r\n")
        }
        break

      case "colors":
        term.write("\x1b[36mColor test:\x1b[0m\r\n")
        term.write("  \x1b[30m█\x1b[31m█\x1b[32m█\x1b[33m█\x1b[34m█\x1b[35m█\x1b[36m█\x1b[37m█\x1b[0m Normal\r\n")
        term.write("  \x1b[90m█\x1b[91m█\x1b[92m█\x1b[93m█\x1b[94m█\x1b[95m█\x1b[96m█\x1b[97m█\x1b[0m Bright\r\n")
        break

      default:
        term.write(`\x1b[31mCommand not found: ${command}\x1b[0m\r\n`)
        term.write("Type 'help' for available commands.\r\n")
    }

    term.write(prompt)
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-neutral-900/95 backdrop-blur border-b border-neutral-800">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link 
              href="/docs/miadi-agent/terminal-ios"
              className="p-2 -ml-2 rounded-lg hover:bg-neutral-800 active:scale-95 transition-all"
              aria-label="Back to docs"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <div>
              <h1 className="text-lg font-semibold">Terminal Demo</h1>
              <p className="text-xs text-neutral-500">iOS-compatible xterm.js</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-1 text-xs bg-blue-900/50 text-blue-300 rounded">Interactive</span>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        {/* Instructions */}
        <section className="mb-6 p-4 bg-neutral-900 rounded-lg border border-neutral-800">
          <h2 className="text-sm font-medium text-neutral-300 mb-2">Testing Instructions</h2>
          <ul className="text-xs text-neutral-500 space-y-1">
            <li>1. Tap the terminal area to activate keyboard on iOS</li>
            <li>2. Type <code className="px-1 bg-neutral-800 rounded">info</code> to see device detection</li>
            <li>3. Type <code className="px-1 bg-neutral-800 rounded">colors</code> to test ANSI rendering</li>
            <li>4. Use the Paste button to test clipboard integration</li>
            <li>5. Rotate device to test viewport resize handling</li>
          </ul>
        </section>

        {/* Terminal */}
        <section className="rounded-lg overflow-hidden border border-neutral-800">
          <IOSTerminal
            websocketUrl={isConnecting ? wsUrl : undefined}
            className="h-[400px] md:h-[500px]"
            onReady={handleTerminalReady}
            initialMessage=""
          />
        </section>

        {/* WebSocket connection form */}
        <section className="mt-6 p-4 bg-neutral-900 rounded-lg border border-neutral-800">
          <h2 className="text-sm font-medium text-neutral-300 mb-3">Connect to PTY Server</h2>
          <div className="mb-3 flex flex-wrap gap-2">
            {urlPresets.map((preset) => (
              <button
                key={preset.value}
                onClick={() => {
                  setWsUrl(preset.value)
                  setIsConnecting(false)
                }}
                className={`px-3 py-2 rounded-lg border text-left transition-colors active:scale-95 ${
                  wsUrl === preset.value
                    ? "border-green-500 bg-green-950/40 text-green-200"
                    : "border-neutral-700 bg-neutral-800 text-neutral-300 hover:border-neutral-500"
                }`}
              >
                <span className="block text-xs font-medium">{preset.label}</span>
                <span className="block text-[10px] text-neutral-500">{preset.note}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={wsUrl}
              onChange={(e) => setWsUrl(e.target.value)}
              placeholder="ws://localhost:3001"
              className="flex-1 px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-green-500/50"
            />
            <button
              onClick={() => {
                if (wsUrl) {
                  setIsConnecting(true)
                  // Force re-mount of terminal with new URL
                  setIsConnecting(false)
                  setTimeout(() => setIsConnecting(true), 100)
                }
              }}
              disabled={!wsUrl}
              className="px-4 py-2 bg-green-600 hover:bg-green-500 disabled:bg-neutral-700 disabled:text-neutral-500 text-white text-sm font-medium rounded-lg transition-colors"
            >
              Connect
            </button>
          </div>
          {isSecurePage ? (
            <p className="mt-2 text-xs text-amber-300">
              This page is loaded over HTTPS. Use the WSS preset; browsers block raw ws:// from secure pages.
            </p>
          ) : (
            <p className="mt-2 text-xs text-neutral-500">
              Local works on Gaia. Tailnet works from devices that can reach gaia.tail3b11eb.ts.net.
            </p>
          )}
        </section>

        {/* Server setup instructions */}
        <section className="mt-6 p-4 bg-amber-950/30 rounded-lg border border-amber-900/50">
          <h2 className="text-sm font-medium text-amber-300 mb-3">Local PTY Server Setup</h2>
          <p className="text-xs text-neutral-400 mb-3">
            To connect to a real shell, run the terminal server on your local machine:
          </p>
          <div className="space-y-2">
            <div className="p-2 bg-neutral-900 rounded font-mono text-xs overflow-x-auto">
              <div className="text-neutral-500"># Install dependencies</div>
              <div className="text-green-400">pnpm terminal:deps</div>
            </div>
            <div className="p-2 bg-neutral-900 rounded font-mono text-xs overflow-x-auto">
              <div className="text-neutral-500"># Start locally, or use terminal:server:lan for phone testing</div>
              <div className="text-green-400">pnpm terminal:server</div>
            </div>
            <div className="p-2 bg-neutral-900 rounded font-mono text-xs overflow-x-auto">
              <div className="text-neutral-500"># Then connect with URL:</div>
              <div className="text-cyan-400">ws://127.0.0.1:3001</div>
            </div>
          </div>
          <p className="mt-3 text-xs text-neutral-500">
            For mobile device testing, run LAN mode and replace 127.0.0.1 with your machine&apos;s local IP address.
          </p>
        </section>

        {/* Feature checklist */}
        <section className="mt-6 p-4 bg-neutral-900 rounded-lg border border-neutral-800">
          <h2 className="text-sm font-medium text-neutral-300 mb-3">iOS Compatibility Features</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              { label: "DOM renderer (no canvas)", implemented: true },
              { label: "Hidden textarea keyboard proxy", implemented: true },
              { label: "visualViewport resize handling", implemented: true },
              { label: "100dvh + safe-area-inset CSS", implemented: true },
              { label: "Touch-based paste button", implemented: true },
              { label: "Keyboard active indicator", implemented: true },
              { label: "Tap-to-focus hint", implemented: true },
              { label: "WebSocket PTY support", implemented: true },
            ].map((feature) => (
              <div key={feature.label} className="flex items-center gap-2 text-xs">
                <span className={feature.implemented ? "text-green-400" : "text-neutral-600"}>
                  {feature.implemented ? "✓" : "○"}
                </span>
                <span className={feature.implemented ? "text-neutral-300" : "text-neutral-500"}>
                  {feature.label}
                </span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
