/**
 * Formatting & Display Utilities for Miadi-Code
 * Rich terminal output with glyphs and colors
 */

import chalk from 'chalk';
import { 
  GLYPHS, 
  AGENT_NAMES, 
  PerspectiveType, 
  ThreePerspectiveState, 
  EngineEvent,
  StoryBeat,
  NarrativePosition,
  ChatMessage 
} from './types.js';

// ═══════════════════════════════════════════════════════════════════
// Header & Branding
// ═══════════════════════════════════════════════════════════════════

export function formatHeader(
  projectRoot: string, 
  sessionId?: string, 
  engine?: string
): string {
  const lines = [
    chalk.bold.magenta('━'.repeat(60)),
    chalk.bold.magenta(`${GLYPHS.miadi} MIADI-CODE`) + 
      chalk.dim(` - Three-Perspective Terminal Agent`),
    chalk.dim(`  ${GLYPHS.mia} Mia | ${GLYPHS.miette} Miette | ${GLYPHS.ava} Ava`),
    chalk.bold.magenta('━'.repeat(60)),
    chalk.dim(`📁 project: ${projectRoot}`),
  ];
  
  if (sessionId) {
    lines.push(chalk.dim(`🔗 session: ${sessionId.slice(0, 12)}...`));
  }
  if (engine) {
    lines.push(chalk.dim(`⚙️  engine: ${engine}`));
  }
  
  lines.push(chalk.bold.magenta('━'.repeat(60)));
  return lines.join('\n');
}

export function formatHelpText(): string {
  return `
${chalk.bold('Commands:')}
  ${chalk.cyan('/help, /h, /?')}     Show this help
  ${chalk.cyan('/session')}          Show current session info
  ${chalk.cyan('/sessions')}         List saved sessions
  ${chalk.cyan('/history')}          Show chat history for current session
  ${chalk.cyan('/perspective <p>')}  Focus on a perspective (engineer|ceremony|story_engine)
  ${chalk.cyan('/position')}         Show narrative position
  ${chalk.cyan('/add-dir <path>')}   Add directory for tool access
  ${chalk.cyan('/config')}           Show configuration
  ${chalk.cyan('/doctor, /platform')} Probe Miadi platform surfaces and engines
  ${chalk.cyan('/exit, /q')}         Exit miadi-code

${chalk.bold('Chart Commands:' + chalk.dim(' (Claude engine only)'))}
  ${chalk.cyan('/charts')}           List active structural tension charts
  ${chalk.cyan('/chart create')}     Create new chart: outcome | reality
  ${chalk.cyan('/chart add-action')} Add action step: title | reality
  ${chalk.cyan('/chart complete')}   Toggle action completion
  ${chalk.cyan('/web')}              Launch chart visualizer in browser
  ${chalk.cyan('/beat <desc>')}      Create a narrative beat
  ${chalk.cyan('/dashboard, /ui')}   Interactive TUI dashboard

${chalk.bold('STC Workspace Commands:')}
  ${chalk.cyan('/stc help')}         Show all STC commands
  ${chalk.cyan('/stc config list')}  List workspace mappings
  ${chalk.cyan('/stc config add')}   Add: /stc config add owner/repo /path
  ${chalk.cyan('/stc load [repo]')}  Load STC files from workspace
  ${chalk.cyan('/stc status')}       Show workspace status
  ${chalk.cyan('/stc observe')}      Add observation to current reality
  ${chalk.cyan('/stc action add')}   Add action step
  ${chalk.cyan('/stc goal')}         Show STCGOAL.md contents
  ${chalk.cyan('/stc issue')}        Show STCISSUE.md contents
  ${chalk.cyan('/stc mastery')}      Show STCMASTERY.md contents

${chalk.bold('PDE (Prompt Decomposition Engine):')}
  ${chalk.cyan('/pde help')}         Show all PDE commands
  ${chalk.cyan('/pde decompose')}    Full 5-layer decomposition
  ${chalk.cyan('/pde quick')}        Quick summary view
  ${chalk.cyan('/pde intents')}      Extract intents only
  ${chalk.cyan('/pde wheel')}        Medicine Wheel mapping
  ${chalk.cyan('/pde plan')}         Generate execution plan
  ${chalk.cyan('/pde check')}        Check prompt complexity

${chalk.bold('Multi-Chart:' + chalk.dim(' (Claude engine only)'))}
  ${chalk.cyan('/contexts')}         List all active chart contexts
  ${chalk.cyan('/focus <chart>')}    Switch to specific chart context
  ${chalk.cyan('/registry')}         Show chart registry stats
  ${chalk.cyan('/progress')}         Show unified progress across charts
  ${chalk.cyan('/link <a> <b>')}     Create chart dependency
  ${chalk.cyan('/move <act> <f> <t>')} Copy action between charts
  ${chalk.cyan('/merge <w> <m>')}    Merge working chart to main
  ${chalk.cyan('/deps [chart]')}     Show dependencies & critical path

${chalk.bold('Engines:')}
  ${chalk.dim('--claude')}   Use Claude CLI (default, full features)
  ${chalk.dim('--gemini')}   Use Gemini CLI (no charts)
  ${chalk.dim('--copilot')}  Use GitHub Copilot (no charts)
  ${chalk.dim('--ollama')}   Use Ollama local models (no charts)

${chalk.bold('Modes:')}
  ${chalk.dim('--yolo')}     Auto-approve all actions
  ${chalk.dim('--raw')}      Show raw output (skip processing)
`;
}

