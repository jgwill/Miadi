/**
 * Miadi-Code CLI
 * Interactive terminal agent with Three-Perspective processing
 */

import { createInterface, Interface } from 'readline';
import { spawn } from 'child_process';
import chalk from 'chalk';
import { loadConfig, saveConfig } from './config.js';
import { runEngine } from './engines/runner.js';
import { 
  processThreePerspectives, 
  createStoryBeatFromEvent,
  createUserPromptEvent 
} from './perspectives/processor.js';
import {
  rememberSession, 
  getLastSessionForProject, 
  listSessions, 
  clearSessions,
  generateSessionId,
  updateSessionPerspective,
  updateSessionMessageCount
} from './session.js';
import { getCoaiaClient, getFocusedClient } from './mcp/coaia-client.js';
import { getTracer } from './langchain/tracer.js';
import { getEngineCapabilities, requiresFeature } from './engines/features.js';
import { runDoctor } from './doctor.js';
import { buildSystemPrompt, type SystemPromptContext } from './identity.js';
import { describeSelf, selfKnowledgeBlock, formatVersionDrift } from './self.js';
import { probePlatform } from './platform.js';
import { emitSessionEvent } from './hooks.js';
import { resolveChartPath } from './chart-paths.js';
import { getChartRegistry } from './registry/chart-registry.js';
import { getMultiChartContext } from './context/multi-chart-context.js';
import {
  saveUserMessage,
  saveAssistantMessage,
  loadHistory,
} from './history.js';
import {
  formatHeader,
  formatHelpText,
  formatError,
  formatSuccess,
  formatPerspectiveAnalysis,
  formatNarrativePosition,
  formatStoryBeat,
  renderEventsToText,
  formatThinking,
  formatProcessing,
  formatHistoryReplay,
} from './formatting.js';
import {
  CliOptions,
  MiadiConfig,
  SessionMeta,
  PerspectiveType,
  NarrativePosition,
  GLYPHS,
} from './types.js';
import path from 'path';
import fs from 'fs';
import { handleSTCCommand } from './stc/stc-commands.js';
import { handlePDECommand } from './pde/pde-commands.js';
import { StructuralTensionDashboard } from './dashboard.js';
import { MultilineInput, supportsMultilineInput, TabCompletion } from './multiline-input.js';
import { findMatchingCommands, getCommand } from './commands.js';

