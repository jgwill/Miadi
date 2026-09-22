/**
 * Multi-Engine Support for Miadi-Code
 * Gemini, Claude, Ollama with unified interface
 */

import { spawn, ChildProcess } from 'child_process';
import { MiadiConfig, EngineEvent, EngineResult, Engine } from '../types.js';
import { getModelForEngine } from '../config.js';
import { foldIdentityIntoPrompt } from '../identity.js';
export { resolveBinaryPath, resolveEngineBinaries } from './binary-resolver.js';

export interface EngineOptions {
  prompt: string;
  config: MiadiConfig;
  sessionId?: string;
  projectRoot?: string | null;
  additionalDirs?: string[];
  onEvent?: (event: EngineEvent) => void;
  /**
   * The agent's identity. Passed as a real system prompt where the engine has
   * one, folded into the prompt where it does not. Omitting it is what made
   * miadi-code answer as the underlying tool.
   */
  systemPrompt?: string;
}

/**
 * Claude Code session ids are UUIDs. Anything else handed to `--resume` with
 * `--print` is a hard exit, so the shape is checked before the spawn rather
 * than recovered from after it.
 */
export function isClaudeSessionId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.trim());
}

/**
 * The prompt to send to an engine with no system-prompt flag: the identity
 * rides inside the text, delimited, rather than being dropped.
 */
function promptWithFoldedIdentity(opts: EngineOptions): string {
  return opts.systemPrompt
    ? foldIdentityIntoPrompt(opts.systemPrompt, opts.prompt)
    : opts.prompt;
}

// ═══════════════════════════════════════════════════════════════════
// Unified Engine Runner
// ═══════════════════════════════════════════════════════════════════

export async function runEngine(opts: EngineOptions): Promise<EngineResult> {
  switch (opts.config.engine) {
    case 'gemini':
      return runGemini(opts);
    case 'claude':
      return runClaude(opts);
    case 'copilot':
      return runCopilot(opts);
    case 'ollama':
      return runOllama(opts);
    default:
      return runClaude(opts);
  }
}

// ═══════════════════════════════════════════════════════════════════
// Gemini Engine
// ═══════════════════════════════════════════════════════════════════

async function runGemini(opts: EngineOptions): Promise<EngineResult> {
  const { prompt, config, sessionId, projectRoot, additionalDirs, onEvent } = opts;
  
  // Resolve model for this engine
  const model = getModelForEngine('gemini', config.model);
  
  // Gemini takes its context from GEMINI.md files and offers no system-prompt
  // flag, so the identity rides in the prompt.
  const args: string[] = [promptWithFoldedIdentity(opts)];
  args.push('--output-format', config.headlessOutputFormat);
  args.push('--model', model);
  
  if (config.yoloMode) {
    args.push('--yolo');
  }
  if (sessionId) {
    args.push('--resume', sessionId);
  }
  
  // Add additional directories
  const allDirs = [...(config.additionalDirs || []), ...(additionalDirs || [])];
  for (const dir of allDirs) {
    args.push('--include-directories', dir);
  }

  return runBinaryEngine({
    binary: config.geminiBinary,
    args,
    projectRoot: projectRoot || process.cwd(),
    onEvent,
    parseMode: 'jsonl',
  });
}

// ═══════════════════════════════════════════════════════════════════
// Claude Engine
// ═══════════════════════════════════════════════════════════════════

