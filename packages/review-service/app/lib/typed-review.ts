import { z } from 'zod'
import { parseVideoId } from './youtube'

export const factoryMessage = 'This review is written by the factory from its subject. Edit it there.'
export const typePattern = /^[a-z][a-z0-9-]{1,40}$/
export const keyPattern = /^[^:/\s\u0000-\u001f]{1,200}$/u
const webUrl = z.url({ protocol: /^https?$/ }).max(4096)
const integer = z.number().int().positive()
const bodySchema = z.object({
  type: z.string().regex(typePattern), subject: z.string().max(512), subject_revision: integer,
  title: z.string().max(300).refine(s => !!s.trim()), video_url: webUrl,
  data: z.record(z.string(), z.unknown()).refine(v => Buffer.byteLength(JSON.stringify(v)) <= 1048576),
  data_sha256: z.string().regex(/^[a-f\d]{64}$/i), markdown: z.string().max(200000).refine(s => !!s.trim()),
  template: z.object({type: z.string(), version: integer}), visibility: z.enum(['link','private']),
  adopt: z.uuid().optional(), edit_url: webUrl,
  by: z.object({kind: z.enum(['person','agent']), name: z.string().trim().min(1).max(300)}),
})
export class TypedError extends Error { constructor(message: string, readonly status = 400) { super(message) } }
export function validatePath(type: string, key: string) {
  if (!typePattern.test(type)) throw new TypedError('type')
  if (!keyPattern.test(key)) throw new TypedError('key')
}
export function validateTyped(type: string, key: string, body: unknown) {
  validatePath(type,key)
  const result = bodySchema.safeParse(body)
  if (!result.success) throw new TypedError(String(result.error.issues[0].path.join('.') || 'body'))
  const p = result.data
  if (p.type !== type) throw new TypedError('type')
  if (!p.subject.endsWith(`:${key}`) || p.subject.length <= key.length + 1) throw new TypedError('subject')
  if (p.data.type !== type) throw new TypedError('data.type')
  if (p.data.subject !== p.subject) throw new TypedError('data.subject')
  if (p.template.type !== type) throw new TypedError('template.type')
  if (type === 'screenwalk' && p.data.schema !== 'miadi.screenwalk-review/1') throw new TypedError('data.schema')
  const host = new URL(p.video_url).hostname.toLowerCase()
  const youtube = host === 'youtu.be' || host === 'youtube.com' || host.endsWith('.youtube.com')
  const videoId = youtube ? parseVideoId(p.video_url) : null
  if ((youtube || type === 'screenwalk') && (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId))) throw new TypedError('video_url')
  return {...p, videoId, key, data: {...p.data, revision:p.subject_revision, visibility:p.visibility, page_url:p.edit_url, template:p.template, data_sha256:p.data_sha256.toLowerCase()}}
}
export function typedInfo(data: unknown) {
  const d = data as Record<string, unknown> | null
  if (!d || typeof d.type !== 'string' || !d.type) return null
  return {type:d.type, subject: String(d.subject), subject_revision:Number(d.revision), visibility:d.visibility === 'link' ? 'link' : 'private', template:d.template ?? null, edit_url:typeof d.page_url === 'string' && /^https?:\/\//i.test(d.page_url) ? d.page_url : null, data_sha256:d.data_sha256}
}
export function typedRefusal(data: unknown) {
  const info = typedInfo(data)
  return info ? {error:factoryMessage, edit_url:info.edit_url} : null
}

export function withoutLeadingTitle(markdown: string, title: string) {
  const lines = markdown.split(/\r?\n/)
  const firstContentLine = lines.findIndex(line => line.trim().length > 0)
  if (firstContentLine < 0) return markdown

  const match = lines[firstContentLine].match(/^#\s+(.+?)\s*#*\s*$/)
  if (!match || match[1].trim() !== title.trim()) return markdown
  lines.splice(firstContentLine, 1)
  return lines.join("\n")
}
