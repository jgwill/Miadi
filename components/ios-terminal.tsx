"use client"

import { useEffect, useRef, useState, useCallback, type MutableRefObject } from "react"
import { Terminal } from "@xterm/xterm"
import { FitAddon } from "@xterm/addon-fit"
import { WebLinksAddon } from "@xterm/addon-web-links"
import "@xterm/xterm/css/xterm.css"

export interface IOSTerminalHandle {
  send: (data: string) => boolean
  clear: () => void
  focus: () => void
  disconnect: () => void
  fit: () => void
}

interface IOSTerminalConnectionState {
  connected: boolean
  connecting: boolean
  url?: string
}

interface IOSTerminalProps {
  websocketUrl?: string
  className?: string
  onReady?: (terminal: Terminal) => void
  initialMessage?: string
  controlRef?: MutableRefObject<IOSTerminalHandle | null>
  onConnectionChange?: (state: IOSTerminalConnectionState) => void
  onTerminalMessage?: (message: unknown) => void
  capturePageKeys?: boolean
}

const BROWSER_KEY_DEFAULTS = new Set([
  " ",
  "Spacebar",
  "Tab",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "PageUp",
  "PageDown",
  "Home",
  "End",
])

function shouldHandleTerminalKey(event: KeyboardEvent) {
  if (event.type !== "keydown") return false
  if (event.altKey || event.metaKey) return false

  return event.key === "Backspace" || BROWSER_KEY_DEFAULTS.has(event.key)
}

function shouldPreventBrowserDefault(event: KeyboardEvent) {
  if (!shouldHandleTerminalKey(event)) return false

  return event.key !== "Backspace"
}

function terminalKeyData(event: KeyboardEvent) {
  switch (event.key) {
    case "Backspace":
      return "\x7f"
    case "Enter":
      return "\r"
    case "Tab":
      return "\t"
    case "Escape":
      return "\x1b"
    case "ArrowUp":
      return "\x1b[A"
    case "ArrowDown":
      return "\x1b[B"
    case "ArrowRight":
      return "\x1b[C"
    case "ArrowLeft":
      return "\x1b[D"
    default:
      return null
  }
}

/**
 * iOS-Compatible Terminal Component
 * 
 * Implements all fixes from the xterm.js iOS compatibility spec:
 * 1. DOM renderer fallback (canvas disabled for iOS)
 * 2. Hidden textarea keyboard proxy
 * 3. visualViewport resize handling
 * 4. CSS viewport fixes (100dvh)
 * 5. Touch-based paste support
 */