// COAIA-NARRATIVE FORMATTING UTILS - Integrated for /charts command
function formatDate(dateStr?: string): string {
  if (!dateStr) return "No due date";
  const date = new Date(dateStr);
  const now = new Date();
  const days = Math.ceil((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  
  if (days < 0) return `⚠️  Overdue by ${Math.abs(days)} days`;
  if (days === 0) return "📅 Due today";
  if (days === 1) return "📅 Due tomorrow";
  if (days <= 7) return `📅 Due in ${days} days`;
  return `📅 ${date.toLocaleDateString()}`;
}

function getProgressBar(progress: number, width: number = 20): string {
  const filled = Math.round(progress * width);
  const empty = width - filled;
  const bar = '█'.repeat(filled) + '░'.repeat(empty);
  const percent = Math.round(progress * 100);
  return `${bar} ${percent}%`;
}

function wordWrap(text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    if ((currentLine + word).length <= maxWidth) {
      currentLine += (currentLine ? ' ' : '') + word;
    } else {
      if (currentLine) lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}


// ═══════════════════════════════════════════════════════════════════
// Session Picker
// ═══════════════════════════════════════════════════════════════════

async function pickSession(projectRoot: string): Promise<string | undefined> {
  const sessions = listSessions().filter(s => s.projectRoot === projectRoot);
  
  if (sessions.length === 0) {
    console.log(chalk.yellow('No saved sessions for this project.'));
    return undefined;
  }

  console.log(chalk.bold('\nAvailable sessions:'));
  sessions.forEach((s, idx) => {
    console.log(chalk.dim(`  ${idx + 1}. ${s.id.slice(0, 12)}... (${s.engine}) ${s.startedAt}`));
  });
  console.log(chalk.dim(`  0. Start new session`));
  console.log('');

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(chalk.cyan('Select session (0-' + sessions.length + '): '), (answer) => {
      rl.close();
      const choice = parseInt(answer.trim(), 10);
      
      if (isNaN(choice) || choice < 0 || choice > sessions.length) {
        console.log(chalk.yellow('Invalid choice. Starting new session.'));
        resolve(undefined);
      } else if (choice === 0) {
        resolve(undefined);
      } else {
        resolve(sessions[choice - 1].id);
      }
    });
  });
}

function fileIcon(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() || "";
  const icons: Record<string, string> = {
    ts: "🔷", tsx: "🔷", js: "🟡", jsx: "🟡", json: "📋",
    md: "📝", txt: "📄", sh: "⚙️", yaml: "📋", yml: "📋",
    py: "🐍", rs: "🦀", go: "🔵", toml: "📋", lock: "🔒",
    css: "🎨", html: "🌐", svg: "🖼️", png: "🖼️", jpg: "🖼️",
  };
  return icons[ext] || "📄";
}

function expandFileReferences(input: string): string {
  const refPattern = /@((?:\.{0,2}\/)?[\w./_-]+[\w._-])/g;
  let expanded = input;
  const seen = new Set<string>();

  let match;
  while ((match = refPattern.exec(input)) !== null) {
    const refPath = match[1];
    if (seen.has(refPath)) continue;
    seen.add(refPath);

    const resolved = path.resolve(process.cwd(), refPath);
    try {
      const stat = fs.statSync(resolved);
      if (stat.isFile()) {
        const content = fs.readFileSync(resolved, "utf-8");
        const maxLen = 50_000;
        const truncated = content.length > maxLen
          ? content.slice(0, maxLen) + "\n... [truncated]"
          : content;
        const block = `\n\n--- @${refPath} ---\n${truncated}\n--- end @${refPath} ---\n`;
        expanded = expanded.replace(`@${refPath}`, refPath) + block;
        console.log(chalk.dim(`  📎 attached ${refPath} (${stat.size} bytes)`));
      } else if (stat.isDirectory()) {
        const entries = fs.readdirSync(resolved)
          .filter(e => !e.startsWith("."))
          .slice(0, 50);
        const listing = entries.join("\n");
        const block = `\n\n--- @${refPath} (directory listing) ---\n${listing}\n--- end @${refPath} ---\n`;
        expanded = expanded.replace(`@${refPath}`, refPath) + block;
        console.log(chalk.dim(`  📁 attached ${refPath}/ listing (${entries.length} entries)`));
      }
    } catch {
      // File doesn't exist — leave as-is
    }
  }

  return expanded;
}

// ═══════════════════════════════════════════════════════════════════
// Interactive CLI
// ═══════════════════════════════════════════════════════════════════

export async function runInteractiveCli(options: CliOptions = {}): Promise<void> {
  const config = loadConfig();
  const projectRoot = options.projectRoot
    ? path.resolve(options.projectRoot)
    : process.cwd();

  // Apply option overrides
  if (options.engine) config.engine = options.engine;
  if (options.model) config.model = options.model;
  if (options.yolo !== undefined) config.yoloMode = options.yolo;

  const rawMode = options.raw ?? false;
  const focusPerspective = options.perspective;

  // Mutable list of additional directories (from CLI + runtime /add-dir)
  const runtimeAddDirs: string[] = [...(options.addDirs || [])];

  // Initialize tracer
  const tracer = getTracer({
    langfusePublicKey: config.langfusePublicKey,
    langfuseSecretKey: config.langfuseSecretKey,
    langfuseHost: config.langfuseHost,
  });

  // Handle session resume
  let currentSessionId: string | undefined;
  
  if (options.resume === true) {
    currentSessionId = await pickSession(projectRoot);
  } else if (typeof options.resume === 'string') {
    currentSessionId = options.resume;
  } else {
    // Narrow to the active engine: session ids belong to the engine that
    // issued them, and handing Gemini's to `claude --resume` exits 1.
    currentSessionId = getLastSessionForProject(projectRoot, config.engine)?.id;
  }

  // Start trace
  tracer.startTrace(currentSessionId || generateSessionId());

  // Print header
  console.log('');
  console.log(formatHeader(projectRoot, currentSessionId, config.engine));
  if (!currentSessionId) {
    console.log(chalk.dim('new session will be created on first prompt'));
  }
  if (focusPerspective) {
    console.log(chalk.dim(`focus: ${focusPerspective} perspective`));
  }
  console.log(chalk.dim('type /help for commands, Tab to complete, @file to attach'));

  // Boot awareness: probe the platform ONCE and describe this build, then carry
  // both into every system prompt of this session. Probing per-turn would add
  // seconds to each prompt; probing never is what made agents grope the
  // filesystem for their own version and curl the wheel to find its health path.
  const bootSelf = describeSelf(projectRoot);
  const bootPlatform = await probePlatform(1500).catch(() => undefined);
  const promptContext: SystemPromptContext = {
    self: selfKnowledgeBlock(bootSelf),
    platform: bootPlatform,
  };

  console.log(chalk.dim(
    `${bootSelf.pkg.name} ${formatVersionDrift(bootSelf.drift)}` +
    (bootSelf.drift.branch ? ` · ${bootSelf.drift.branch}@${bootSelf.drift.head}` : ''),
  ));
  if (bootPlatform) {
    const up = bootPlatform.surfaces.filter(s => s.status === 'ok').map(s => s.id);
    const down = bootPlatform.surfaces.filter(s => s.status === 'unreachable' || s.status === 'missing');
    console.log(chalk.dim(`reachable: ${up.join(', ') || 'none'}`));
    if (down.length) console.log(chalk.yellow(`down: ${down.map(s => s.id).join(', ')}`));
  }
  if (bootSelf.mcp.configsPresent.length) {
    console.log(chalk.dim(`mcp: ${bootSelf.mcp.configsPresent.length} configs on disk, 0 connected in this process`));
  }

  // Show engine and features
  const engineFeatures = getEngineCapabilities(config.engine);
  const chartStatus = engineFeatures.charts ? chalk.green('✓') : chalk.dim('✗');
  const webStatus = engineFeatures.webUI ? chalk.green('✓') : chalk.dim('✗');

  console.log(chalk.dim(`\nEngine: ${config.engine} | Model: ${config.model}`));
  console.log(chalk.dim(`Features: Charts ${chartStatus} | Web UI ${webStatus}`));
  if (!engineFeatures.charts) {
    console.log(chalk.yellow(`⚠️  Chart features require --claude engine`));
  }
  
  // Show multiline hint if supported
  if (supportsMultilineInput()) {
    console.log(chalk.dim(`Multiline: Ctrl+J for new line, Tab to complete, Enter to send`));
  }
  console.log('');

  // Replay chat history on resume
  if (currentSessionId) {
    const history = loadHistory(currentSessionId);
    if (history.length > 0) {
      console.log(formatHistoryReplay(history));
    }
  }

  // ─────────────────────────────────────────────────────────────────
  // Input Handler Reference (for dashboard isolation)
  // ─────────────────────────────────────────────────────────────────
  let multilineInput: MultilineInput | null = null;
  let rl: Interface | null = null;

  // ─────────────────────────────────────────────────────────────────
  // Input Processing (shared between multiline and readline)
  // ─────────────────────────────────────────────────────────────────

  const processInput = async (input: string): Promise<boolean> => {
    const trimmed = input.trim();
    if (!trimmed) {
      return true;
    }

    // Handle slash commands
    if (trimmed.startsWith('/')) {
      return handleSlashCommandNew(trimmed, config, projectRoot, currentSessionId, tracer, multilineInput, rl, runtimeAddDirs);
    }

    // Process through Three Perspectives
    console.log('');
    console.log(formatThinking());

    try {
      // Create user event and analyze through three perspectives
      const userEvent = createUserPromptEvent(trimmed);
      const perspectiveState = processThreePerspectives(userEvent);
      
      // Log to tracer
      tracer.logPerspectiveAnalysis(perspectiveState);

      // Show perspective analysis (unless raw mode)
      if (!rawMode) {
        process.stdout.write('\x1B[1A\x1B[2K'); // Clear "thinking" line
        console.log(formatPerspectiveAnalysis(perspectiveState));
        console.log('');
        console.log(formatProcessing(perspectiveState.leadPerspective));
      }

      // Run engine
      const expandedPrompt = expandFileReferences(trimmed);
      const result = await runEngine({
        prompt: expandedPrompt,
        config,
        sessionId: currentSessionId,
        projectRoot,
        additionalDirs: runtimeAddDirs.length > 0 ? runtimeAddDirs : undefined,
        // perspectiveState was computed a few lines up and then only logged. This
        // is the line that finally carries it to the model, which is why the
        // agent used to answer as the underlying tool. --raw stays a real
        // escape hatch: no perspective processing means no identity steering.
        systemPrompt: rawMode ? undefined : buildSystemPrompt(perspectiveState, promptContext),
      });

      // Clear processing line
      process.stdout.write('\x1B[1A\x1B[2K');

      // Update session
      if (result.sessionId && result.sessionId !== currentSessionId) {
        currentSessionId = result.sessionId;
        const coaiaMemoryPath = resolveChartPath({
          explicitPath: config.coaiaMemoryPath,
          sessionId: currentSessionId,
          projectRoot,
        });
        const meta: SessionMeta = {
          id: currentSessionId,
          startedAt: new Date().toISOString(),
          model: config.model,
          engine: config.engine,
          projectRoot,
          perspectiveState,
          coaiaMemoryPath,
        };
        rememberSession(meta);
        // Announce the session into the shared sessiondata root so other agents
        // can see a terminal session open. Never fatal — a host with no
        // sessiondata root still gets a working chat.
        const emitted = emitSessionEvent({
          canonicalEvent: 'session.start',
          sessionId: currentSessionId,
          engine: config.engine,
          model: config.model,
          projectRoot,
        });
        console.log(chalk.dim(`session: ${currentSessionId.slice(0, 12)}...`));
        if (emitted.emitted) {
          console.log(chalk.dim(`announced to sessiondata: ${emitted.sessionDir}`));
        }
      } else if (currentSessionId) {
        updateSessionPerspective(currentSessionId, perspectiveState);
      }

      // Create story beat from interaction
      const beat = createStoryBeatFromEvent(userEvent, perspectiveState);
      tracer.logBeatCreation(beat);

      // Display output
      const rendered = renderEventsToText(result.events);
      if (rendered) {
        console.log(rendered);
      }

      // Persist chat history
      if (currentSessionId) {
        saveUserMessage(currentSessionId, trimmed);
        saveAssistantMessage(
          currentSessionId,
          rendered || '',
          result.events,
          perspectiveState,
        );
        updateSessionMessageCount(currentSessionId);
      }

      console.log('');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      console.log(formatError(`engine error: ${message}`));
      console.log('');
    }

    return true;
  };

  const handleTabComplete = (input: string): TabCompletion | null => {
    // @file/path completion
    const atIdx = input.lastIndexOf("@");
    if (atIdx >= 0) {
      const afterAt = input.slice(atIdx + 1);
      if (!afterAt.includes(" ")) {
        return completeFilePath(input, atIdx, afterAt);
      }
    }

    // /command completion
    if (input.startsWith("/") && !input.includes(" ")) {
      const partial = input.slice(1);
      const matches = findMatchingCommands(partial);
      if (matches.length === 0) return null;

      const labels = matches.map(name => {
        const cmd = getCommand(name);
        const desc = cmd ? cmd.description : "";
        return desc ? `/${name}  — ${desc}` : `/${name}`;
      });

      return {
        matches,
        labels,
        prefix: partial,
        tokenStart: 0,
        triggerChar: "/",
      };
    }

    // /add-dir <path> directory completion
    const addDirMatch = input.match(/^\/add-dir\s+(.*)/);
    if (addDirMatch) {
      const partial = addDirMatch[1];
      return completeDirPath(input, input.indexOf(addDirMatch[1]), partial);
    }

    return null;
  };

  function completeFilePath(_input: string, atIdx: number, partial: string): TabCompletion | null {
    const cwd = process.cwd();
    const lastSlash = partial.lastIndexOf("/");
    let dirPath: string;
    let namePrefix: string;

    if (lastSlash >= 0) {
      dirPath = partial.slice(0, lastSlash + 1);
      namePrefix = partial.slice(lastSlash + 1);
    } else {
      dirPath = "";
      namePrefix = partial;
    }

    const resolvedDir = path.resolve(cwd, dirPath || ".");

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
    } catch {
      return null;
    }

    const lowerPrefix = namePrefix.toLowerCase();
    const filtered = entries
      .filter(e => !e.name.startsWith(".") && e.name.toLowerCase().startsWith(lowerPrefix))
      .sort((a, b) => {
        if (a.isDirectory() && !b.isDirectory()) return -1;
        if (!a.isDirectory() && b.isDirectory()) return 1;
        return a.name.localeCompare(b.name);
      })
      .slice(0, 20);

    const matches = filtered.map(e => dirPath + e.name + (e.isDirectory() ? "/" : ""));
    const labels = filtered.map(e => {
      const icon = e.isDirectory() ? "📁" : fileIcon(e.name);
      return `${icon} @${dirPath}${e.name}${e.isDirectory() ? "/" : ""}`;
    });

    if (matches.length === 0) return null;

    return {
      matches,
      labels,
      prefix: partial,
      tokenStart: atIdx,
      triggerChar: "@",
      isFilePath: true,
    };
  }

  function completeDirPath(_input: string, tokenStart: number, partial: string): TabCompletion | null {
    const cwd = process.cwd();
    const lastSlash = partial.lastIndexOf("/");
    let dirPath: string;
    let namePrefix: string;

    if (lastSlash >= 0) {
      dirPath = partial.slice(0, lastSlash + 1);
      namePrefix = partial.slice(lastSlash + 1);
    } else {
      dirPath = "";
      namePrefix = partial;
    }

    const resolvedDir = path.resolve(cwd, dirPath || ".");

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
    } catch {
      return null;
    }

    const lowerPrefix = namePrefix.toLowerCase();
    const filtered = entries
      .filter(e => e.isDirectory() && !e.name.startsWith(".") && e.name.toLowerCase().startsWith(lowerPrefix))
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 20);

    const matches = filtered.map(e => dirPath + e.name + "/");
    const labels = filtered.map(e => `📁 ${dirPath}${e.name}/`);

    if (matches.length === 0) return null;

    return {
      matches,
      labels,
      prefix: partial,
      tokenStart,
      triggerChar: "",
      isFilePath: true,
    };
  }

  // ─────────────────────────────────────────────────────────────────
  // Choose Input Mode: Multiline (TTY) or Readline (non-TTY)
  // ─────────────────────────────────────────────────────────────────

  const prompt = chalk.yellow(`${GLYPHS.miadi} you> `);

  if (supportsMultilineInput()) {
    // Use multiline input for TTY
    multilineInput = new MultilineInput({
      prompt,
      continuationPrompt: chalk.dim('... '),
      onTabComplete: handleTabComplete,
      onSubmit: async (input) => {
        const shouldContinue = await processInput(input);
        if (!shouldContinue) {
          multilineInput?.stop();
          console.log(chalk.dim(`\n${GLYPHS.miadi} farewell.`));
          getCoaiaClient().disconnect();
          process.exit(0);
        }
      },
      onClose: () => {
        console.log(chalk.dim(`\n${GLYPHS.miadi} farewell.`));
        getCoaiaClient().disconnect();
        process.exit(0);
      },
    });

    multilineInput.start();
  } else {
    // Fallback to readline for non-TTY
    rl = createInterface({
      input: process.stdin,
      output: process.stdout,
      prompt,
      terminal: true,
    });

    rl.on('line', async (line) => {
      const shouldContinue = await processInput(line);
      if (!shouldContinue) {
        rl?.close();
      } else {
        rl?.prompt();
      }
    });

    rl.on('close', () => {
      console.log(chalk.dim(`\n${GLYPHS.miadi} farewell.`));
      getCoaiaClient().disconnect();
      process.exit(0);
    });

    rl.prompt();
  }
}

