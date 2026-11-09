/**
 * The home page for a visitor: what the Factory is for, the doors in, the
 * chronicle episodes open to everyone, and the circles marked public. No turn
 * text and no private circle name reaches this page.
 */

import Link from "next/link";
import { LogIn, ScrollText, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DirectionMark } from "@/components/ceremony/ceremony-parts";
import { ReturnLink } from "@/components/community/return-link";
import { signInHref } from "@/lib/community/return-path";

export interface PublicEpisode { name: string; number?: number; title?: string; date?: string }
export interface PublicCircle { id: string; name: string; intention?: string; direction?: string }

export function SignedOutArrival({ episodes, circles }: { episodes: PublicEpisode[]; circles: PublicCircle[] }) {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-12 px-4 py-10 sm:px-6 sm:py-14">
      <section className="flex flex-wrap items-end gap-8">
        <div className="min-w-0 flex-[999_1_28rem]">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Miadi Factory</p>
          <h1 className="max-w-[18ch] text-3xl font-bold leading-tight tracking-tight sm:text-4xl">Agent-made work you can inspect and revisit</h1>
          <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-muted-foreground">
            For Miadi Factory, our intention is to make agent-made work inspectable and revisitable: connect the originating question, session trace, interface evidence, explicit criteria, and a person&apos;s judgment.
          </p>
        </div>
        <div className="flex flex-[1_1_16rem] flex-col gap-2">
          <Button asChild size="lg" className="miadi-press"><ReturnLink><LogIn strokeWidth={1.9} aria-hidden="true" />Sign in</ReturnLink></Button>
          <Button asChild size="lg" variant="outline" className="miadi-press"><ReturnLink door="register"><UserPlus strokeWidth={1.9} aria-hidden="true" />Register with a code</ReturnLink></Button>
          <p className="text-xs leading-relaxed text-muted-foreground">Circles gather privately. A seat comes with an invitation from someone already in the circle.</p>
        </div>
      </section>

      {episodes.length > 0 && (
        <section aria-labelledby="chron-h" className="space-y-4">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 id="chron-h" className="text-lg font-semibold">From the Chronicle</h2>
            <Link href="/chronicle" className="miadi-press inline-flex min-h-[34px] items-center gap-1.5 rounded-md px-1.5 text-sm text-muted-foreground hover:underline"><ScrollText size={15} strokeWidth={1.9} aria-hidden="true" />All episodes</Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {episodes.map((e) => (
              <Link key={e.name} href={`/chronicle/${encodeURIComponent(e.name)}`} className="rounded-xl border bg-card p-4 transition-colors hover:bg-muted/50">
                <span className="block text-xs text-muted-foreground">{e.number !== undefined ? `Episode ${e.number}` : e.name}{e.date ? ` · ${e.date}` : ""}</span>
                <span className="mt-1 block font-semibold leading-snug">{e.title ?? e.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="pub-h" className="space-y-4">
        <h2 id="pub-h" className="text-lg font-semibold">Public circles</h2>
        {circles.map((c) => (
          <Card key={c.id}>
            <CardContent className="flex flex-wrap items-center gap-3 p-4">
              {c.direction && <DirectionMark direction={c.direction} dotOnly />}
              <div className="min-w-0 flex-[1_1_18rem]">
                <p className="font-semibold">{c.name}</p>
                {c.intention && <p className="line-clamp-2 text-sm text-muted-foreground">{c.intention}</p>}
              </div>
              <Button asChild variant="outline" className="miadi-press"><Link href={signInHref(`/circles/${encodeURIComponent(c.id)}`)}><LogIn strokeWidth={1.9} aria-hidden="true" />Sign in to enter</Link></Button>
            </CardContent>
          </Card>
        ))}
        <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Every other circle is private. Its turns and diary show only to the people seated in it.</p>
      </section>
    </main>
  );
}
