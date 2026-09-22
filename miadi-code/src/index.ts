#!/usr/bin/env node
/**
 * Miadi-Code Entry Point
 * Three-Perspective Narrative Intelligence Terminal Agent
 * 
 * 🌌 MIADI-CODE
 * 🧠 Mia (Engineer) | 🌸 Miette (Story) | 🌿 Ava (Ceremony)
 */

import { Command } from 'commander';
import { runInteractiveCli, runSinglePrompt, handleWebhookPayload } from './cli.js';
import { getConfigPath, loadConfig, saveConfig } from './config.js';
import { listSessions, clearSessions, pushSessionsToRedis, fetchSessionsFromRedis } from './session.js';
import { isKnownEngine, ENGINES } from './engines/features.js';
import { runDoctor } from './doctor.js';
import { toEpisodeMetadata } from './hooks.js';
import { Engine, PerspectiveType } from './types.js';
import chalk from 'chalk';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const packageJson = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf-8'));
const version = packageJson.version;

const program = new Command();

program
  .name('miadi-code')
  .description(`
🌌 MIADI-CODE - Three-Perspective Terminal Agent

  🧠 Mia (Engineer) - Technical precision
  🌸 Miette (Story) - Narrative intelligence  
  🌿 Ava (Ceremony) - Relational accountability

A terminal agent that processes all interactions through three 
interpretive lenses for richer, more coherent outcomes.
`)
  .version(version);

// ═══════════════════════════════════════════════════════════════════
// Main Chat Command
// ═══════════════════════════════════════════════════════════════════

program
  .command('chat', { isDefault: true })
  .description('Start interactive terminal session (default)')
  .option('-p, --project <path>', 'Project root directory (default: cwd)')
  .option('-r, --resume [sessionId]', 'Resume a session (interactive picker if no ID)')
  .option('-y, --yolo', 'Enable YOLO mode (auto-approve all actions)')
  .option('--raw', 'Skip perspective processing, show raw output')
  .option('--claude', 'Use Claude engine (default)')
  .option('--gemini', 'Use Gemini engine')
  .option('--copilot', 'Use GitHub Copilot engine')
  .option('--ollama', 'Use Ollama local engine')
  .option('-m, --model <model>', 'Model to use')
  .option('--perspective <perspective>', 'Focus on one perspective (engineer|ceremony|story_engine)')
  .option('-u, --universe <perspective>', 'Accepted alias of --perspective')
  .option('--add-dir <dirs...>', 'Additional directories to allow tool access to')
  .option('--list-sessions', 'List available sessions and exit')
  .action(async (opts) => {
    // Handle --list-sessions
    if (opts.listSessions) {
      const sessions = listSessions();
      if (sessions.length === 0) {
        console.log(chalk.dim('no saved sessions'));
        return;
      }
      console.log(chalk.bold.cyan('━━━ Available Sessions ━━━\n'));
      for (const s of sessions.slice(-20).reverse()) {
        const lead = s.perspectiveState?.leadPerspective || 'unknown';
        const coherence = s.perspectiveState?.coherenceScore 
          ? `${Math.round(s.perspectiveState.coherenceScore * 100)}%` 
          : 'n/a';
        console.log(chalk.white(`  ${s.id}`));
        console.log(chalk.dim(`    engine: ${s.engine} | lead perspective: ${lead} | coherence: ${coherence}`));
        console.log(chalk.dim(`    started: ${s.startedAt} | project: ${s.projectRoot}`));
        console.log('');
      }
      return;
    }

    const engine: Engine | undefined = opts.claude ? 'claude'
                                     : opts.copilot ? 'copilot'
                                     : opts.ollama ? 'ollama'
                                     : opts.gemini ? 'gemini'
                                     : undefined;
    
    await runInteractiveCli({
      projectRoot: opts.project,
      resume: opts.resume,
      yolo: opts.yolo,
      raw: opts.raw,
      engine,
      model: opts.model,
      perspective: (opts.perspective ?? opts.universe) as PerspectiveType | undefined,
      addDirs: opts.addDir,
    });
  });

// ═══════════════════════════════════════════════════════════════════
// Single Prompt Command
// ═══════════════════════════════════════════════════════════════════

