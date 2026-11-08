#!/usr/bin/env node
/**
 * Miadi tmux attach terminal server
 *
 * Lists live tmux sessions for the browser UI and attaches a chosen session
 * through node-pty + WebSocket. This server never launches a normal shell.
 *
 * Usage:
 *   pnpm terminal:tmux
 *   TMUX_TERMINAL_USERS=mia,jgi pnpm terminal:tmux
 *   TMUX_TERMINAL_HOST=0.0.0.0 pnpm terminal:tmux
 */

const http = require('http')
const { execFile } = require('child_process')
const os = require('os')
const authorized = require('./lib/terminal-auth.cjs').terminalAuth(process.env, true)

const PORT = parseInt(process.argv[2] || process.env.TMUX_TERMINAL_PORT || '3002', 10)
const HOST = process.env.TMUX_TERMINAL_HOST || process.env.TERMINAL_HOST || '127.0.0.1'
const TMUX_BIN = process.env.TMUX_BIN || 'tmux'
const CORS_ORIGIN = process.env.TMUX_TERMINAL_ORIGIN || 'null'
const CURRENT_USER = os.userInfo().username
const ALLOWED_USERS = (process.env.TMUX_TERMINAL_USERS || CURRENT_USER)
  .split(',')
  .map((user) => user.trim())
  .filter(Boolean)
const DEFAULT_ATTACH_FLAGS = (process.env.TMUX_TERMINAL_ATTACH_FLAGS || '')
  .split(',')
  .map((flag) => flag.trim())
  .filter(Boolean)
const TMUX_FORMAT = [
  '#{session_id}',
  '#{session_name}',
  '#{session_windows}',
  '#{session_attached}',
  '#{session_created}',
  '#{session_activity}',
].join('\t')

let pty, WebSocket

try {
  pty = require('node-pty')
} catch {
  console.error('ERROR: node-pty not installed.')
  console.error('Install with: npm install node-pty')
  process.exit(1)
}

try {
  WebSocket = require('ws')
} catch {
  console.error('ERROR: ws not installed.')
  console.error('Install with: npm install ws')
  process.exit(1)
}

function tmuxBaseArgs() {
  const args = []

  if (process.env.TMUX_SOCKET_PATH) {
    args.push('-S', process.env.TMUX_SOCKET_PATH)
  } else if (process.env.TMUX_SOCKET_NAME) {
    args.push('-L', process.env.TMUX_SOCKET_NAME)
  }

  return args
}

function commandForUser(user, args) {
  if (user === CURRENT_USER) {
    return {
      command: TMUX_BIN,
      args: [...tmuxBaseArgs(), ...args],
    }
  }

  return {
    command: 'sudo',
    args: ['-n', '-H', '-u', user, TMUX_BIN, ...tmuxBaseArgs(), ...args],
  }
}

function runTmux(args, options = {}) {
  const user = options.user || CURRENT_USER
  const command = commandForUser(user, args)

  return new Promise((resolve, reject) => {
    execFile(command.command, command.args, {
      timeout: options.timeout || 5000,
      env: process.env,
    }, (error, stdout, stderr) => {
      if (error) {
        error.stdout = stdout
        error.stderr = stderr
        reject(error)
        return
      }

      resolve({ stdout, stderr })
    })
  })
}

function ptyEnvironment() {
  const env = {
    ...process.env,
    TERM: 'xterm-256color',
    COLORTERM: 'truecolor',
  }

  delete env.TMUX
  delete env.TMUX_PANE

  return env
}

function isNoTmuxServerError(error) {
  const message = `${error?.message || ''}\n${error?.stderr || ''}`.toLowerCase()
  return message.includes('no server running') || message.includes('failed to connect to server')
}

