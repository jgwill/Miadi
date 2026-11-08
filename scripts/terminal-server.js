#!/usr/bin/env node
/**
 * Miadi Terminal PTY Server
 * 
 * This standalone WebSocket server provides PTY (pseudo-terminal) access
 * for the iOS-compatible terminal component.
 * 
 * Prerequisites (run as root/sudo):
 *   npm install -g node-pty ws
 *   # Or for local project:
 *   npm install node-pty ws
 * 
 * Usage:
 *   node scripts/terminal-server.js [port]
 *   # Default: 127.0.0.1:3001
 *   # LAN demo: TERMINAL_HOST=0.0.0.0 node scripts/terminal-server.js
 * 
 * Connect from client:
 *   websocketUrl="ws://localhost:3001"
 */

const PORT = parseInt(process.argv[2] || process.env.TERMINAL_PORT || '3001', 10)
const HOST = process.env.TERMINAL_HOST || '127.0.0.1'
const authorized = require('./lib/terminal-auth.cjs').terminalAuth()

let pty, WebSocket

try {
  pty = require('node-pty')
} catch {
  console.error('ERROR: node-pty not installed.')
  console.error('Install with: npm install node-pty')
  console.error('')
  console.error('On macOS/Linux, you may need build tools:')
  console.error('  macOS: xcode-select --install')
  console.error('  Ubuntu: sudo apt install build-essential python3')
  console.error('  Alpine: apk add python3 make g++')
  process.exit(1)
}

try {
  WebSocket = require('ws')
} catch {
  console.error('ERROR: ws not installed.')
  console.error('Install with: npm install ws')
  process.exit(1)
}

const wss = new WebSocket.Server({ host: HOST, port: PORT, verifyClient: ({ req }) => authorized(req) })

console.log(`[Terminal Server] Listening on ws://${HOST}:${PORT}`)
if (HOST === '0.0.0.0' || HOST === '::') {
  console.log('[Terminal Server] LAN mode exposes a shell to reachable clients. Use only on trusted networks.')
}
console.log(`[Terminal Server] Press Ctrl+C to stop`)

wss.on('connection', (ws) => {
  console.log('[Terminal Server] Client connected')
  
  // Spawn shell
  const shell = process.env.SHELL || '/bin/bash'
  const ptyProcess = pty.spawn(shell, [], {
    name: 'xterm-256color',
    cols: 80,
    rows: 24,
    cwd: process.env.HOME || '/tmp',
    env: {
      ...process.env,
      TERM: 'xterm-256color',
      COLORTERM: 'truecolor',
    },
  })

  console.log(`[Terminal Server] Spawned ${shell} (PID: ${ptyProcess.pid})`)

  // PTY -> WebSocket
  ptyProcess.onData((data) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'output', data }))
    }
  })

  ptyProcess.onExit(({ exitCode }) => {
    console.log(`[Terminal Server] PTY exited with code ${exitCode}`)
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'exit', code: exitCode }))
      ws.close()
    }
  })

  // WebSocket -> PTY
  ws.on('message', (message) => {
    try {
      const msg = JSON.parse(message.toString())
      
      switch (msg.type) {
        case 'input':
          ptyProcess.write(msg.data)
          break
        case 'resize':
          if (msg.cols && msg.rows) {
            ptyProcess.resize(msg.cols, msg.rows)
          }
          break
        default:
          console.log(`[Terminal Server] Unknown message type: ${msg.type}`)
      }
    } catch (err) {
      // Raw input fallback
      ptyProcess.write(message.toString())
    }
  })

  ws.on('close', () => {
    console.log('[Terminal Server] Client disconnected')
    ptyProcess.kill()
  })

  ws.on('error', (err) => {
    console.error('[Terminal Server] WebSocket error:', err.message)
    ptyProcess.kill()
  })
})

wss.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`ERROR: ${HOST}:${PORT} is already in use.`)
    console.error(`Try: node scripts/terminal-server.js ${PORT + 1}`)
  } else {
    console.error('Server error:', err.message)
  }
  process.exit(1)
})

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n[Terminal Server] Shutting down...')
  wss.close()
  process.exit(0)
})

process.on('SIGTERM', () => {
  wss.close()
  process.exit(0)
})