// ═══════════════════════════════════════════════════════════════════
// Slash Commands
// ═══════════════════════════════════════════════════════════════════

async function handleSlashCommand(
  command: string,
  config: MiadiConfig,
  projectRoot: string,
  currentSessionId: string | undefined,
  rl: Interface,
  tracer: ReturnType<typeof getTracer>
): Promise<boolean> {
  const [cmd, ...args] = command.slice(1).split(/\s+/);

  switch (cmd.toLowerCase()) {
    case 'exit':
    case 'quit':
    case 'q':
      return false; // This will trigger rl.close()

    case 'help':
    case 'h':
    case '?':
      console.log(formatHelpText());
      break;

    case 'session':
      if (currentSessionId) {
        console.log(chalk.dim(`current session: ${currentSessionId}`));
        console.log(chalk.dim(`project: ${projectRoot}`));
        console.log(chalk.dim(`engine: ${config.engine}`));
        console.log(chalk.dim(`model: ${config.model}`));
      } else {
        console.log(chalk.dim('no active session'));
      }
      break;

    case 'sessions':
      const sessions = listSessions();
      if (sessions.length === 0) {
        console.log(chalk.dim('no saved sessions'));
      } else {
        console.log(chalk.dim(`saved sessions (${sessions.length}):`));
        for (const s of sessions.slice(-10)) {
          const marker = s.id === currentSessionId ? chalk.green('→ ') : '  ';
          const msgs = s.messageCount ? `${s.messageCount} msgs` : 'no msgs';
          console.log(chalk.dim(`${marker}${s.id.slice(0, 12)}... | ${s.engine} | ${msgs} | ${s.startedAt}`));
        }
      }
      break;

    case 'perspective':
    case 'universe': // accepted alias of /perspective
      const perspective = args[0] as PerspectiveType | undefined;
      if (perspective && ['engineer', 'ceremony', 'story_engine'].includes(perspective)) {
        console.log(formatSuccess(`Focus set to the ${perspective} perspective`));
      } else {
        console.log(chalk.dim('Available: engineer, ceremony, story_engine'));
      }
      break;

    case 'position':
      // Mock narrative position for now
      const position: NarrativePosition = {
        currentAct: 2,
        currentPhase: 'confrontation',
        beatCount: 5,
        recentBeats: [],
        activeThemes: ['integration', 'emergence'],
        characterArcs: {},
      };
      console.log(formatNarrativePosition(position));
      break;

    case 'charts':
        try {
            requiresFeature(config.engine, 'charts');
            console.log(formatThinking());

            const coaia = getCoaiaClient({ sessionId: currentSessionId, projectRoot });
            const charts = await coaia.listActiveCharts();
            process.stdout.write('\x1B[1A\x1B[2K'); // Clear "thinking" line

            if (charts.length === 0) {
                console.log(chalk.dim('📊 No active charts'));
            } else {
                console.log(chalk.cyan(`\n📊 Active Charts (${charts.length}):\n`));
                charts.forEach((c, idx) => {
                  // Chart header with outcome
                  console.log(chalk.bold.white(`${idx + 1}. ${c.desiredOutcome}`));

                  // Progress bar
                  if (c.progress > 0) {
                    console.log(chalk.cyan(`   ${getProgressBar(c.progress)}`));
                  }

                  // Metadata line
                  const dueDate = formatDate(c.dueDate);
                  console.log(chalk.dim(`   ${GLYPHS.chart} ${c.chartId} | ${dueDate} | Level ${c.level}`));

                  // Action steps if available
                  if (c.actionSteps && c.actionSteps.length > 0) {
                    const completed = c.actionSteps.filter((a: any) => a.completed).length;
                    const total = c.actionSteps.length;
                    console.log(chalk.dim(`   Actions: ${completed}/${total} complete`));
                  }

                  console.log(''); // Spacing between charts
                });
            }
        } catch(e: any) {
            process.stdout.write('\x1B[1A\x1B[2K'); // Clear "thinking" line
            console.log(formatError(e.message));
        }
      break;

    case 'web':
        try {
            requiresFeature(config.engine, 'webUI');

            const registry = getChartRegistry();
            const chartPath = resolveChartPath({
              explicitPath: config.coaiaMemoryPath,
              sessionId: currentSessionId,
              projectRoot,
            });

            // Check if visualizer already running for this chart
            const existing = registry.getByMemoryPath(chartPath);
            if (existing?.visualizerPid) {
                const url = `http://localhost:${existing.port}`;
                console.log(chalk.yellow(`📊 Chart visualizer already running at ${url}`));
                // Reopen browser
                const openCmd = process.platform === 'darwin' ? 'open' :
                               process.platform === 'win32' ? 'start' : 'xdg-open';
                spawn(openCmd, [url], { stdio: 'ignore', detached: true }).unref();
                break;
            }

            console.log(chalk.dim(`📊 Launching chart visualizer...`));
            console.log(chalk.dim(`   Chart: ${chartPath}`));

            // Register chart and allocate port
            const chartId = currentSessionId || `chart-${Date.now()}`;
            const session = registry.register({
                chartId,
                memoryPath: chartPath,
                metadata: { sessionId: currentSessionId, projectRoot }
            });

            // Spawn coaia-visualizer
            const visualizer = spawn('npx', [
              '-y',
              'coaia-visualizer',
              '--memory-path',
              chartPath,
              '--port',
              session.port.toString()
            ], {
              stdio: 'inherit',
              detached: true,
              cwd: process.cwd()
            });

            visualizer.unref(); // Allow parent to exit

            // Track visualizer PID
            if (visualizer.pid) {
                registry.setVisualizerPid(chartId, visualizer.pid);
            }

            // Wait a moment then open browser
            setTimeout(() => {
              const url = `http://localhost:${session.port}`;
              console.log(chalk.cyan(`\n🌐 Chart visualizer running at ${url}`));
              console.log(chalk.dim(`   Chart ID: ${chartId}`));
              console.log(chalk.dim(`   Use /contexts to see all active charts\n`));

              // Auto-open browser (platform-specific)
              const openCmd = process.platform === 'darwin' ? 'open' :
                             process.platform === 'win32' ? 'start' : 'xdg-open';
              spawn(openCmd, [url], { stdio: 'ignore', detached: true }).unref();
            }, 2000);

        } catch(e: any) {
            console.log(formatError(e.message));
        }
      break;

    case 'chart':
        try {
            requiresFeature(config.engine, 'charts');
            const coaia = getCoaiaClient({ sessionId: currentSessionId, projectRoot });

            const subCmd = args[0]?.toLowerCase();

            switch (subCmd) {
              case 'create':
                // /chart create <outcome> | <reality>
                const createArgs = args.slice(1).join(' ').split('|').map(s => s.trim());
                if (createArgs.length < 2) {
                  console.log(formatError('Usage: /chart create <desired outcome> | <current reality>'));
                  break;
                }

                const [desiredOutcome, currentReality] = createArgs;
                console.log(formatThinking());

                const newChart = await coaia.createChart(desiredOutcome, currentReality);
                process.stdout.write('\x1B[1A\x1B[2K');

                console.log(formatSuccess(`Chart created: ${newChart.chartId}`));
                console.log(chalk.dim(`   Outcome: ${desiredOutcome}`));
                console.log(chalk.dim(`   Reality: ${currentReality}`));
                break;

              case 'add-action':
              case 'action':
                // /chart add-action <title> | <reality>
                const actionArgs = args.slice(1).join(' ').split('|').map(s => s.trim());
                if (actionArgs.length < 2) {
                  console.log(formatError('Usage: /chart add-action <action title> | <current reality>'));
                  break;
                }

                const [actionTitle, actionReality] = actionArgs;
                const charts = await coaia.listActiveCharts();
                if (charts.length === 0) {
                  console.log(formatError('No active charts. Create one with /chart create'));
                  break;
                }

                const targetChart = charts[0]; // Use first chart
                console.log(formatThinking());

                await coaia.addActionStep(targetChart.chartId, actionTitle, actionReality);
                process.stdout.write('\x1B[1A\x1B[2K');

                console.log(formatSuccess(`Action added to ${targetChart.chartId}`));
                console.log(chalk.dim(`   Action: ${actionTitle}`));
                break;

              case 'complete':
                // /chart complete <action-name>
                const actionToComplete = args.slice(1).join(' ');
                if (!actionToComplete) {
                  console.log(formatError('Usage: /chart complete <action-name>'));
                  break;
                }

                const activeCharts = await coaia.listActiveCharts();
                if (activeCharts.length === 0) {
                  console.log(formatError('No active charts'));
                  break;
                }

                const chart = activeCharts[0];
                console.log(formatThinking());

                await coaia.toggleActionCompletion(chart.chartId, actionToComplete);
                process.stdout.write('\x1B[1A\x1B[2K');

                console.log(formatSuccess(`Toggled completion for: ${actionToComplete}`));
                break;

              case 'telescope':
                // /chart telescope <action-name>
                const actionToTelescope = args.slice(1).join(' ');
                if (!actionToTelescope) {
                  console.log(formatError('Usage: /chart telescope <action-name>'));
                  break;
                }

                console.log(chalk.yellow(`🔭 Telescoping "${actionToTelescope}" into sub-chart...`));
                console.log(chalk.dim(`   (Feature planned - will create hierarchical sub-chart)`));
                break;

              default:
                console.log(formatError(
                  'Usage:\n' +
                  '  /chart create <outcome> | <reality>\n' +
                  '  /chart add-action <title> | <reality>\n' +
                  '  /chart complete <action-name>\n' +
                  '  /chart telescope <action-name>'
                ));
            }
        } catch(e: any) {
            process.stdout.write('\x1B[1A\x1B[2K');
            console.log(formatError(e.message));
        }
      break;

    case 'beat':
      const beatDesc = args.join(' ');
      if (!beatDesc) {
        console.log(formatError('Usage: /beat <description>'));
      } else {
        const coaia = getCoaiaClient({ sessionId: currentSessionId, projectRoot });
        coaia.createNarrativeBeat({
          chartId: 'default',
          description: beatDesc,
          act: 2,
          drammaticType: 'rising_action',
          perspective_types: ['engineer', 'ceremony', 'story_engine'],
        }).then((beat: any) => {
          console.log(formatSuccess(`Beat created: ${beat.id}`));
          console.log('');
          rl.prompt();
        }).catch((e: any) => {
            console.log(formatError(e.message));
            rl.prompt();
        });
        return true;
      }
      break;

    case 'trace':
      console.log(tracer.formatTraceForDisplay());
      break;

    case 'contexts':
        try {
            requiresFeature(config.engine, 'multiChart');
            const registry = getChartRegistry();
            const sessions = registry.listAll();
            const focused = registry.getFocused();

            if (sessions.length === 0) {
                console.log(chalk.dim('📊 No active chart contexts'));
            } else {
                console.log(chalk.cyan(`\n📊 Active Chart Contexts (${sessions.length}):\n`));
                sessions.forEach((session, idx) => {
                  const isFocused = focused?.chartId === session.chartId;
                  const marker = isFocused ? chalk.green('→ ') : '  ';
                  const status = isFocused ? chalk.green('[FOCUSED]') : '';

                  console.log(`${marker}${idx + 1}. ${chalk.bold(session.chartId)} ${status}`);
                  console.log(chalk.dim(`   Path: ${session.memoryPath}`));
                  console.log(chalk.dim(`   Port: ${session.port}`));
                  if (session.metadata.desiredOutcome) {
                    console.log(chalk.dim(`   Outcome: ${session.metadata.desiredOutcome}`));
                  }
                  console.log('');
                });
            }
        } catch(e: any) {
            console.log(formatError(e.message));
        }
      break;

    case 'focus':
        try {
            requiresFeature(config.engine, 'multiChart');
            const chartIdToFocus = args[0];
            if (!chartIdToFocus) {
                console.log(formatError('Usage: /focus <chart-id>'));
                break;
            }

            const registry = getChartRegistry();
            registry.focus(chartIdToFocus);
            console.log(formatSuccess(`Focused on chart: ${chartIdToFocus}`));
        } catch(e: any) {
            console.log(formatError(e.message));
        }
      break;

    case 'registry':
        try {
            requiresFeature(config.engine, 'multiChart');
            const registry = getChartRegistry();
            const stats = registry.getStats();

            console.log(chalk.cyan('\n📊 Chart Registry Status:\n'));
            console.log(chalk.dim(`   Total Sessions: ${stats.totalSessions}`));
            console.log(chalk.dim(`   Active Ports: ${stats.activePorts.join(', ') || 'none'}`));
            console.log(chalk.dim(`   Focused Chart: ${stats.focusedChart || 'none'}`));
            if (stats.oldestSession) {
                console.log(chalk.dim(`   Oldest Session: ${stats.oldestSession}`));
            }
            console.log('');
        } catch(e: any) {
            console.log(formatError(e.message));
        }
      break;

    case 'link':
        try {
            requiresFeature(config.engine, 'multiChart');
            const [chartA, chartB] = args;
            if (!chartA || !chartB) {
                console.log(formatError('Usage: /link <chart-a> <chart-b>'));
                break;
            }

            const contextManager = getMultiChartContext();
            contextManager.addDependency(chartA, chartB);
            console.log(formatSuccess(`Created dependency: ${chartA} → ${chartB}`));
            console.log(chalk.dim(`   ${chartA} depends on ${chartB}`));
        } catch(e: any) {
            console.log(formatError(e.message));
        }
      break;

    case 'progress':
        try {
            requiresFeature(config.engine, 'multiChart');
            const contextManager = getMultiChartContext();
            console.log(formatThinking());

            const progress = await contextManager.getUnifiedProgress();
            process.stdout.write('\x1B[1A\x1B[2K');

            console.log(chalk.cyan('\n📊 Unified Progress Across All Charts:\n'));
            console.log(chalk.dim(`   Total Charts: ${progress.totalCharts}`));
            console.log(chalk.dim(`   Total Actions: ${progress.totalActions}`));
            console.log(chalk.dim(`   Completed: ${progress.completedActions}`));
            console.log(chalk.cyan(`   ${getProgressBar(progress.overallProgress)}`));
            console.log('');

            if (Object.keys(progress.byChart).length > 0) {
                console.log(chalk.dim('Per-Chart Progress:'));
                for (const [chartId, stats] of Object.entries(progress.byChart)) {
                    console.log(chalk.dim(`   ${chartId}:`));
                    console.log(chalk.cyan(`     ${getProgressBar(stats.progress)}`));
                    console.log(chalk.dim(`     ${stats.completedCount}/${stats.actionCount} actions`));
                }
                console.log('');
            }
        } catch(e: any) {
            process.stdout.write('\x1B[1A\x1B[2K');
            console.log(formatError(e.message));
        }
      break;

    case 'move':
        try {
            requiresFeature(config.engine, 'multiChart');
            const [actionName, fromChart, toChart] = args;
            if (!actionName || !fromChart || !toChart) {
                console.log(formatError('Usage: /move <action> <from-chart> <to-chart>'));
                break;
            }

            const contextManager = getMultiChartContext();
            console.log(formatThinking());

            await contextManager.copyAction(fromChart, toChart, actionName);
            process.stdout.write('\x1B[1A\x1B[2K');

            console.log(formatSuccess(`Copied action: ${actionName}`));
            console.log(chalk.dim(`   From: ${fromChart}`));
            console.log(chalk.dim(`   To: ${toChart}`));
        } catch(e: any) {
            process.stdout.write('\x1B[1A\x1B[2K');
            console.log(formatError(e.message));
        }
      break;

    case 'merge':
        try {
            requiresFeature(config.engine, 'multiChart');
            const [workingChart, mainChart] = args;
            if (!workingChart || !mainChart) {
                console.log(formatError('Usage: /merge <working-chart> <main-chart>'));
                break;
            }

            const contextManager = getMultiChartContext();
            console.log(formatThinking());

            const result = await contextManager.mergeProgress(workingChart, mainChart);
            process.stdout.write('\x1B[1A\x1B[2K');

            console.log(formatSuccess('Merge complete'));
            console.log(chalk.dim(`   Merged: ${result.merged} actions`));
            if (result.skipped > 0) {
                console.log(chalk.yellow(`   Skipped: ${result.skipped} actions`));
            }
        } catch(e: any) {
            process.stdout.write('\x1B[1A\x1B[2K');
            console.log(formatError(e.message));
        }
      break;

    case 'deps':
    case 'dependencies':
        try {
            requiresFeature(config.engine, 'multiChart');
            const contextManager = getMultiChartContext();
            const chartIdForDeps = args[0];

            const deps = contextManager.getDependencies(chartIdForDeps);
            if (deps.length === 0) {
                console.log(chalk.dim('📊 No chart dependencies'));
            } else {
                console.log(chalk.cyan(`\n📊 Chart Dependencies (${deps.length}):\n`));
                deps.forEach((dep, idx) => {
                    console.log(`   ${idx + 1}. ${chalk.bold(dep.from)} → ${chalk.bold(dep.to)}`);
                    if (dep.actionStep) {
                        console.log(chalk.dim(`      Action: ${dep.actionStep}`));
                    }
                });
                console.log('');

                // Check for cycles
                const cycles = contextManager.detectCycles();
                if (cycles.length > 0) {
                    console.log(chalk.red('⚠️  Dependency Cycles Detected:'));
                    cycles.forEach(cycle => {
                        console.log(chalk.red(`   ${cycle.join(' → ')}`));
                    });
                    console.log('');
                }

                // Show critical path
                const criticalPath = contextManager.getCriticalPath();
                if (criticalPath.length > 0) {
                    console.log(chalk.cyan('Critical Path:'));
                    console.log(chalk.dim(`   ${criticalPath.join(' → ')}`));
                    console.log('');
                }
            }
        } catch(e: any) {
            console.log(formatError(e.message));
        }
      break;

    case 'config':
      console.log(chalk.dim('configuration:'));
      console.log(chalk.dim(JSON.stringify(config, null, 2)));
      break;

    case 'doctor':
    case 'platform':
      // Same report as `miadi-code doctor`, without leaving the session.
      await runDoctor();
      break;

    case 'stc':
      // Delegate to STC command handler
      await handleSTCCommand(command, projectRoot);
      break;

    case 'dashboard':
    case 'ui':
      try {
        requiresFeature(config.engine, 'charts');
        const dashboard = new StructuralTensionDashboard(); 
        
        // COMPLETELY ISOLATE STDIN
        const listeners = rl.listeners('line');
        rl.removeAllListeners('line');
        rl.pause();
        
        await dashboard.start();
        
        // RESTORE LISTENERS
        rl.resume();
        listeners.forEach(l => rl.on('line', l as any));
        rl.prompt();
      } catch (e: any) {
        console.log(formatError(e.message));
      }
      break;

    case 'pde':
    case 'decompose':
      // Delegate to PDE command handler
      const pdeResult = await handlePDECommand(command, projectRoot);
      console.log(pdeResult);
      break;

    case 'clear':
      clearSessions();
      console.log(formatSuccess('sessions cleared'));
      break;

    case 'history': {
      if (!currentSessionId) {
        console.log(chalk.dim('no active session — start a conversation first'));
        break;
      }
      const historyMsgs = loadHistory(currentSessionId);
      if (historyMsgs.length === 0) {
        console.log(chalk.dim('no chat history for this session'));
      } else {
        console.log(formatHistoryReplay(historyMsgs));
      }
      break;
    }

    default:
      console.log(formatError(`unknown command: /${cmd}`));
      console.log(formatHelpText());
  }

  console.log('');
  rl.prompt();
  return true;
}