export function IOSTerminal({ 
  websocketUrl, 
  className = "",
  onReady,
  initialMessage = "iOS-compatible terminal ready.\r\n",
  controlRef,
  onConnectionChange,
  onTerminalMessage,
  capturePageKeys = true,
}: IOSTerminalProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const terminalRef = useRef<Terminal | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)
  const wsRef = useRef<WebSocket | null>(null)
  const hiddenInputRef = useRef<HTMLTextAreaElement | null>(null)
  const onReadyRef = useRef(onReady)
  const onConnectionChangeRef = useRef(onConnectionChange)
  const onTerminalMessageRef = useRef(onTerminalMessage)
  const capturePageKeysRef = useRef(capturePageKeys)
  
  const [isConnected, setIsConnected] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isFocused, setIsFocused] = useState(false)

  useEffect(() => {
    onReadyRef.current = onReady
  }, [onReady])

  useEffect(() => {
    onConnectionChangeRef.current = onConnectionChange
  }, [onConnectionChange])

  useEffect(() => {
    onTerminalMessageRef.current = onTerminalMessage
  }, [onTerminalMessage])

  useEffect(() => {
    capturePageKeysRef.current = capturePageKeys
  }, [capturePageKeys])

  // Detect iOS
  useEffect(() => {
    const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || 
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
    setIsIOS(iOS)
  }, [])

  // Focus the hidden input to trigger iOS keyboard
  const focusTerminal = useCallback(() => {
    if (isIOS && hiddenInputRef.current) {
      hiddenInputRef.current.focus()
      setIsFocused(true)
    } else if (terminalRef.current) {
      terminalRef.current.focus()
      setIsFocused(true)
    }
  }, [isIOS])

  const sendToTerminal = useCallback((data: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "input", data }))
      return true
    }

    terminalRef.current?.write(data)
    return false
  }, [])

  const disconnectTerminal = useCallback(() => {
    wsRef.current?.close()
  }, [])

  useEffect(() => {
    if (!controlRef) return

    controlRef.current = {
      send: sendToTerminal,
      clear: () => terminalRef.current?.clear(),
      focus: focusTerminal,
      disconnect: disconnectTerminal,
      fit: () => fitAddonRef.current?.fit(),
    }

    return () => {
      controlRef.current = null
    }
  }, [controlRef, disconnectTerminal, focusTerminal, sendToTerminal])

  // Handle paste from clipboard (iOS touch-based)
  const handlePaste = useCallback(async () => {
    if (!terminalRef.current) return
    try {
      const text = await navigator.clipboard.readText()
      if (text) {
        sendToTerminal(text)
        focusTerminal()
      }
    } catch {
      // Clipboard access denied - show paste prompt
      terminalRef.current.write("\r\n[Paste: Tap and hold to paste]\r\n")
    }
  }, [focusTerminal, sendToTerminal])

  // Initialize terminal
  useEffect(() => {
    if (!containerRef.current) return

    // Terminal options - DOM renderer for iOS (no canvas addon loaded)
    const terminal = new Terminal({
      cursorBlink: true,
      cursorStyle: "block",
      fontSize: isIOS ? 14 : 13,
      fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
      theme: {
        background: "#0a0a0a",
        foreground: "#e5e5e5",
        cursor: "#22c55e",
        cursorAccent: "#0a0a0a",
        selectionBackground: "rgba(34, 197, 94, 0.3)",
        black: "#0a0a0a",
        red: "#ef4444",
        green: "#22c55e",
        yellow: "#eab308",
        blue: "#3b82f6",
        magenta: "#a855f7",
        cyan: "#06b6d4",
        white: "#e5e5e5",
        brightBlack: "#525252",
        brightRed: "#f87171",
        brightGreen: "#4ade80",
        brightYellow: "#facc15",
        brightBlue: "#60a5fa",
        brightMagenta: "#c084fc",
        brightCyan: "#22d3ee",
        brightWhite: "#ffffff",
      },
      allowProposedApi: true,
      scrollback: 1000,
      convertEol: true,
    })

    const fitAddon = new FitAddon()
    const webLinksAddon = new WebLinksAddon()

    terminal.loadAddon(fitAddon)
    terminal.loadAddon(webLinksAddon)

    terminal.open(containerRef.current)
    terminal.attachCustomKeyEventHandler((event) => {
      if (capturePageKeysRef.current && shouldHandleTerminalKey(event)) {
        if (shouldPreventBrowserDefault(event)) {
          event.preventDefault()
        }
        event.stopPropagation()
      }

      return true
    })
    
    // Initial fit
    requestAnimationFrame(() => {
      fitAddon.fit()
    })

    terminalRef.current = terminal
    fitAddonRef.current = fitAddon

    const terminalTextArea = terminal.textarea
    const handleFocus = () => setIsFocused(true)
    const handleBlur = () => setIsFocused(false)
    terminalTextArea?.addEventListener("focus", handleFocus)
    terminalTextArea?.addEventListener("blur", handleBlur)

    // Write initial message
    terminal.write(initialMessage)

    // Notify parent
    onReadyRef.current?.(terminal)

    // Cleanup
    return () => {
      terminalTextArea?.removeEventListener("focus", handleFocus)
      terminalTextArea?.removeEventListener("blur", handleBlur)
      terminal.dispose()
      terminalRef.current = null
      fitAddonRef.current = null
    }
  }, [initialMessage, isIOS])

  // iOS keyboard proxy - hidden textarea
  useEffect(() => {
    if (!isIOS || !terminalRef.current) return

    const handleHiddenBeforeInput = (event: InputEvent) => {
      if (event.inputType !== "deleteContentBackward") return

      event.preventDefault()
      sendToTerminal("\x7f")
    }

    const handleHiddenInput = (e: Event) => {
      const target = e.target as HTMLTextAreaElement
      const value = target.value
      if (value && terminalRef.current) {
        sendToTerminal(value)
        target.value = ""
      }
    }

    const handleHiddenKeyDown = (event: KeyboardEvent) => {
      const data = terminalKeyData(event)
      if (!data) return

      event.preventDefault()
      event.stopPropagation()
      sendToTerminal(data)
    }

    const input = hiddenInputRef.current
    if (input) {
      input.addEventListener("beforeinput", handleHiddenBeforeInput)
      input.addEventListener("input", handleHiddenInput)
      input.addEventListener("keydown", handleHiddenKeyDown)
      return () => {
        input.removeEventListener("beforeinput", handleHiddenBeforeInput)
        input.removeEventListener("input", handleHiddenInput)
        input.removeEventListener("keydown", handleHiddenKeyDown)
      }
    }
  }, [isIOS, sendToTerminal])

  // Handle resize with visualViewport API (iOS keyboard handling)
  useEffect(() => {
    const handleResize = () => {
      requestAnimationFrame(() => {
        fitAddonRef.current?.fit()
      })
    }

    // Standard resize
    window.addEventListener("resize", handleResize)

    // iOS visualViewport API for keyboard resize
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", handleResize)
      window.visualViewport.addEventListener("scroll", handleResize)
    }

    return () => {
      window.removeEventListener("resize", handleResize)
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", handleResize)
        window.visualViewport.removeEventListener("scroll", handleResize)
      }
    }
  }, [])

  // WebSocket connection for PTY
  useEffect(() => {
    if (!websocketUrl || !terminalRef.current) return

    const ws = new WebSocket(websocketUrl)
    wsRef.current = ws
    onConnectionChangeRef.current?.({ connected: false, connecting: true, url: websocketUrl })

    ws.onopen = () => {
      setIsConnected(true)
      setError(null)
      onConnectionChangeRef.current?.({ connected: true, connecting: false, url: websocketUrl })
      terminalRef.current?.write("\r\n\x1b[32mConnected to terminal.\x1b[0m\r\n")
      requestAnimationFrame(() => {
        fitAddonRef.current?.fit()
        focusTerminal()
      })
      
      // Send initial resize
      if (terminalRef.current) {
        ws.send(JSON.stringify({
          type: "resize",
          cols: terminalRef.current.cols,
          rows: terminalRef.current.rows,
        }))
      }
    }

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data)
        onTerminalMessageRef.current?.(msg)
        if (msg.type === "output" && terminalRef.current) {
          terminalRef.current.write(msg.data)
        }
      } catch {
        // Raw data fallback
        terminalRef.current?.write(event.data)
      }
    }

    ws.onerror = () => {
      setError("WebSocket connection error")
      onConnectionChangeRef.current?.({ connected: false, connecting: false, url: websocketUrl })
    }

    ws.onclose = () => {
      setIsConnected(false)
      onConnectionChangeRef.current?.({ connected: false, connecting: false, url: websocketUrl })
      terminalRef.current?.write("\r\n\x1b[31mDisconnected.\x1b[0m\r\n")
    }

    // Forward terminal input to WebSocket
    const inputDisposable = terminalRef.current.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "input", data }))
      }
    })

    // Forward resize events
    const resizeDisposable = terminalRef.current.onResize(({ cols, rows }) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "resize", cols, rows }))
      }
    })

    return () => {
      inputDisposable.dispose()
      resizeDisposable.dispose()
      ws.close()
      wsRef.current = null
    }
  }, [focusTerminal, websocketUrl])

  return (
    <div 
      ref={rootRef}
      className={`relative flex flex-col bg-neutral-950 ${className}`}
      onKeyDownCapture={(event) => {
        if (!capturePageKeys || !shouldHandleTerminalKey(event.nativeEvent)) return
        const target = event.target as HTMLElement | null
        const terminalTextArea = terminalRef.current?.textarea

        if (target && terminalTextArea && target !== terminalTextArea && rootRef.current?.contains(target)) {
          if (shouldPreventBrowserDefault(event.nativeEvent)) {
            event.preventDefault()
          }
          event.stopPropagation()
          focusTerminal()
        }
      }}
      style={{ 
        height: "100%",
        // iOS viewport fix
        minHeight: isIOS ? "calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom))" : undefined,
      }}
    >
      {/* Status bar */}
      <div className="flex items-center justify-between px-3 py-2 bg-neutral-900 border-b border-neutral-800">
        <div className="flex items-center gap-2">
          <div className={`w-2 h-2 rounded-full ${isConnected ? "bg-green-500" : websocketUrl ? "bg-yellow-500 animate-pulse" : "bg-neutral-600"}`} />
          <span className="text-xs text-neutral-400 font-mono">
            {isConnected ? "Connected" : websocketUrl ? "Connecting..." : "Local"}
          </span>
          {isIOS && (
            <span className="text-xs text-blue-400 font-mono ml-2">iOS</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isFocused && (
            <span className="text-xs text-green-400 font-mono">Keyboard active</span>
          )}
          <button
            onMouseDown={(event) => event.preventDefault()}
            onClick={handlePaste}
            className="px-2 py-1 text-xs bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded transition-colors"
            aria-label="Paste from clipboard"
          >
            Paste
          </button>
        </div>
      </div>

      {/* Error display */}
      {error && (
        <div className="px-3 py-2 bg-red-950/50 border-b border-red-900 text-red-400 text-xs">
          {error}
        </div>
      )}

      {/* Terminal container */}
      <div 
        ref={containerRef}
        onPointerDown={focusTerminal}
        onClick={focusTerminal}
        className="flex-1 p-2 overflow-hidden cursor-text"
        style={{
          // Prevent iOS bounce scroll
          overscrollBehavior: "none",
          WebkitOverflowScrolling: "touch",
        }}
      />

      {/* iOS hidden keyboard proxy */}
      {isIOS && (
        <textarea
          ref={hiddenInputRef}
          className="absolute -top-[9999px] left-0 w-px h-px opacity-0"
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          aria-label="Terminal input"
        />
      )}

      {/* iOS tap-to-focus hint */}
      {isIOS && !isFocused && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-3 py-1.5 bg-neutral-800/90 rounded-full text-xs text-neutral-400 pointer-events-none">
          Tap terminal to type
        </div>
      )}
    </div>
  )
}

export default IOSTerminal