function parseSessionRows(user, formattedOutput, rawOutput) {
  const rawLinesByName = new Map(
    rawOutput
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => [line.slice(0, line.indexOf(':')), line])
      .filter(([name]) => name)
  )

  return formattedOutput
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const [id, name, windows, attached, created, activity] = line.split('\t')

      return {
        user,
        id,
        name,
        target: `${user}:${id}`,
        attachTarget: id,
        windows: Number(windows || 0),
        attached: Number(attached || 0),
        created: Number(created || 0),
        activity: Number(activity || 0),
        raw: rawLinesByName.get(name) || '',
      }
    })
}

async function listTmuxSessionsForUser(user) {
  let rawOutput = ''

  try {
    const raw = await runTmux(['ls'], { user })
    rawOutput = raw.stdout
  } catch (error) {
    if (isNoTmuxServerError(error)) {
      return {
        command: user === CURRENT_USER ? 'tmux ls' : `sudo -n -H -u ${user} tmux ls`,
        raw: '',
        tmuxSessions: [],
        warning: `No tmux server is running for ${user}.`,
      }
    }

    return {
      command: user === CURRENT_USER ? 'tmux ls' : `sudo -n -H -u ${user} tmux ls`,
      raw: '',
      tmuxSessions: [],
      warning: `Unable to list tmux sessions for ${user}: ${error.stderr || error.message}`,
    }
  }

  const formatted = await runTmux(['list-sessions', '-F', TMUX_FORMAT], { user })

  return {
    command: user === CURRENT_USER ? 'tmux ls' : `sudo -n -H -u ${user} tmux ls`,
    raw: rawOutput,
    tmuxSessions: parseSessionRows(user, formatted.stdout, rawOutput),
  }
}

async function listTmuxSessions() {
  const results = await Promise.all(ALLOWED_USERS.map((user) => listTmuxSessionsForUser(user)))
  const tmuxSessions = results.flatMap((result) => result.tmuxSessions)
  const warnings = results.map((result) => result.warning).filter(Boolean)
  const raw = results
    .map((result) => [`# ${result.command}`, result.raw || result.warning || ''].join('\n'))
    .join('\n')

  return {
    command: results.map((result) => result.command).join(' && '),
    users: ALLOWED_USERS,
    raw,
    tmuxSessions,
    warnings,
    warning: warnings.join(' '),
  }
}

async function resolveTmuxSessionTarget(target) {
  const { tmuxSessions } = await listTmuxSessions()
  const match = tmuxSessions.find((session) => {
    return session.target === target ||
      session.id === target ||
      session.name === target ||
      `${session.user}:${session.name}` === target ||
      `${session.user}:${session.id}` === target
  })

  if (!match) {
    throw new Error(`Unknown tmux session: ${target}`)
  }

  return match
}

function attachCommandForSession(session) {
  const args = [
    'attach-session',
    ...DEFAULT_ATTACH_FLAGS.flatMap((flag) => ['-f', flag]),
    '-t',
    session.attachTarget || session.id,
  ]

  return commandForUser(session.user, args)
}

function writeJson(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': CORS_ORIGIN,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
  })
  res.end(JSON.stringify(body, null, 2))
}

function writeText(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Access-Control-Allow-Origin': CORS_ORIGIN,
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || `${HOST}:${PORT}`}`)

  if (req.method === 'OPTIONS') {
    writeText(res, 204, '')
    return
  }

  if (req.method === 'GET' && url.pathname === '/health') {
    writeJson(res, 200, { ok: true, mode: 'tmux-attach' })
    return
  }

  if (!authorized(req)) {
    writeJson(res, 401, { error: 'Unauthorized' })
    return
  }

  if (req.method === 'GET' && url.pathname === '/tmux-sessions') {
    try {
      const tmuxList = await listTmuxSessions()
      writeJson(res, 200, {
        ...tmuxList,
        refreshedAt: new Date().toISOString(),
      })
    } catch (error) {
      writeJson(res, 500, {
        error: 'Unable to list tmux sessions',
        detail: error.stderr || error.message,
      })
    }
    return
  }

  writeText(res, 200, [
    'Miadi tmux terminal server',
    '',
    'GET /tmux-sessions',
    'WS  /tmux-terminal?target=<user>:<tmux-session-id-or-name>',
    '',
  ].join('\n'))
})

const wss = new WebSocket.Server({ noServer: true })

server.on('upgrade', (req, socket, head) => {
  if (!authorized(req)) {
    socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n')
    socket.destroy()
    return
  }
  const url = new URL(req.url || '/', `http://${req.headers.host || `${HOST}:${PORT}`}`)

  if (url.pathname !== '/tmux-terminal') {
    socket.write('HTTP/1.1 404 Not Found\r\n\r\n')
    socket.destroy()
    return
  }

  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit('connection', ws, req)
  })
})

