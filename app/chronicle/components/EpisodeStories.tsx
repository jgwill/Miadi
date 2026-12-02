"use client"

import { useEffect, useState } from "react"
import { ArrowUpRight, BookOpen, ChevronDown, Download, Hourglass, TriangleAlert } from "lucide-react"
import type { EpisodeStoryEntry } from "@miadi/episodic-memory-schema"
import type { StoryDocument } from "@miadi/story-format"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { PALETTE, PROSE_VARS } from "../lib/theme"
import { Card } from "./Card"

const studio = "https://v0-story-architect-foundational-pac.vercel.app/"
const action = "miadi-press inline-flex min-h-11 items-center gap-2 rounded px-2 text-sm underline-offset-4 hover:underline"

function FileStory({ entry, api }: { entry: EpisodeStoryEntry; api: string }) {
  const [expanded, setExpanded] = useState(false)
  const [story, setStory] = useState<StoryDocument>()
  const [error, setError] = useState(false)
  const url = api + "?id=" + encodeURIComponent(entry.id)
  useEffect(() => {
    if (!expanded || story) return
    const abort = new AbortController()
    setError(false)
    fetch(url, { signal: abort.signal }).then(async r => {
      if (!r.ok) throw Error()
      const doc = await r.json()
      if (!abort.signal.aborted) setStory(doc)
    }).catch(() => { if (!abort.signal.aborted) setError(true) })
    return () => abort.abort()
  }, [expanded, story, url])
  return <article>
    <div className="flex flex-wrap items-center gap-x-2" style={{ color: PALETTE.accent }}>
      <button type="button" className={action} aria-expanded={expanded}
        aria-label={(expanded ? "Close " : "Read ") + (entry.title ?? entry.id)} onClick={() => setExpanded(!expanded)}>
        <ChevronDown size={16} aria-hidden className={expanded ? "rotate-180" : ""} />{entry.title ?? entry.id}
      </button>
      <a className={action} href={url + "&download=1"} aria-label={"Download " + (entry.title ?? entry.id) + " as JSON"}>
        <Download size={16} aria-hidden />Download JSON
      </a>
    </div>
    {expanded && <div className="px-2">
      {error ? <p role="alert" className="flex items-center gap-2"><TriangleAlert size={16} aria-hidden className="shrink-0 text-[#ff7b72]" />Could not open this story. Close and reopen it to retry.</p>
        : story ? story.structure.flatMap(act => act.components.map(beat =>
          <section key={beat.id} className="my-4"><h3 className="font-bold">{beat.title}</h3>
            <MarkdownDocument style={PROSE_VARS} className="max-sm:[&_a]:inline-flex max-sm:[&_a]:min-h-[34px] max-sm:[&_a]:items-center">{beat.content || beat.description || ""}</MarkdownDocument></section>))
        : <p role="status" className="flex items-center gap-2"><Hourglass size={16} aria-hidden />Opening story…</p>}
    </div>}
  </article>
}

export function EpisodeStories({ episode }: { episode: string }) {
  const [stories, setStories] = useState<EpisodeStoryEntry[]>([])
  const [error, setError] = useState(false)
  const api = "/api/chronicle/episodes/" + encodeURIComponent(episode) + "/stories"
  useEffect(() => {
    const abort = new AbortController()
    setStories([])
    setError(false)
    fetch(api, { signal: abort.signal }).then(async r => {
      if (!r.ok) throw Error()
      const body = await r.json()
      if (!abort.signal.aborted) setStories(body.stories)
    }).catch(() => { if (!abort.signal.aborted) setError(true) })
    return () => abort.abort()
  }, [api])
  if (!stories.length && !error) return null
  return <Card title="Stories" id="stories" icon={<BookOpen size={16} aria-hidden />}>
    {error && <p role="alert" className="flex items-center gap-2"><TriangleAlert size={16} aria-hidden className="shrink-0 text-[#ff7b72]" />Could not load this episode’s stories.</p>}
    {stories.map(entry => entry.store === "file"
      ? <FileStory key={entry.store + ":" + entry.id} entry={entry} api={api} />
      : <p key={entry.store + ":" + entry.id}>{entry.url ? <a href={entry.url} className={action}>{entry.title ?? entry.id}<ArrowUpRight size={16} /></a> : entry.title ?? entry.id}</p>)}
    {stories.some(entry => entry.store === "file") && <div className="mt-2 border-t pt-2" style={{ borderColor: PALETTE.border }}>
      <a className={action} href={studio} style={{ color: PALETTE.accent }}>
        <ArrowUpRight size={16} aria-hidden />Open Story Architect
      </a>
      <p className="px-2 text-sm" style={{ color: PALETTE.textDim }}>Sign in to Story Architect, then import the downloaded JSON under Story files.</p>
    </div>}
  </Card>
}