program
  .command('prompt <text>')
  .description('Run a single prompt and exit')
  .option('-p, --project <path>', 'Project root directory')
  .option('-r, --resume <sessionId>', 'Resume a specific session')
  .option('-y, --yolo', 'Enable YOLO mode')
  .option('--raw', 'Skip perspective processing')
  .option('--claude', 'Use Claude engine (default)')
  .option('--gemini', 'Use Gemini engine')
  .option('--copilot', 'Use GitHub Copilot engine')
  .option('--ollama', 'Use Ollama engine')
  .option('-m, --model <model>', 'Model to use')
  .option('--add-dir <dirs...>', 'Additional directories to allow tool access to')
  .option('--validate', 'Validate prompt before execution')
  .option('--decompose', 'Show prompt decomposition into phases')
  .option('--explain', 'Show full analysis (validation + decomposition + routing)')
  .option('-c, --constraint <constraints...>', 'Add constraints (tone:technical, length:short, etc.)')
  .action(async (text, opts) => {
    // Handle analysis-only modes
    if (opts.validate || opts.decompose || opts.explain) {
      const { analyzePrompt, formatValidation, formatDecomposition, formatRouting, formatFullAnalysis } = 
        await import('./prompt/intelligence.js');
      
      const analysis = analyzePrompt(text, opts.constraint || []);
      
      if (opts.explain) {
        console.log(formatFullAnalysis(analysis));
      } else if (opts.decompose) {
        console.log(formatDecomposition(analysis.decomposition));
      } else if (opts.validate) {
        console.log(formatValidation(analysis.validation));
      }
      
      // If validation failed and not --yolo, stop
      if (!analysis.validation.valid && !opts.yolo) {
        console.log(chalk.yellow('\nPrompt has issues. Use --yolo to execute anyway.'));
        return;
      }
      
      // If only analyzing (not --yolo), don't execute
      if (!opts.yolo) {
        console.log(chalk.dim('\nAnalysis only. Add --yolo to also execute the prompt.'));
        return;
      }
    }

    const engine: Engine | undefined = opts.claude ? 'claude'
                                     : opts.copilot ? 'copilot'
                                     : opts.ollama ? 'ollama'
                                     : opts.gemini ? 'gemini'
                                     : undefined;
    
    await runSinglePrompt(text, {
      projectRoot: opts.project,
      resume: opts.resume,
      yolo: opts.yolo,
      raw: opts.raw,
      engine,
      model: opts.model,
      addDirs: opts.addDir,
    });
  });

// ═══════════════════════════════════════════════════════════════════
// Webhook Handler Command (for .github-hooks integration)
// ═══════════════════════════════════════════════════════════════════

program
  .command('webhook')
  .description('Process webhook payload from stdin (for .github-hooks)')
  .option('-t, --type <eventType>', 'Webhook event type', 'unknown')
  .action(async (opts) => {
    // Read payload from stdin
    let payload = '';
    
    if (!process.stdin.isTTY) {
      for await (const chunk of process.stdin) {
        payload += chunk;
      }
    }
    
    if (!payload.trim()) {
      console.error(chalk.red('No webhook payload provided on stdin'));
      process.exit(1);
    }
    
    await handleWebhookPayload(payload, opts.type);
  });

// ═══════════════════════════════════════════════════════════════════
// Configuration Command
// ═══════════════════════════════════════════════════════════════════

program
  .command('config')
  .description('View or update miadi-code configuration')
  .option('--set-engine <engine>', `Set default engine (${ENGINES.join('|')})`)
  .option('--set-gemini-bin <path>', 'Set path to gemini binary')
  .option('--set-claude-bin <path>', 'Set path to claude binary')
  .option('--set-copilot-bin <path>', 'Set path to copilot binary')
  .option('--set-ollama-host <url>', 'Set Ollama host URL')
  .option('--set-model <model>', 'Set default model')
  .option('--set-yolo <bool>', 'Set default YOLO mode (true/false)')
  .option('--set-redis-url <url>', 'Set legacy redis:// URL (not the platform store)')
  .option('--set-redis-rest-url <url>', 'Set Upstash REST URL — the Miadi platform store')
  .option('--set-redis-rest-token <token>', 'Set Upstash REST token')
  .option('--set-langfuse-key <key>', 'Set Langfuse public key (pk-lf-...)')
  .option('--set-langfuse-secret <key>', 'Set Langfuse secret key (sk-lf-...)')
  .option('--set-langfuse-host <url>', 'Set Langfuse host URL')
  .option('--set-coaia-memory-path <path>', 'Set path to COAIA JSONL chart store')
  .action((opts) => {
    if (Object.keys(opts).some(k => k.startsWith('set'))) {
      const partial: Record<string, unknown> = {};
      if (opts.setEngine) {
        // Reject at the boundary. An unvalidated value used to persist happily
        // and then crash the next `chat` on a capability lookup, far from here.
        if (!isKnownEngine(opts.setEngine)) {
          console.error(chalk.red(`✗ unknown engine "${opts.setEngine}"`));
          console.error(chalk.dim(`  known engines: ${ENGINES.join(', ')}`));
          process.exit(1);
        }
        partial.engine = opts.setEngine;
      }
      if (opts.setGeminiBin) partial.geminiBinary = opts.setGeminiBin;
      if (opts.setClaudeBin) partial.claudeBinary = opts.setClaudeBin;
      if (opts.setCopilotBin) partial.copilotBinary = opts.setCopilotBin;
      if (opts.setOllamaHost) partial.ollamaHost = opts.setOllamaHost;
      if (opts.setModel) partial.model = opts.setModel;
      if (opts.setYolo !== undefined) partial.yoloMode = opts.setYolo === 'true';
      if (opts.setRedisUrl) partial.redisUrl = opts.setRedisUrl;
      if (opts.setRedisRestUrl) partial.redisRestUrl = opts.setRedisRestUrl;
      if (opts.setRedisRestToken) partial.redisRestToken = opts.setRedisRestToken;
      // Tracing needs BOTH keys; the secret had no setter, so a public key set
      // here could never switch tracing on by itself.
      if (opts.setLangfuseKey) partial.langfusePublicKey = opts.setLangfuseKey;
      if (opts.setLangfuseSecret) partial.langfuseSecretKey = opts.setLangfuseSecret;
      if (opts.setLangfuseHost) partial.langfuseHost = opts.setLangfuseHost;
      if (opts.setCoaiaMemoryPath) partial.coaiaMemoryPath = opts.setCoaiaMemoryPath;

      saveConfig(partial);
      console.log(chalk.green('✅ configuration updated'));
    }

    console.log(chalk.dim(`config file: ${getConfigPath()}`));
    console.log(JSON.stringify(loadConfig(), null, 2));
  });