// ═══════════════════════════════════════════════════════════════════
// Perspective Formatting
// ═══════════════════════════════════════════════════════════════════

export function formatPerspectiveAnalysis(state: ThreePerspectiveState): string {
  const lines = [
    chalk.bold.blue('━━━ Three-Perspective Analysis ━━━'),
    '',
    formatPerspectiveReading('engineer', state.engineer),
    formatPerspectiveReading('ceremony', state.ceremony),
    formatPerspectiveReading('story_engine', state.storyEngine),
    '',
    chalk.bold(`${GLYPHS.success} Lead Perspective: `) + 
      formatPerspectiveTag(state.leadPerspective),
    chalk.dim(`Coherence: ${(state.coherenceScore * 100).toFixed(0)}%`),
  ];
  
  return lines.join('\n');
}

function formatPerspectiveReading(perspective: PerspectiveType, p: { intent: string; confidence: number }): string {
  const glyph = getPerspectiveGlyph(perspective);
  const agent = AGENT_NAMES[perspective];
  const bar = renderProgressBar(p.confidence, 10);
  
  return `${glyph} ${chalk.bold(agent)}: ${p.intent} ${bar}`;
}

function formatPerspectiveTag(perspective: PerspectiveType): string {
  const glyph = getPerspectiveGlyph(perspective);
  const agent = AGENT_NAMES[perspective];
  
  switch (perspective) {
    case 'engineer':
      return chalk.cyan(`${glyph} ${agent}`);
    case 'ceremony':
      return chalk.green(`${glyph} ${agent}`);
    case 'story_engine':
      return chalk.magenta(`${glyph} ${agent}`);
  }
}

function getPerspectiveGlyph(perspective: PerspectiveType): string {
  switch (perspective) {
    case 'engineer': return GLYPHS.engineer;
    case 'ceremony': return GLYPHS.ceremony;
    case 'story_engine': return GLYPHS.storyEngine;
  }
}

// ═══════════════════════════════════════════════════════════════════
// Narrative Formatting
// ═══════════════════════════════════════════════════════════════════

export function formatNarrativePosition(position: NarrativePosition): string {
  const actGlyph = position.currentAct === 1 ? GLYPHS.act1 
                 : position.currentAct === 2 ? GLYPHS.act2 
                 : GLYPHS.act3;
  
  const lines = [
    chalk.bold.yellow('━━━ Narrative Position ━━━'),
    '',
    `${actGlyph} Act ${position.currentAct}: ${position.currentPhase}`,
    chalk.dim(`Beats: ${position.beatCount}`),
    '',
  ];
  
  if (position.activeThemes.length > 0) {
    lines.push(chalk.dim('Active Themes:'));
    position.activeThemes.forEach(t => lines.push(chalk.dim(`  • ${t}`)));
    lines.push('');
  }
  
  if (position.recentBeats.length > 0) {
    lines.push(chalk.dim('Recent Beats:'));
    position.recentBeats.slice(-3).forEach(b => {
      lines.push(formatBeatSummary(b));
    });
  }
  
  return lines.join('\n');
}

export function formatBeatSummary(beat: StoryBeat): string {
  const glyph = GLYPHS.beat;
  const leadGlyph = getPerspectiveGlyph(beat.leadPerspective);
  return chalk.dim(`  ${glyph} ${beat.id.slice(0, 8)}: ${beat.content.slice(0, 40)}... ${leadGlyph}`);
}

