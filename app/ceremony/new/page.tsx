"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorNote, Loading, PageShell, SignInPrompt } from "@/components/community/page-shell";
import { CeremonyOpenForm } from "@/components/ceremony/ceremony-open-form";
import { useEpisodeWheel } from "@/components/ceremony/episode-wheel";
import { EPISODE_PATH, episodeLabel, episodeWheelHref } from "@/lib/episode-wheel";

/**
 * A ceremony for one episode, ready to open: the episode is fixed, the circles
 * offered are the ones where the reader may hold a ceremony, and the one named
 * in `circle_id` is chosen first. Reached from the episode room's
 * "New ceremony". jgwill/medicine-wheel#141, jgwill/Miadi#647.
 */
function NewCeremony() {
  const params = useSearchParams();
  const router = useRouter();
  const raw = params.get("episode_path")?.trim() ?? "";
  const episode = EPISODE_PATH.test(raw) ? raw : "";
  const circleId = params.get("circle_id") ?? undefined;
  const { state } = useEpisodeWheel(episode || null);

  const crumbs = (label?: string) => [
    { label: "Home", href: "/" },
    { label: "Chronicle", href: "/chronicle" },
    ...(episode ? [{ label: label ?? episode, href: episodeWheelHref.room(episode) }] : []),
    { label: "New ceremony" },
  ];

  if (!episode) {
    return (
      <PageShell crumbs={crumbs()} title="New ceremony">
        <p className="text-sm text-muted-foreground">
          A ceremony opens from its episode or from its circle. Open the episode in the <Link href="/chronicle" className="underline">chronicle</Link> and use
          &ldquo;New ceremony&rdquo;, or open one of your <Link href="/circles" className="underline">circles</Link>.
        </p>
      </PageShell>
    );
  }
  if (state.status === "loading") return <PageShell crumbs={crumbs()} title="New ceremony"><Loading /></PageShell>;
  if (state.status === "error") return <PageShell crumbs={crumbs()} title="New ceremony"><ErrorNote message={state.message} /></PageShell>;

  const { view } = state;
  const label = episodeLabel(view.episode);
  const shell = (children: React.ReactNode) => (
    <PageShell crumbs={crumbs(view.episode.number !== undefined ? `Episode ${view.episode.number}` : episode)} title="New ceremony" description={<>For <Link href={episodeWheelHref.room(episode)} className="underline underline-offset-4">{label}</Link></>}>
      {children}
    </PageShell>
  );

  if (!view.reader) return shell(<SignInPrompt what="Opening a ceremony needs a person." />);
  if (view.hosts.length === 0 && !view.can.freestanding) {
    return shell(
      <Card>
        <CardHeader>
          <CardTitle>No seat that opens a ceremony</CardTitle>
          <CardDescription>A ceremony is held in a circle, by its facilitator or by a member who carries facilitate ceremony.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          {view.can.create_circle && <Button asChild><Link href={episodeWheelHref.newCircle(episode)}>Open a circle for this episode</Link></Button>}
          <Button asChild variant="outline"><Link href="/circles">See the circles</Link></Button>
        </CardContent>
      </Card>,
    );
  }

  return shell(
    <Card>
      <CardHeader>
        <CardTitle>Open a ceremony</CardTitle>
        <CardDescription>A talking circle by default. Held in a circle, its members are the participants. Its notes land in this episode.</CardDescription>
      </CardHeader>
      <CardContent>
        <CeremonyOpenForm
          hosts={view.hosts}
          defaultCircleId={circleId}
          freestanding={view.can.freestanding}
          episodePath={episode}
          episodeLocked
          episodeLabel={label}
          idPrefix="nc"
          onOpened={(id) => router.push(`/ceremony/${encodeURIComponent(id)}`)}
        />
      </CardContent>
    </Card>,
  );
}

export default function NewCeremonyPage() {
  return (
    <Suspense fallback={<PageShell title="New ceremony"><Loading /></PageShell>}>
      <NewCeremony />
    </Suspense>
  );
}
