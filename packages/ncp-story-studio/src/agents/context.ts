// Lattice context. The agent is given the story it is talking about, either
// whole or as a digest when the document is large.
import { orderedBeats, storyCompleteness } from '../schema/index.js'
import type { Story } from '../schema/types.js'

export const CONTEXT_START = '[NCP LATTICE DATA START]'
export const CONTEXT_END = '[NCP LATTICE DATA END]'

export interface LatticeContextOptions {
  /** `full` sends the document; `digest` sends an index of it. Default `full`. */
  mode?: 'full' | 'digest'
  /**
   * Switch to a digest automatically above this many characters. Default
   * 400000 — the studio's own seed story is ~80k, and sending a digest of the
   * story an agent is being asked about is the wrong default when the models
   * reading it carry a million tokens of context.
   */
  digestAbove?: number
}

export interface LatticeContext {
  text: string
  mode: 'full' | 'digest'
  characters: number
}

/** A compact index: ids, titles, and counts, with no prose bodies. */
export function storyDigest(story: Story): string {
  const lines: string[] = [
    `story: ${story.id} — ${story.title}`,
    story.genre ? `genre: ${story.genre}` : undefined,
    story.logline ? `logline: ${story.logline}` : undefined,
  ].filter((line): line is string => typeof line === 'string')

  const completeness = storyCompleteness(story)
  lines.push(`completeness: ${(completeness.overall * 100).toFixed(0)}%`)

  for (const narrative of story.narratives) {
    lines.push('', `narrative ${narrative.id} — ${narrative.title}`)
    lines.push(
      `  perspectives: ${narrative.subtext.perspectives
        .map((p) => `${p.id}${p.author_structural_pov ? `(${p.author_structural_pov})` : ''}`)
        .join(', ')}`,
    )
    lines.push(`  players: ${narrative.subtext.players.map((p) => `${p.id}=${p.name} [${p.role}]`).join(', ')}`)
    lines.push(`  dynamics: ${narrative.subtext.dynamics.map((d) => `${d.dynamic}=${d.vector}`).join(', ')}`)
    lines.push(
      `  storypoints: ${narrative.subtext.storypoints
        .map((s) => `${s.id}:${s.custom_appreciation ?? s.appreciation}`)
        .join(', ')}`,
    )
    lines.push('  storybeats:')
    for (const beat of orderedBeats(narrative)) {
      const tones = beat.tones
        ? ` tones=${beat.tones.abstraction}/${beat.tones.spatial}/${beat.tones.temporal}`
        : ' tones=none'
      const summary = beat.summary ? ` — ${beat.summary.slice(0, 120)}` : ''
      lines.push(`    ${beat.sequence}. ${beat.id} [${beat.appreciation}]${tones}${summary}`)
    }
    if (narrative.storytelling.moments.length > 0) {
      lines.push(
        `  moments: ${narrative.storytelling.moments.map((m) => `${m.id}${m.setting ? `@${m.setting}` : ''}`).join(', ')}`,
      )
    }
  }
  return lines.join('\n')
}

/** Wrap the story for the model in the markers the studio has always used. */
export function buildLatticeContext(story: Story, options?: LatticeContextOptions): LatticeContext {
  const requested = options?.mode ?? 'full'
  const digestAbove = options?.digestAbove ?? 400000
  const full = JSON.stringify(story, null, 2)
  const mode = requested === 'digest' || full.length > digestAbove ? 'digest' : 'full'
  const body = mode === 'full' ? full : storyDigest(story)
  const text = `${CONTEXT_START}\n${body}\n${CONTEXT_END}`
  return { text, mode, characters: text.length }
}
