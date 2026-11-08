import Link from "next/link"
import { foundationsVersion, listFoundationSummaries } from "@/lib/foundations"

export const dynamic = "force-dynamic"

/**
 * Every foundation packet this app serves, from @miadi/foundations. The page
 * a `miadi-foundation:<slug>` reference opens is one card's link.
 * Ref: jgwill/Miadi#713.
 */
export default function FoundationsPage() {
  const packets = listFoundationSummaries()
  const version = foundationsVersion()
  return (
    <div className="container mx-auto max-w-5xl px-4 py-8">
      <header className="mb-8">
        <h1 className="text-3xl font-bold">Foundations</h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          The academic grounding the chronicle stands on. Each packet names the fields a decision draws from, with its
          sources and what it could not verify. Write <code className="rounded bg-muted px-1 text-sm">miadi-foundation:&lt;slug&gt;</code>{" "}
          in an article, an episode, a review or a terminal note, and it opens the packet here.
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {packets.length} packets{version ? ` · @miadi/foundations ${version}` : ""}
        </p>
      </header>
      {packets.length === 0 ? (
        <p className="text-muted-foreground">No packets are bundled on this host.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {packets.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/foundations/${encodeURIComponent(p.slug)}`}
                className="block h-full rounded-lg border border-l-4 border-l-violet-500 p-4 transition-shadow hover:shadow-md"
              >
                <span className="block font-semibold">{p.title}</span>
                <code className="mt-1 block truncate text-xs text-muted-foreground">miadi-foundation:{p.slug}</code>
                {p.fields.length > 0 ? (
                  <span className="mt-3 flex flex-wrap gap-1.5">
                    {p.fields.slice(0, 4).map((f) => (
                      <span key={f} className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
                        {f}
                      </span>
                    ))}
                    {p.fields.length > 4 ? <span className="text-xs text-muted-foreground">+{p.fields.length - 4}</span> : null}
                  </span>
                ) : null}
                <span className="mt-3 block text-xs text-muted-foreground">
                  {p.files.length} files{p.generated ? ` · researched ${p.generated}` : ""}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