// ═══════════════════════════════════════════════════════════════════
// Slash Commands (New version supporting MultilineInput)
// ═══════════════════════════════════════════════════════════════════

async function handleSlashCommandNew(
  command: string,
  config: MiadiConfig,
  projectRoot: string,
  currentSessionId: string | undefined,
  tracer: ReturnType<typeof getTracer>,
  multilineInput: MultilineInput | null,
  rl: Interface | null,
  runtimeAddDirs: string[]
): Promise<boolean> {
  const [cmd, ...args] = command.slice(1).split(/\s+/);

  switch (cmd.toLowerCase()) {
    case 'exit':
    case 'quit':
    case 'q':
      return false;

    case 'help':
    case 'h':
    case '?':
      console.log(formatHelpText());
      break;

    case 'session':
      if (currentSessionId) {
        console.log(chalk.dim(`current session: ${currentSessionId}`));
        console.log(chalk.dim(`project: ${projectRoot}`));
        console.log(chalk.dim(`engine: ${config.engine}`));
        console.log(chalk.dim(`model: ${config.model}`));
      } else {
        console.log(chalk.dim('no active session'));
      }
      break;

    case 'sessions':
      const sessions = listSessions();
      if (sessions.length === 0) {
        console.log(chalk.dim('no saved sessions'));
      } else {
        console.log(chalk.dim(`saved sessions (${sessions.length}):`));
        for (const s of sessions.slice(-10)) {
          const marker = s.id === currentSessionId ? chalk.green('→ ') : '  ';
          const msgs = s.messageCount ? `${s.messageCount} msgs` : 'no msgs';
          console.log(chalk.dim(`${marker}${s.id.slice(0, 12)}... | ${s.engine} | ${msgs} | ${s.startedAt}`));
        }
      }
      break;

    case 'perspective':
    case 'universe': // accepted alias of /perspective
      const perspective = args[0] as PerspectiveType | undefined;
      if (perspective && ['engineer', 'ceremony', 'story_engine'].includes(perspective)) {
        console.log(formatSuccess(`Focus set to the ${perspective} perspective`));
      } else {
        console.log(chalk.dim('Available: engineer, ceremony, story_engine'));
      }
      break;

    case 'position':
      const position: NarrativePosition = {
        currentAct: 2,
        currentPhase: 'confrontation',
        beatCount: 5,
        recentBeats: [],
        activeThemes: ['integration', 'emergence'],
        characterArcs: {},
      };
      console.log(formatNarrativePosition(position));
      break;

    case 'charts':
      try {
        requiresFeature(config.engine, 'charts');
        console.log(formatThinking());

        const coaia = getCoaiaClient({ sessionId: currentSessionId, projectRoot });
        const charts = await coaia.listActiveCharts();
        process.stdout.write('\x1B[1A\x1B[2K');

        if (charts.length === 0) {
          console.log(chalk.dim('no active charts'));
          console.log(chalk.dim('create one with: /chart create My Goal | Current reality'));
        } else {
          console.log(chalk.bold.cyan('📊 Active Charts:\n'));
          for (const chart of charts) {
            const outcome = chart.desiredOutcome.observation || 'Unnamed';
            const progress = chart.progress?.overall || 0;
            console.log(chalk.bold(`  ${outcome}`));
            console.log(chalk.dim(`  Progress: ${getProgressBar(progress)}`));
            console.log(chalk.dim(`  Actions: ${chart.actions?.length || 0}`));
            console.log('');
          }
        }
      } catch (e: any) {
        console.log(formatError(e.message));
      }
      break;

    case 'config':
      console.log(chalk.dim('configuration:'));
      console.log(chalk.dim(JSON.stringify(config, null, 2)));
      break;

    case 'stc':
      await handleSTCCommand(command, projectRoot);
      break;

    case 'dashboard':
    case 'ui':
      try {
        requiresFeature(config.engine, 'charts');
        const dashboard = new StructuralTensionDashboard();
        
        // Pause the appropriate input handler
        if (multilineInput) {
          multilineInput.pause();
        } else if (rl) {
          const listeners = rl.listeners('line');
          rl.removeAllListeners('line');
          rl.pause();
          
          await dashboard.start();
          
          rl.resume();
          listeners.forEach(l => rl.on('line', l as any));
          rl.prompt();
          break;
        }
        
        await dashboard.start();
        
        // Resume multiline input
        if (multilineInput) {
          multilineInput.resume();
        }
      } catch (e: any) {
        console.log(formatError(e.message));
      }
      break;

    case 'pde':
    case 'decompose':
      const pdeResult = await handlePDECommand(command, projectRoot);
      console.log(pdeResult);
      break;

    case 'clear':
      clearSessions();
      console.log(formatSuccess('sessions cleared'));
      break;

    case 'history': {
      if (!currentSessionId) {
        console.log(chalk.dim('no active session — start a conversation first'));
        break;
      }
      const historyMsgs = loadHistory(currentSessionId);
      if (historyMsgs.length === 0) {
        console.log(chalk.dim('no chat history for this session'));
      } else {
        console.log(formatHistoryReplay(historyMsgs));
      }
      break;
    }

    case 'add-dir': {
      const dirArg = command.slice(command.indexOf(cmd) + cmd.length).trim();
      if (!dirArg) {
        console.log(chalk.dim('usage: /add-dir <directory>'));
        if (runtimeAddDirs.length > 0) {
          console.log(chalk.dim(`\ncurrent additional dirs:`));
          for (const d of runtimeAddDirs) {
            console.log(chalk.dim(`  📁 ${d}`));
          }
        }
        break;
      }
      const resolved = path.resolve(dirArg);
      try {
        const stat = fs.statSync(resolved);
        if (!stat.isDirectory()) {
          console.log(formatError(`not a directory: ${resolved}`));
          break;
        }
      } catch {
        console.log(formatError(`directory not found: ${resolved}`));
        break;
      }
      if (!runtimeAddDirs.includes(resolved)) {
        runtimeAddDirs.push(resolved);
      }
      console.log(formatSuccess(`added directory: ${resolved}`));
      console.log(chalk.dim(`total additional dirs: ${runtimeAddDirs.length}`));
      break;
    }

    default:
      console.log(formatError(`unknown command: /${cmd}`));
      console.log(formatHelpText());
  }

  console.log('');
  return true;
}


