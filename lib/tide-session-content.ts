/**
 * What one agent session was doing, for the Sessions tab (jgwill/Miadi#1190): its mission, the
 * person's last words, its last reply, and what it committed, pushed and wrote. Read from the hooks
 * capture by @miadi/hooks-interpreter's digest, so a cut or closed session is known by more than its
 * name before it is restored or closed. Guillaume, 2026-12-04: "I would be capable of being in
 * relation to what was there, not just the name."
 *
 * Pure and React-free: the route builds the digest, this keeps what the tab shows.
 */

/** The part of @miadi/hooks-interpreter's SessionDigest this reads. */
export interface DigestLike {
  session_id: string
  window: { first_at: string | null; last_at: string | null }
  mission: { text: string; chars: number } | null
  prompts: { human: number; recent: { seq: number; text: string; chars: number }[] }
  last_reply: { text: string; chars: number; truncated: boolean } | null
  typed_last: { at: string | null; text: string | null } | null
  plans: { at: string | null; summary: string | null }[]
  commits: { sha: string; subject: string | null; repo: string | null; on_origin: boolean | null }[]
  pushes: unknown[]
  prs: { number: number | null; url: string | null }[]
  published: unknown[]
  creations: { path: string }[]
  files_written: { listed: number }
}

export interface SessionContent {
  session_id: string
  /** false when the hooks capture holds nothing for this session */
  captured: boolean
  first_at: string | null
  last_at: string | null
  mission: string | null
  prompts_from_person: number
  /** the person's newest prompts, oldest first, at most 3 */
  recent_prompts: { seq: number; text: string }[]
  typed_last: { at: string | null; text: string | null } | null
  /**
   * The person's last words as the tab shows them: the digest keeps typed_last at 200 characters
   * and the newest prompts at 800, so the newest prompt stands in when it is the same words.
   */
  last_words: { at: string | null; text: string } | null
  last_reply: { text: string; truncated: boolean } | null
  last_plan: { at: string | null; summary: string } | null
  commits: { sha: string; subject: string | null; repo: string | null; on_origin: boolean | null }[]
  pushes: number
  prs: { number: number | null; url: string | null }[]
  published: number
  files_written: number
  files: string[]
}

export const RECENT_PROMPTS = 3

export function contentFromDigest(d: DigestLike, clean: (text: string) => string = t => t): SessionContent {
  const recent = (d.prompts?.recent ?? []).slice(-RECENT_PROMPTS).map(p => ({ seq: p.seq, text: clean(p.text) }))
  const plan = [...(d.plans ?? [])].reverse().find(p => p.summary)
  const typed = d.typed_last && (d.typed_last.at || d.typed_last.text)
    ? { at: d.typed_last.at, text: d.typed_last.text ? clean(d.typed_last.text) : null }
    : null
  const newest = recent[recent.length - 1]?.text ?? null
  const stem = typed?.text?.replace(/…$/, "").trimEnd() ?? null
  const lastWords = typed?.text
    ? { at: typed.at, text: newest && stem && newest.startsWith(stem) && newest.length > typed.text.length ? newest : typed.text }
    : newest ? { at: null, text: newest } : null
  const captured = Boolean(d.window?.first_at || d.window?.last_at || d.prompts?.human || d.last_reply)
  return {
    session_id: d.session_id,
    captured,
    first_at: d.window?.first_at ?? null,
    last_at: d.window?.last_at ?? null,
    mission: d.mission ? clean(d.mission.text) : null,
    prompts_from_person: d.prompts?.human ?? 0,
    recent_prompts: recent,
    typed_last: typed,
    last_words: lastWords,
    last_reply: d.last_reply ? { text: clean(d.last_reply.text), truncated: d.last_reply.truncated } : null,
    last_plan: plan?.summary ? { at: plan.at, summary: clean(plan.summary) } : null,
    commits: (d.commits ?? []).map(c => ({ sha: c.sha, subject: c.subject ? clean(c.subject) : null, repo: c.repo, on_origin: c.on_origin })),
    pushes: (d.pushes ?? []).length,
    prs: (d.prs ?? []).map(p => ({ number: p.number, url: p.url })),
    published: (d.published ?? []).length,
    files_written: d.files_written?.listed ?? 0,
    files: (d.creations ?? []).map(c => c.path),
  }
}

/** A session id, or its first 8 characters or more, as tide takes it. */
export const SESSION_KEY = /^[0-9a-f][0-9a-f-]{7,35}$/
