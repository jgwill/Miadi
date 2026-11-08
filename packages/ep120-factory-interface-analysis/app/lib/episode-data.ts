import 'server-only'

import { LangfuseClient } from '@langfuse/client'
import { Octokit } from '@octokit/rest'
import { z } from 'zod'

const TRACE_ID = '94e83f1094c14cc1aeaf3d3b2d94e120'
const PROMPT_NAME = 'miadi-ep120-fork-voice-layer-ingestion-261009'

const observationSchema = z.object({
  id: z.string(),
  name: z.string().nullable().optional(),
  type: z.string(),
  parentObservationId: z.string().nullable().optional(),
  startTime: z.coerce.date(),
  endTime: z.coerce.date().nullable().optional(),
})

const issueSchema = z.object({
  number: z.number(),
  title: z.string(),
  state: z.string(),
  html_url: z.string().url(),
  comments: z.number(),
  labels: z.array(z.object({ name: z.string().nullable().optional() }).passthrough()),
})

export type EpisodeEvidence = {
  langfuse: {
    status: 'live' | 'demo'
    observations: Array<{ id: string; name: string; type: string; parentId: string | null; duration: string }>
    prompt: { name: string; version: number; type: string; labels: string[] }
  }
  github: {
    status: 'live' | 'demo'
    issue: { number: number; title: string; state: string; url: string; comments: number; labels: string[] }
  }
}

const demoObservations = [
  { id: 'demo-root', name: 'Episode 120 research trace', type: 'SPAN', parentId: null, duration: '—' },
  { id: 'demo-voice', name: 'Fork voice layer', type: 'GENERATION', parentId: 'demo-root', duration: '—' },
  { id: 'demo-review', name: 'Jev evaluation pass', type: 'SPAN', parentId: 'demo-root', duration: '—' },
]

async function getLangfuseEvidence(): Promise<EpisodeEvidence['langfuse']> {
  const publicKey = process.env.MIADI_LANGFUSE_PUBLIC_KEY
  const secretKey = process.env.MIADI_LANGFUSE_SECRET_KEY
  if (!publicKey || !secretKey) {
    return { status: 'demo', observations: demoObservations, prompt: { name: PROMPT_NAME, version: 2, type: 'text', labels: ['draft'] } }
  }

  try {
    const client = new LangfuseClient({
      publicKey,
      secretKey,
      baseUrl: process.env.MIADI_LANGFUSE_BASE_URL ?? 'https://cloud.langfuse.com',
    })
    const [rawObservations, prompt] = await Promise.all([
      client.api.observations.getMany({ traceId: TRACE_ID, fields: 'core,basic,metrics,prompt', limit: 30 }),
      client.prompt.get(PROMPT_NAME, { version: 2, cacheTtlSeconds: 60, fetchTimeoutMs: 5000 }),
    ])
    const parsed = z.array(observationSchema).safeParse(rawObservations.data)
    if (!parsed.success) throw new Error('Unexpected observation response')

    return {
      status: 'live',
      observations: parsed.data.map((item) => ({
        id: item.id,
        name: item.name || 'Untitled observation',
        type: item.type,
        parentId: item.parentObservationId ?? null,
        duration: item.endTime ? `${Math.max(0, item.endTime.getTime() - item.startTime.getTime())} ms` : 'Open',
      })),
      prompt: {
        name: prompt.name,
        version: prompt.version,
        type: prompt.type,
        labels: prompt.labels,
      },
    }
  } catch {
    return { status: 'demo', observations: demoObservations, prompt: { name: PROMPT_NAME, version: 2, type: 'text', labels: ['draft'] } }
  }
}

async function getGitHubEvidence(): Promise<EpisodeEvidence['github']> {
  if (!process.env.MIADI_GH_TOKEN) {
    return { status: 'demo', issue: { number: 754, title: 'Episode 120 continuity thread', state: 'open', url: 'https://github.com/jgwill/Miadi/issues/754', comments: 0, labels: ['episode-120'] } }
  }

  try {
    const octokit = new Octokit({
      auth: process.env.MIADI_GH_TOKEN,
      log: { debug() {}, info() {}, warn() {}, error() {} },
    })
    const response = await octokit.rest.issues.get({ owner: 'jgwill', repo: 'Miadi', issue_number: 754 })
    const parsed = issueSchema.parse(response.data)
    return {
      status: 'live',
      issue: {
        number: parsed.number,
        title: parsed.title,
        state: parsed.state,
        url: parsed.html_url,
        comments: parsed.comments,
        labels: parsed.labels.flatMap((label) => (label.name ? [label.name] : [])),
      },
    }
  } catch {
    return { status: 'demo', issue: { number: 754, title: 'Episode 120 continuity thread', state: 'open', url: 'https://github.com/jgwill/Miadi/issues/754', comments: 0, labels: ['episode-120'] } }
  }
}

export async function getEpisodeEvidence(): Promise<EpisodeEvidence> {
  const [langfuse, github] = await Promise.all([getLangfuseEvidence(), getGitHubEvidence()])
  return { langfuse, github }
}
