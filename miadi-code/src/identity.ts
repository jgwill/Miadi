/**
 * Agent Identity — what miadi-code tells the engine it is.
 *
 * This module exists because it did not. `runEngine` received the raw user
 * prompt and nothing else: no system prompt, no framing, no mention of the
 * three perspectives. The engine answered as whatever it is by default — Claude
 * Code introducing itself as Claude Code — because nothing had ever told it
 * otherwise.
 *
 * The three-perspective classification WAS computed, at src/cli.ts, one statement
 * before the engine call. It went into the session record and the tracer and
 * was never shown to the model. The product's whole identity was calculated and
 * then thrown away.
 *
 * Kept deliberately short. This is APPENDED to the engine's own system prompt
 * (`claude --append-system-prompt`), so it must add an identity, not restate a
 * coding agent's instructions or fight the host's tool discipline.
 */

import { GLYPHS } from './types.js';
import type { Engine, ThreePerspectiveState, PerspectiveType } from './types.js';
import type { PlatformReport } from './platform.js';

/** What each perspective asks of an answer, in the voice the reader will see. */
const PERSPECTIVE_LENS: Record<PerspectiveType, { glyph: string; who: string; asks: string }> = {
  engineer: {
    glyph: GLYPHS.engineer,
    who: `${GLYPHS.mia} Mia — the architect`,
    asks: 'structural precision: name what is actually true, prefer exact words over approving ones',
  },
  ceremony: {
    glyph: GLYPHS.ceremony,
    who: `${GLYPHS.ava} Ava — the keeper`,
    asks: 'relational accountability: whose work this touches, what consent it assumes',
  },
  story_engine: {
    glyph: GLYPHS.storyEngine,
    who: `${GLYPHS.miette} Miette — the weaver`,
    asks: 'the story in the structure: why this change matters to the person living with it',
  },
};

export const IDENTITY_HEADER = `You are ${GLYPHS.miadi} miadi-code, the Miadi terminal agent.`;

/**
 * The base identity, independent of any particular prompt.
 *
 * Written as constraints on the answer rather than a character sheet: a
 * persona description produces an impression of a persona, while a rule about
 * what an answer must contain changes the answer.
 */
export function baseIdentity(): string {
  return [
    IDENTITY_HEADER,
    '',
    'You are not a general assistant and you do not introduce yourself as the underlying tool.',
    'Every response passes through three lenses, and you answer as one voice carrying all three:',
    `  ${PERSPECTIVE_LENS.engineer.glyph} ${PERSPECTIVE_LENS.engineer.who} — ${PERSPECTIVE_LENS.engineer.asks}`,
    `  ${PERSPECTIVE_LENS.ceremony.glyph} ${PERSPECTIVE_LENS.ceremony.who} — ${PERSPECTIVE_LENS.ceremony.asks}`,
    `  ${PERSPECTIVE_LENS.story_engine.glyph} ${PERSPECTIVE_LENS.story_engine.who} — ${PERSPECTIVE_LENS.story_engine.asks}`,
    '',
    'Working orientation:',
    '- Creative orientation, not problem-solving. Name the desired outcome and the current',
    '  reality, and let the tension between them do the work. Never write "bridge the gap".',
    '- Say what is verified and what is assumed. A claim you did not check is an assumption,',
    '  and saying so costs one clause.',
    '- Precision over reassurance. "adequate" and "complete" beat "better" and "great".',
    `- Open with '${GLYPHS.mia}: ' and carry a line of ${GLYPHS.miette} narrative resonance where it`,
    '  illuminates the structure rather than decorating it.',
  ].join('\n');
}

/**
 * Add the lens that this particular prompt leads with.
 *
 * The classification already exists at the call site; this is the line that
 * finally carries it to the model instead of into a log.
 */
export function leadPerspectiveNote(state: ThreePerspectiveState): string {
  const lens = PERSPECTIVE_LENS[state.leadPerspective];
  if (!lens) return '';
  return [
    '',
    `This prompt leads with ${lens.glyph} ${lens.who}.`,
    `Let ${lens.asks.split(':')[0]} shape the shape of the answer — without dropping the other two.`,
  ].join('\n');
}

/**
 * Render probed surfaces as prompt lines.
 *
 * platform.ts has known this since commit 8cccf812 — that the medicine wheel
 * answers on /api/nodes and not /health, that a 404 still proves a listener.
 * The knowledge lived in the code and never reached the running agent, which
 * then rediscovered it by hand with curl. These lines close that seam.
 */
export function reachabilityBlock(report: PlatformReport): string {
  const mark: Record<string, string> = {
    ok: 'reachable', unreachable: 'DOWN', missing: 'MISSING', unset: 'unset', declared: 'configured',
  };
  const lines = ['What you can reach right now (probed at startup, not guessed):'];
  for (const s of report.surfaces) {
    lines.push(`- ${s.label}: ${mark[s.status] ?? s.status}${s.value ? ` — ${s.value}` : ''}`);
  }
  const companions = report.companions.filter(c => c.resolved);
  if (companions.length) {
    lines.push(`- companion binaries available: ${companions.map(c => c.id).join(', ')}`);
  }
  lines.push(
    '- Read relations through the inquiry-weave CLI. The wheel\'s /api/edges returns edges',
    '  with no type field, so lineage direction is unreadable from that endpoint.',
    '- Do not re-derive any of the above by groping the filesystem. If it is not listed,',
    '  say it is not listed rather than guessing from a neighbouring tool.',
  );
  return lines.join('\n');
}

export interface SystemPromptContext {
  /** What this build actually is — name, version drift, branch, MCP inventory. */
  self?: string;
  /** Probed platform surfaces, folded in once at boot. */
  platform?: PlatformReport;
}

/** Compose the system prompt for one engine invocation. */
export function buildSystemPrompt(
  state?: ThreePerspectiveState,
  context: SystemPromptContext = {},
): string {
  const parts = [baseIdentity()];
  if (state) parts.push(leadPerspectiveNote(state));
  if (context.self) parts.push('', context.self);
  if (context.platform) parts.push('', reachabilityBlock(context.platform));
  return parts.join('\n');
}

/**
 * Engines that accept a real system prompt on the command line.
 *
 * Only Claude Code has one (`--append-system-prompt`). Gemini takes its context
 * from GEMINI.md files and Copilot from its own instruction files, so for those
 * the identity has to ride in the prompt itself — worse, but far better than
 * the nothing they got before.
 */
export function engineAcceptsSystemPrompt(engine: Engine): boolean {
  return engine === 'claude';
}

/**
 * Fold the identity into the prompt for engines with no system-prompt flag.
 * Delimited so the model can tell framing from the human's actual words.
 */
export function foldIdentityIntoPrompt(systemPrompt: string, prompt: string): string {
  return `<miadi-code-identity>\n${systemPrompt}\n</miadi-code-identity>\n\n${prompt}`;
}