// ═══════════════════════════════════════════════════════════════════
// Non-Interactive Mode (Single Prompt)
// ═══════════════════════════════════════════════════════════════════

export async function runSinglePrompt(prompt: string, options: CliOptions = {}): Promise<void> {
  const config = loadConfig();
  const projectRoot = options.projectRoot
    ? path.resolve(options.projectRoot)
    : process.cwd();

  if (options.engine) config.engine = options.engine;
  if (options.model) config.model = options.model;
  if (options.yolo !== undefined) config.yoloMode = options.yolo;

  const rawMode = options.raw ?? false;

  // Initialize tracer
  const tracer = getTracer({
    langfusePublicKey: config.langfusePublicKey,
    langfuseSecretKey: config.langfuseSecretKey,
    langfuseHost: config.langfuseHost,
  });

  const sessionId = typeof options.resume === 'string' ? options.resume : undefined;
  tracer.startTrace(sessionId || generateSessionId());

  try {
    // Process through Three Perspectives
    const userEvent = createUserPromptEvent(prompt);
    const perspectiveState = processThreePerspectives(userEvent);
    tracer.logPerspectiveAnalysis(perspectiveState);

    if (!rawMode) {
      console.log(formatPerspectiveAnalysis(perspectiveState));
      console.log('');
    }

    // Run engine
    const result = await runEngine({
      prompt,
      config,
      sessionId,
      projectRoot,
      additionalDirs: options.addDirs,
      // `--raw` means "skip perspective processing", so it also means the identity
      // does not steer the answer — the escape hatch stays a real one.
      // Single-shot gets the same boot awareness the interactive path has —
      // a one-prompt run should not be a less-informed agent.
      systemPrompt: options.raw ? undefined : buildSystemPrompt(perspectiveState, {
        self: selfKnowledgeBlock(describeSelf(projectRoot)),
        platform: await probePlatform(1500).catch(() => undefined),
      }),
    });

    // Save session
    if (result.sessionId) {
      const coaiaMemoryPath = resolveChartPath({
        explicitPath: config.coaiaMemoryPath,
        sessionId: result.sessionId,
        projectRoot,
      });
      const meta: SessionMeta = {
        id: result.sessionId,
        startedAt: new Date().toISOString(),
        model: config.model,
        engine: config.engine,
        projectRoot,
        perspectiveState,
        coaiaMemoryPath,
      };
      rememberSession(meta);
      emitSessionEvent({
        canonicalEvent: 'session.start',
        sessionId: meta.id,
        engine: config.engine,
        model: config.model,
        projectRoot,
        extra: { mode: 'single-prompt' },
      });
    }

    // Create and log beat
    const beat = createStoryBeatFromEvent(userEvent, perspectiveState);
    tracer.logBeatCreation(beat);

    // Display output
    const rendered = renderEventsToText(result.events);
    console.log(rendered);

    // Persist chat history
    const effectiveSessionId = result.sessionId || sessionId;
    if (effectiveSessionId) {
      saveUserMessage(effectiveSessionId, prompt);
      saveAssistantMessage(
        effectiveSessionId,
        rendered || '',
        result.events,
        perspectiveState,
      );
      updateSessionMessageCount(effectiveSessionId);
    }

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(formatError(message));
    process.exit(1);
  }
}