export function formatStoryBeat(beat: StoryBeat): string {
  const actGlyph = beat.act === 1 ? GLYPHS.act1 
                 : beat.act === 2 ? GLYPHS.act2 
                 : GLYPHS.act3;
  
  return `
${chalk.bold.yellow('━━━ Story Beat Created ━━━')}

${GLYPHS.beat} ${chalk.bold(beat.id)}
${actGlyph} Act ${beat.act} (${beat.phase})
${chalk.cyan(beat.narrativeFunction)}

${chalk.white(beat.content)}

${chalk.dim('Perspectives:')}
  ${GLYPHS.engineer} Engineer: ${beat.perspectives.engineer}
  ${GLYPHS.ceremony} Ceremony: ${beat.perspectives.ceremony}
  ${GLYPHS.storyEngine} Story: ${beat.perspectives.storyEngine}

${chalk.dim('Lead:')} ${formatPerspectiveTag(beat.leadPerspective)}
${chalk.dim('Coherence:')} ${(beat.coherence * 100).toFixed(0)}%
`;
}

// ═══════════════════════════════════════════════════════════════════
// Event Formatting
// ═══════════════════════════════════════════════════════════════════

export function renderEventsToText(events: EngineEvent[]): string {
  const parts: string[] = [];
  
  for (const evt of events) {
    if (evt.type === 'message' && evt.role === 'assistant') {
      parts.push(chalk.white(evt.text || evt.content || ''));
    } else if (evt.type === 'tool_use' && evt.tool_use) {
      parts.push(chalk.dim(`${GLYPHS.engineer} tool: ${evt.tool_use.name}`));
    } else if (evt.type === 'tool_result' && evt.tool_result) {
      if (evt.tool_result.error) {
        parts.push(chalk.red(`${GLYPHS.error} ${evt.tool_result.error}`));
      }
    } else if (evt.type === 'raw_text' && evt.text) {
      parts.push(chalk.white(evt.text));
    }
  }
  
  return parts.join('\n');
}

// ═══════════════════════════════════════════════════════════════════
// Utility Functions
// ═══════════════════════════════════════════════════════════════════

function renderProgressBar(value: number, width: number): string {
  const filled = Math.round(value * width);
  const empty = width - filled;
  return chalk.dim('[') + 
    chalk.green('█'.repeat(filled)) + 
    chalk.dim('░'.repeat(empty)) + 
    chalk.dim(']');
}

export function formatError(message: string): string {
  return chalk.red(`${GLYPHS.error} ${message}`);
}

export function formatSuccess(message: string): string {
  return chalk.green(`${GLYPHS.success} ${message}`);
}

export function formatWarning(message: string): string {
  return chalk.yellow(`${GLYPHS.warning} ${message}`);
}

export function formatInfo(message: string): string {
  return chalk.blue(`${GLYPHS.info} ${message}`);
}

export function formatThinking(): string {
  return chalk.dim(`${GLYPHS.thinking} thinking...`);
}

export function formatProcessing(perspective: PerspectiveType): string {
  const glyph = getPerspectiveGlyph(perspective);
  const agent = AGENT_NAMES[perspective];
  return chalk.dim(`${glyph} ${agent} processing...`);
}

// ═══════════════════════════════════════════════════════════════════
// Chat History Replay
// ═══════════════════════════════════════════════════════════════════

export function formatHistoryReplay(messages: ChatMessage[]): string {
  if (messages.length === 0) {
    return chalk.dim('(no previous messages)');
  }

  const lines: string[] = [];
  lines.push(chalk.bold.magenta('━'.repeat(60)));
  lines.push(chalk.bold.magenta(`${GLYPHS.miadi} Session History (${messages.length} messages)`));
  lines.push(chalk.bold.magenta('━'.repeat(60)));
  lines.push('');

  for (const msg of messages) {
    const time = new Date(msg.timestamp).toLocaleTimeString();

    if (msg.role === 'user') {
      lines.push(chalk.dim(`[${time}]`) + chalk.yellow(` ${GLYPHS.miadi} you> `) + chalk.white(msg.content));
    } else if (msg.role === 'assistant') {
      lines.push(chalk.dim(`[${time}]`) + chalk.cyan(` ${GLYPHS.mia} assistant>`));
      // Show abbreviated content (first 500 chars) to avoid flooding
      const preview = msg.content.length > 500
        ? msg.content.slice(0, 500) + chalk.dim('... (truncated)')
        : msg.content;
      lines.push(chalk.white(preview));
    } else if (msg.role === 'system') {
      lines.push(chalk.dim(`[${time}] system: ${msg.content}`));
    }
    lines.push('');
  }

  lines.push(chalk.bold.magenta('━'.repeat(60)));
  lines.push(chalk.dim('end of history — new messages below'));
  lines.push(chalk.bold.magenta('━'.repeat(60)));
  lines.push('');

  return lines.join('\n');
}
