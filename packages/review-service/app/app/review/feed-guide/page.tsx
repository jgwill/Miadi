import type { Metadata } from "next"

export const metadata: Metadata = { title: "Review feeds — Miadi Review", robots: { index: false, follow: false } }

const feeds = [
  ["Latest reviews", "The ten newest reviews across all kinds.", ""],
  ["One kind", "The ten newest reviews tagged research-inquiry. Replace the slug with another saved kind.", "?kind=research-inquiry"],
  ["Full archive", "Every review, newest first. Entries still use short excerpts.", "?full=1"],
  ["Archive by kind", "Every review matching the selected kind. An unknown kind returns an empty feed.", "?kind=research-inquiry&full=1"],
] as const

export default function FeedGuide() {
  return <main className="min-h-screen bg-background text-foreground">
    <header className="border-b border-border bg-card"><div className="mx-auto max-w-3xl px-5 py-12 md:py-16">
      <p className="mb-4 font-mono text-xs uppercase tracking-widest text-primary">Miadi Review API · Agent guide</p>
      <h1 className="text-4xl font-semibold tracking-tight">Review feeds</h1>
      <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">Choose a URL below and fetch it with GET. Read each RSS item’s description for context, use its GUID to avoid duplicates, and follow its link for the complete review.</p>
    </div></header>
    <section aria-label="Feed URLs" className="mx-auto max-w-3xl px-5 py-4">{feeds.map(([name, hint, query]) => {
      const path = `/review/feed.xml${query}`
      return <section key={name} className="border-b border-border py-5"><h2 className="text-lg font-semibold">{name}</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{hint}</p><a href={path} className="mt-2 flex min-h-11 items-center rounded-md bg-secondary px-3 py-2 font-mono text-sm text-primary underline underline-offset-4"><span className="break-all">{path}</span></a></section>
    })}<p className="py-5 text-sm text-muted-foreground">Unlisted, not private: anyone with a feed URL can read it without a token.</p></section>
  </main>
}