// ═══════════════════════════════════════════════════════════════════
// Doctor Command
// ═══════════════════════════════════════════════════════════════════

program
  .command('doctor')
  .description('Report which Miadi platform surfaces and engines are reachable')
  .option('--json', 'Output as JSON')
  .option('--timeout <ms>', 'Per-surface probe timeout in milliseconds', '2000')
  .action(async (opts) => {
    const timeout = Number.parseInt(opts.timeout, 10);
    const code = await runDoctor({
      json: opts.json,
      timeout: Number.isFinite(timeout) && timeout > 0 ? timeout : 2000,
    });
    process.exit(code);
  });

// ═══════════════════════════════════════════════════════════════════
// Sessions Command
// ═══════════════════════════════════════════════════════════════════

program
  .command('sessions')
  .description('List or manage saved sessions')
  .option('--clear', 'Clear all saved sessions')
  .option('--json', 'Output as JSON')
  .option('--push', 'Mirror local sessions into the shared Miadi platform Redis')
  .option('--remote', 'List sessions as the platform Redis currently holds them')
  .option('--episodes', 'Emit sessions as @miadi/episodic-memory-schema EpisodeMetadata')
  .action(async (opts) => {
    if (opts.clear) {
      clearSessions();
      console.log(chalk.green('✅ sessions cleared'));
      return;
    }

    if (opts.push) {
      const result = await pushSessionsToRedis();
      if (!result.configured) {
        console.log(chalk.yellow('⚠️  platform Redis not configured — set KV_REST_API_URL + KV_REST_API_TOKEN'));
        process.exit(1);
      }
      if (!result.ok) {
        console.error(chalk.red(`✗ push failed: ${result.error}`));
        process.exit(1);
      }
      console.log(chalk.green(`✅ mirrored ${result.count} session(s) to the platform Redis`));
      return;
    }

    if (opts.remote) {
      const remote = await fetchSessionsFromRedis();
      if (remote === null) {
        console.log(chalk.yellow('⚠️  platform Redis unconfigured or unreachable'));
        process.exit(1);
      }
      if (opts.json) {
        console.log(JSON.stringify(remote, null, 2));
        return;
      }
      console.log(chalk.dim(`platform Redis holds ${remote.length} session(s):`));
      for (const s of remote.slice(-20)) {
        console.log(chalk.dim(`  ${s.id.slice(0, 12)}... | ${s.engine} | ${s.startedAt}`));
      }
      return;
    }

    if (opts.episodes) {
      // The platform's shape, not this package's private one — so a session can
      // travel to any Miadi surface without a translator at each boundary.
      console.log(JSON.stringify(listSessions().map(s => toEpisodeMetadata(s)), null, 2));
      return;
    }

    const sessions = listSessions();

    if (opts.json) {
      console.log(JSON.stringify(sessions, null, 2));
      return;
    }
    
    if (sessions.length === 0) {
      console.log(chalk.dim('no saved sessions'));
      return;
    }
    
    console.log(chalk.dim(`saved sessions (${sessions.length}):`));
    for (const s of sessions.slice(-20)) {
      const lead = s.perspectiveState?.leadPerspective || 'unknown';
      const msgs = s.messageCount ? `${s.messageCount} msgs` : 'no msgs';
      console.log(chalk.dim(`  ${s.id.slice(0, 12)}... | ${s.engine} | ${lead} | ${msgs} | ${s.startedAt}`));
    }
  });

// ═══════════════════════════════════════════════════════════════════
// Where-Config Command
// ═══════════════════════════════════════════════════════════════════

program
  .command('where-config')
  .description('Show path to miadi-code config file')
  .action(() => {
    console.log(getConfigPath());
  });

// ═══════════════════════════════════════════════════════════════════
// Parse & Execute
// ═══════════════════════════════════════════════════════════════════

program.parseAsync(process.argv);