// ═══════════════════════════════════════════════════════════════════
// Webhook Handler Mode (for .github-hooks integration)
// ═══════════════════════════════════════════════════════════════════

export async function handleWebhookPayload(
  payload: string,
  eventType: string,
  options: CliOptions = {},
  correlationHeaders?: Record<string, string>
): Promise<void> {
  const config = loadConfig();
  
  // Initialize tracer
  const tracer = getTracer({
    langfusePublicKey: config.langfusePublicKey,
    langfuseSecretKey: config.langfuseSecretKey,
    langfuseHost: config.langfuseHost,
  });

  // Use external trace ID if provided via correlation headers
  const externalTraceId = correlationHeaders?.['X-Narrative-Trace-Id'] || correlationHeaders?.['x-narrative-trace-id'];
  const storyId = correlationHeaders?.['X-Story-Id'] || correlationHeaders?.['x-story-id'];
  const sessionId = correlationHeaders?.['X-Session-Id'] || correlationHeaders?.['x-session-id'] || generateSessionId();

  if (externalTraceId) {
    tracer.startTraceFromHeaders(externalTraceId, sessionId, storyId);
  } else {
    tracer.startTrace(sessionId, storyId);
  }

  try {
    const parsedPayload = JSON.parse(payload);
    
    // Create webhook event
    const webhookEvent = {
      eventId: `webhook_${Date.now()}`,
      eventType,
      action: parsedPayload.action,
      payload: parsedPayload,
      timestamp: new Date().toISOString(),
      source: 'webhook' as const,
      correlationHeaders: correlationHeaders || {},
    };

    // Process through three perspectives
    const perspectiveState = processThreePerspectives(webhookEvent);
    tracer.logPerspectiveAnalysis(perspectiveState);

    // Display analysis
    console.log(formatPerspectiveAnalysis(perspectiveState));

    // Create story beat
    const beat = createStoryBeatFromEvent(webhookEvent, perspectiveState);
    tracer.logBeatCreation(beat);
    console.log(formatStoryBeat(beat));

  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(formatError(`Webhook processing error: ${message}`));
    process.exit(1);
  }
}
