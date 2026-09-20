import { timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';

/** Operator-only HTTP transport; portal credentials are never ingress tokens. */
export function httpSecurity(env: NodeJS.ProcessEnv = process.env): {
  host: string; origins: string[]; authenticate: RequestHandler;
} {
  const token = env.MCP_AUTH_TOKEN?.trim();
  if (!token || token.length < 32) throw new Error('MCP_AUTH_TOKEN must contain at least 32 characters');
  const origins = (env.MCP_ALLOWED_ORIGINS ?? 'https://claude.ai,https://api.claude.ai,https://app.claude.ai')
    .split(',').map(origin => origin.trim()).filter(Boolean);
  const expected = Buffer.from(token);
  return {
    host: env.MCP_HOST?.trim() || '127.0.0.1',
    origins,
    authenticate(req, res, next) {
      const origin = req.headers.origin;
      if (origin !== undefined && !origins.includes(origin)) {
        res.status(403).json({ error: 'Origin not allowed' });
        return;
      }
      // CORS preflight allocates no MCP session and executes no tool.
      if (req.method === 'OPTIONS') { next(); return; }
      const header = req.headers.authorization ?? '';
      const presented = Buffer.from(header.startsWith('Bearer ') ? header.slice(7) : '');
      if (presented.length !== expected.length || !timingSafeEqual(presented, expected)) {
        res.setHeader('WWW-Authenticate', 'Bearer');
        res.setHeader('Cache-Control', 'no-store');
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      next();
    },
  };
}