async function runClaude(opts: EngineOptions): Promise<EngineResult> {
  const { prompt, config, sessionId, projectRoot, additionalDirs, onEvent } = opts;
  
  // Resolve model for this engine
  const model = getModelForEngine('claude', config.model);
  
  const args: string[] = [prompt, '--print'];
  args.push('--output-format', 'json');
  args.push('--model', model);

  // Claude Code is the one engine with a real system-prompt flag. APPEND rather
  // than replace: the host's own tool discipline stays intact and miadi-code's
  // identity is added on top of it.
  if (opts.systemPrompt) {
    args.push('--append-system-prompt', opts.systemPrompt);
  }
  
  if (config.yoloMode) {
    args.push('--dangerously-skip-permissions');
  }
  // Only offer --resume an id Claude Code can actually accept. With --print it
  // requires a UUID (or an exact session title) and exits 1 on anything else,
  // taking the user's prompt with it. Ids from another engine, from a
  // hand-edited index, or from miadi-code's own `miadi-<ts>-<rand>` generator
  // are all non-UUIDs, so passing them through was a guaranteed hard failure.
  if (sessionId && isClaudeSessionId(sessionId)) {
    args.push('--resume', sessionId);
  } else if (sessionId) {
    process.stderr.write(
      `\x1b[33m⚠️  session id "${sessionId}" is not a Claude session id — starting fresh\x1b[0m\n`,
    );
  }

  // Add additional directories
  const allDirs = [...(config.additionalDirs || []), ...(additionalDirs || [])];
  for (const dir of allDirs) {
    args.push('--add-dir', dir);
  }

  try {
    return await runBinaryEngine({
      binary: config.claudeBinary,
      args,
      projectRoot: projectRoot || process.cwd(),
      onEvent,
      parseMode: 'json',
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    // Stale or rejected session: retry fresh. The message varies by cause —
    // "No conversation found" for a vanished UUID, "--resume requires a valid
    // session ID" for a rejected one — and matching only the first left the
    // other fatal.
    const resumeRejected =
      message.includes('No conversation found') ||
      message.includes('--resume requires') ||
      message.includes('does not match any session title');
    if (sessionId && resumeRejected) {
      const resumeIdx = args.indexOf('--resume');
      const freshArgs = resumeIdx >= 0
        ? [...args.slice(0, resumeIdx), ...args.slice(resumeIdx + 2)]
        : args;
      process.stderr.write('\x1b[33m⚠️  Stale session cleared, starting fresh conversation...\x1b[0m\n');
      return runBinaryEngine({
        binary: config.claudeBinary,
        args: freshArgs,
        projectRoot: projectRoot || process.cwd(),
        onEvent,
        parseMode: 'json',
      });
    }
    throw err;
  }
}

// ═══════════════════════════════════════════════════════════════════
// Copilot Engine (GitHub Copilot CLI)
// ═══════════════════════════════════════════════════════════════════

async function runCopilot(opts: EngineOptions): Promise<EngineResult> {
  const { prompt, config, sessionId, projectRoot, additionalDirs, onEvent } = opts;

  // Resolve model for this engine
  const model = getModelForEngine('copilot', config.model);

  // Copilot uses -i for interactive with initial prompt, or just positional
  // Copilot reads its own instruction files and offers no system-prompt flag.
  const args: string[] = ['-i', promptWithFoldedIdentity(opts)];
  args.push('--model', model);

  if (config.yoloMode) {
    args.push('--allow-all');
  }
  if (sessionId) {
    args.push('--continue');
  }

  // Add additional directories
  const allDirs = [...(config.additionalDirs || []), ...(additionalDirs || [])];
  for (const dir of allDirs) {
    args.push('--add-dir', dir);
  }

  return runBinaryEngine({
    binary: config.copilotBinary,
    args,
    projectRoot: projectRoot || process.cwd(),
    onEvent,
    parseMode: 'json',
  });
}

// ═══════════════════════════════════════════════════════════════════
// Ollama Engine (HTTP API)
// ═══════════════════════════════════════════════════════════════════

async function runOllama(opts: EngineOptions): Promise<EngineResult> {
  const { prompt, config, onEvent } = opts;
  
  // Resolve model for this engine
  const model = getModelForEngine('ollama', config.model);
  
  const response = await fetch(`${config.ollamaHost}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      prompt,
      // Ollama's generate API carries a native system field — no folding needed.
      ...(opts.systemPrompt ? { system: opts.systemPrompt } : {}),
      stream: false,
    }),
  });

  if (!response.ok) {
    throw new Error(`Ollama error: ${response.status} ${response.statusText}`);
  }

  const data = await response.json() as { response: string };
  
  const event: EngineEvent = {
    type: 'message',
    role: 'assistant',
    text: data.response,
  };
  
  if (onEvent) {
    onEvent(event);
  }

  return {
    events: [event],
  };
}

// ═══════════════════════════════════════════════════════════════════
// Binary Engine Runner (shared for Gemini/Claude)
// ═══════════════════════════════════════════════════════════════════

interface BinaryEngineOptions {
  binary: string;
  args: string[];
  projectRoot: string;
  onEvent?: (event: EngineEvent) => void;
  parseMode: 'jsonl' | 'json';
}

function runBinaryEngine(opts: BinaryEngineOptions): Promise<EngineResult> {
  const { binary, args, projectRoot, onEvent, parseMode } = opts;

  const child = spawn(binary, args, {
    cwd: projectRoot,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, FORCE_COLOR: '1' },
  });

  return new Promise((resolve, reject) => {
    let stdoutBuf = '';
    let stderrBuf = '';
    const events: EngineEvent[] = [];
    let discoveredSessionId: string | undefined;

    child.stdout?.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf8');
      stdoutBuf += text;

      if (parseMode === 'jsonl') {
        // Parse JSONL (stream-json format)
        const lines = stdoutBuf.split('\n');
        stdoutBuf = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const evt = JSON.parse(trimmed) as EngineEvent;
            if (evt.session_id && !discoveredSessionId) {
              discoveredSessionId = evt.session_id;
            }
            events.push(evt);
            if (onEvent) {
              onEvent(evt);
            }
          } catch {
            const textEvt: EngineEvent = { type: 'raw_text', text: trimmed };
            events.push(textEvt);
            if (onEvent) {
              onEvent(textEvt);
            }
          }
        }
      }
    });

    child.stderr?.on('data', (chunk: Buffer) => {
      stderrBuf += chunk.toString('utf8');
    });

    child.on('error', reject);

    child.on('close', (code) => {
      // Handle remaining buffer
      const trimmed = stdoutBuf.trim();
      
      if (trimmed) {
        try {
          const obj = JSON.parse(trimmed);
          
          // Claude result format
          if (obj.type === 'result' && obj.result) {
            const resultEvt: EngineEvent = {
              type: 'message',
              role: 'assistant',
              text: obj.result,
              session_id: obj.session_id,
            };
            events.push(resultEvt);
            
            if (obj.session_id && !discoveredSessionId) {
              discoveredSessionId = obj.session_id;
            }
            if (onEvent) {
              onEvent(resultEvt);
            }
          } else if (Array.isArray(obj)) {
            for (const evt of obj) {
              events.push(evt);
              if (evt.session_id && !discoveredSessionId) {
                discoveredSessionId = evt.session_id;
              }
              if (onEvent) {
                onEvent(evt);
              }
            }
          } else {
            events.push(obj);
            if (obj.session_id && !discoveredSessionId) {
              discoveredSessionId = obj.session_id;
            }
            if (onEvent) {
              onEvent(obj);
            }
          }
        } catch {
          if (trimmed) {
            const textEvt: EngineEvent = { type: 'raw_text', text: trimmed };
            events.push(textEvt);
            if (onEvent) {
              onEvent(textEvt);
            }
          }
        }
      }

      if (code !== 0 && !events.length) {
        reject(new Error(`Engine exited with code ${code}\n${stderrBuf}`));
        return;
      }

      resolve({
        sessionId: discoveredSessionId,
        events,
      });
    });
  });
}

// ═══════════════════════════════════════════════════════════════════
// Parallel Engine Execution (for multi-perspective tasks)
// ═══════════════════════════════════════════════════════════════════

export async function runParallelEngines(
  prompts: { engine: Engine; prompt: string }[],
  config: MiadiConfig,
  projectRoot: string
): Promise<Map<Engine, EngineResult>> {
  const results = new Map<Engine, EngineResult>();
  
  const promises = prompts.map(async ({ engine, prompt }) => {
    const engineConfig = { ...config, engine };
    const result = await runEngine({
      prompt,
      config: engineConfig,
      projectRoot,
    });
    results.set(engine, result);
  });

  await Promise.all(promises);
  return results;
}
