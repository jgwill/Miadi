import Link from "next/link"
import { TERMINOLOGY } from "@miadi/ncp-story-studio/terminology"
import { TerminologyBrowser } from "../components/terminology-browser"
import { pageTitle } from "@/lib/page-title"

export const dynamic = "force-dynamic"

export const metadata = {
  title: pageTitle("Terminology"),
  description: "The Narrative Context Protocol vocabulary: perspectives, appreciations, narrative functions, dynamics, vectors",
}

export default function TerminologyPage() {
  const sections = TERMINOLOGY.sections.map((section) => ({
    slug: section.slug,
    title: section.title,
    intro: section.intro,
    count: section.entries.length,
  }))

  return (
    <main className="min-h-screen bg-slate-950 text-slate-200">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <header className="mb-8">
          <Link href="/ncp" className="font-mono text-xs text-slate-500 underline-offset-4 hover:text-slate-300">
            ← story projects
          </Link>
          <h1 className="mt-2 bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-3xl font-extrabold tracking-tight text-transparent">
            NCP Terminology
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-400">
            The vocabulary a story is structured in, as the protocol repository defines it —{" "}
            {sections.reduce((total, section) => total + section.count, 0)} terms across{" "}
            {sections.length} sections, plus {TERMINOLOGY.legacy_terms.length} legacy labels and what
            they became. Synced {TERMINOLOGY.synced_at}.
          </p>
        </header>

        <TerminologyBrowser sections={sections} legacyTerms={TERMINOLOGY.legacy_terms} />
      </div>
    </main>
  )
}
