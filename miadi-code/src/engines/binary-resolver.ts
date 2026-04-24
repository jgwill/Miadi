/**
 * Engine Binary Resolver
 *
 * Resolves engine binary paths for environments where the process PATH does
 * not include nvm-managed bins (e.g. the Next.js webhook server runtime).
 *
 * Extracted into its own module to avoid circular imports between config.ts
 * and runner.ts.
 */

import { existsSync, readdirSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import { execSync } from 'child_process';

/**
 * Resolve an engine binary to an absolute path.
 *
 * Priority:
 *   1. MIA_CODE_<BINARY>_BIN env var (explicit override)
 *   2. `command -v <binary>` in current PATH
 *   3. nvm-managed node bins across all users (newest version first)
 *   4. Well-known absolute fallbacks per binary
 *   5. Bare name fallback (caller must handle ENOENT risk)
 */
export function resolveBinaryPath(binary: string): string {
  const envKey = `MIA_CODE_${binary.toUpperCase().replace(/-/g, '_')}_BIN`;
  const envOverride = process.env[envKey];
  if (envOverride && existsSync(envOverride)) {
    return envOverride;
  }

  // Try current PATH
  try {
    const fromPath = execSync(`command -v ${binary}`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }).trim();
    if (fromPath && existsSync(fromPath)) {
      return fromPath;
    }
  } catch {
    // not in current PATH — continue searching
  }

  // Search nvm bin directories across all users, newest node version first
  const nvmBases = [
    join(homedir(), '.nvm', 'versions', 'node'),
    '/home/mia/.nvm/versions/node',
    '/home/jgi/.nvm/versions/node',
    '/home/ava/.nvm/versions/node',
    '/home/tushell/.nvm/versions/node',
    '/root/.nvm/versions/node',
  ];

  const candidates: string[] = [];
  for (const base of nvmBases) {
    if (!existsSync(base)) continue;
    try {
      const versions = readdirSync(base)
        .filter(v => v.startsWith('v'))
        .sort((a, b) => {
          const av = a.replace(/^v/, '').split('.').map(Number);
          const bv = b.replace(/^v/, '').split('.').map(Number);
          for (let i = 0; i < 3; i++) {
            if ((bv[i] ?? 0) !== (av[i] ?? 0)) return (bv[i] ?? 0) - (av[i] ?? 0);
          }
          return 0;
        });
      for (const ver of versions) {
        candidates.push(join(base, ver, 'bin', binary));
      }
    } catch {
      // directory not readable
    }
  }

  // Well-known absolute fallbacks
  const perBinaryFallbacks: Record<string, string[]> = {
    claude: [
      join(homedir(), '.local', 'bin', 'claude'),
      '/home/mia/.local/bin/claude',
      '/home/jgi/.local/bin/claude',
      '/usr/local/bin/claude',
    ],
    copilot: ['/usr/local/bin/copilot'],
    codex: ['/usr/local/bin/codex'],
    gemini: [
      join(homedir(), '.local', 'bin', 'gemini'),
      '/home/mia/.local/bin/gemini',
      '/usr/local/bin/gemini',
    ],
  };
  candidates.push(...(perBinaryFallbacks[binary] ?? []));

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  // Last resort — bare name; caller handles ENOENT risk
  return binary;
}

/**
 * Resolve all known engine binaries and return a map of engine → path.
 * Also exports MIA_CODE_*_BIN environment variables so child processes
 * (e.g. miaco) inherit the resolved paths without needing nvm active.
 */
export function resolveEngineBinaries(): Record<string, string> {
  const engines: Record<string, string> = {
    claude:  resolveBinaryPath('claude'),
    copilot: resolveBinaryPath('copilot'),
    codex:   resolveBinaryPath('codex'),
    gemini:  resolveBinaryPath('gemini'),
  };

  // Export for child processes (miaco reads MIA_CODE_*_BIN)
  if (engines.claude)  process.env['MIA_CODE_CLAUDE_BIN']  = engines.claude;
  if (engines.copilot) process.env['MIA_CODE_COPILOT_BIN'] = engines.copilot;
  if (engines.codex)   process.env['MIA_CODE_CODEX_BIN']   = engines.codex;
  if (engines.gemini)  process.env['MIA_CODE_GEMINI_BIN']  = engines.gemini;

  return engines;
}