wss.on('connection', async (ws, req) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || `${HOST}:${PORT}`}`)
  const requestedTarget = url.searchParams.get('target') || ''

  if (!requestedTarget) {
    ws.send(JSON.stringify({ type: 'output', data: '\r\nNo tmux session was selected.\r\n' }))
    ws.close()
    return
  }

  let session
  try {
    session = await resolveTmuxSessionTarget(requestedTarget)
  } catch (error) {
    ws.send(JSON.stringify({ type: 'output', data: `\r\n${error.message}\r\n` }))
    ws.close()
    return
  }

  console.log(`[tmux terminal] Attaching ${session.target}`)

  const attachCommand = attachCommandForSession(session)
  const ptyProcess = pty.spawn(attachCommand.command, attachCommand.args, {
    name: 'xterm-256color',
    cols: 80,
    rows: 24,
    cwd: session.user === CURRENT_USER ? process.env.HOME || '/tmp' : '/tmp',
    env: ptyEnvironment(),
  })

  ptyProcess.onData((data) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'output', data }))
    }
  })

  ptyProcess.onExit(({ exitCode }) => {
    console.log(`[tmux terminal] Detached ${session.target} with code ${exitCode}`)
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'exit', code: exitCode }))
      ws.close()
    }
  })

  ws.on('message', (message) => {
    try {
      const msg = JSON.parse(message.toString())

      switch (msg.type) {
        case 'input':
          ptyProcess.write(String(msg.data || ''))
          break
        case 'resize':
          if (msg.cols && msg.rows) {
            ptyProcess.resize(msg.cols, msg.rows)
          }
          break
        default:
          console.log(`[tmux terminal] Unknown message type: ${msg.type}`)
      }
    } catch {
      ptyProcess.write(message.toString())
    }
  })

  ws.on('close', () => {
    ptyProcess.kill()
  })

  ws.on('error', (error) => {
    console.error('[tmux terminal] WebSocket error:', error.message)
    ptyProcess.kill()
  })
})

server.listen(PORT, HOST, () => {
  console.log(`[tmux terminal] Listening on http://${HOST}:${PORT}`)
  console.log(`[tmux terminal] Session list: http://${HOST}:${PORT}/tmux-sessions`)
  console.log(`[tmux terminal] Attach path: ws://${HOST}:${PORT}/tmux-terminal?target=<user>:<id>`)
  console.log(`[tmux terminal] Users: ${ALLOWED_USERS.join(', ')}`)
  if (HOST === '0.0.0.0' || HOST === '::') {
    console.log('[tmux terminal] LAN mode exposes tmux sessions to reachable clients. Use only on trusted networks.')
  }
})

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`ERROR: ${HOST}:${PORT} is already in use.`)
    console.error(`Try: TMUX_TERMINAL_PORT=${PORT + 1} pnpm terminal:tmux`)
  } else {
    console.error('Server error:', error.message)
  }
  process.exit(1)
})

function shutdown() {
  console.log('\n[tmux terminal] Shutting down...')
  wss.close()
  server.close(() => process.exit(0))
}

process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
