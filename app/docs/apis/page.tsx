import Link from "next/link"
import { accessDoor } from "@/components/community/access-door"

interface APIDoc {
  title: string
  description: string
  href: string
  badge?: string
  badgeColor?: string
  external?: boolean
}

const sections: { heading: string; items: APIDoc[] }[] = [
  {
    heading: "Custom GPT Specifications",
    items: [
      {
        title: "🤖 Custom GPT Specs & System Prompts",
        description:
          "Download OpenAPI specs for Miadi Custom GPTs. Each card includes the spec YAML and a ready-to-paste system prompt for ChatGPT configuration.",
        href: "/docs/apis/gpt",
        badge: "2 specs",
        badgeColor: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
      },
    ],
  },
  {
    heading: "Interactive API Explorer",
    items: [
      {
        title: "📖 Swagger UI",
        description:
          "Interactive API explorer for the core EdgeHub / Miadi platform endpoints. Try requests directly from your browser.",
        href: "/docs/apis/swagger-ui",
        badge: "live",
        badgeColor: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
      },
    ],
  },
  {
    heading: "OpenAPI Specs (download)",
    items: [
      {
        title: "Playful Pedagogue III — Narrative Intelligence API",
        description:
          "30 operations across Memory, Forge, Live Story Monitor, Narrative Bridge, Spiral Memory, Storytelling, RAG, Ceremonial Diary, Database Intelligence, and A2A. The recommended spec for a full-stack Miadi GPT.",
        href: "/docs/apis/playful_pedagogue_iii.yml",
        badge: "v3.0.0 · 30 ops",
        badgeColor: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200",
        external: true,
      },
      {
        title: "A2A Learning — Agent-to-Agent API",
        description:
          "Focused spec for the A2A message-passing system. Covers core messaging (Phase 1 ✅), trace correlation, session handoff (Phase 2 🔄), and agent coordination (Phase 3 ⏳).",
        href: "/docs/apis/a2a-learning.yml",
        badge: "v0.2.0 · 12 ops",
        badgeColor: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200",
        external: true,
      },
      {
        title: "Playful Pedagogue II — Three-Pathway Agent System",
        description:
          "Previous generation spec. Includes session management and capability resolution. Superseded by Playful Pedagogue III.",
        href: "/docs/apis/playful_pedagogue_ii.yml",
        badge: "v3.1.5 · legacy",
        badgeColor: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400",
        external: true,
      },
    ],
  },
  {
    heading: "Reference Docs",
    items: [
      {
        title: "Narrative Bridge API",
        description:
          "Detailed guide for the webhook→narrative-beat pipeline and three-perspective event analysis.",
        href: "/docs/apis/NARRATIVE_BRIDGE_API.md",
        external: true,
      },
    ],
  },
]

function APIsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-10">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">API Documentation</h1>
        <p className="text-gray-600 dark:text-gray-300">
          Explore, download, and configure Miadi&apos;s API surface — from Redis memory operations
          to the full narrative intelligence pipeline.
        </p>
      </header>

      {sections.map((section) => (
        <section key={section.heading} className="space-y-3">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-200 border-b border-gray-200 dark:border-gray-700 pb-2">
            {section.heading}
          </h2>
          <div className="space-y-3">
            {section.items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                target={item.external ? "_blank" : undefined}
                rel={item.external ? "noopener noreferrer" : undefined}
                className="flex items-start justify-between gap-4 p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 hover:shadow-md hover:border-indigo-300 dark:hover:border-indigo-600 transition-all group"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-gray-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      {item.title}
                    </span>
                    {item.badge && (
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${item.badgeColor ?? "bg-gray-100 text-gray-600"}`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-gray-500 dark:text-gray-400">{item.description}</p>
                </div>
                <span className="text-gray-400 group-hover:text-indigo-500 text-lg mt-0.5 shrink-0">
                  →
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

// Gated where it renders, not only in a layout: a server page renders even
// when its layout withholds it (jgwill/Miadi#712).
export default async function APIsPageDoor() {
  const door = await accessDoor("signed-in", "The API documentation is for the people who hold a token.")
  if (door) return door
  return <APIsPage />
}
