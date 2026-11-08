const { timingSafeEqual } = require('node:crypto')

// Browser clients need an authenticated gateway that supplies the bearer header.
// Never put this long-lived operator token in a URL or browser bundle. #657
function terminalAuth(env = process.env, tmux = false) {
  const token = ((tmux ? env.TMUX_TERMINAL_AUTH_TOKEN : '') || env.TERMINAL_AUTH_TOKEN || '').trim()
  if (token.length < 32) throw new Error('A terminal auth token of at least 32 characters is required')
  const origins = (env.TERMINAL_ALLOWED_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean)
  const expected = Buffer.from(token)
  return function authorized(req) {
    if (req.headers.origin !== undefined && !origins.includes(req.headers.origin)) return false
    const header = req.headers.authorization || ''
    const presented = Buffer.from(header.startsWith('Bearer ') ? header.slice(7) : '')
    return presented.length === expected.length && timingSafeEqual(presented, expected)
  }
}

module.exports = { terminalAuth }
