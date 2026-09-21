"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorNote, Loading, PageShell, SignInPrompt } from "@/components/community/page-shell";
import { CircleOpenForm } from "@/components/community/circle-open-form";
import { useEpisodeWheel } from "@/components/ceremony/episode-wheel";
import { EPISODE_PATH, episodeLabel, episodeWheelHref } from "@/lib/episode-wheel";

/**
 * A circle opened for one episode: it carries the episode's `episode_path`, so
 * the episode names it among its circles from the start. On opening, the
 * reader lands on the circle, where they invite people and hold its first
 * ceremony. Reached from the episode room's "New circle".
 * jgwill/medicine-wheel#141, jgwill/Miadi#647.
 */
function NewCircle() {
  const params = useSearchParams();
  const router = useRouter();
  const raw = params.get("episode_path")?.trim() ?? "";
  const episode = EPISODE_PATH.test(raw) ? raw : "";
  const { state } = useEpisodeWheel(episode || null);

  const crumbs = (label?: string) => [
    { label: "Home", href: "/" },
    { label: "Circles", href: "/circles" },
    ...(episode ? [{ label: label ?? episode, href: episodeWheelHref.room(episode) }] : []),
    { label: "New circle" },
  ];

  if (!episode) {
    return (
      <PageShell crumbs={crumbs()} title="New circle">
        <p className="text-sm text-muted-foreground">
          Open a circle from the <Link href="/circles" className="underline">circles page</Link>, or from an episode in the <Link href="/chronicle" className="underline">chronicle</Link> to open it for that episode.
        </p>
      </PageShell>
    );
  }
  if (state.status === "loading") return <PageShell crumbs={crumbs()} title="New circle"><Loading /></PageShell>;
  if (state.status === "error") return <PageShell crumbs={crumbs()} title="New circle"><ErrorNote message={state.message} /></PageShell>;

  const { view } = state;
  const label = episodeLabel(view.episode);
  const shell = (children: React.ReactNode) => (
    <PageShell crumbs={crumbs(view.episode.number !== undefined ? `Episode ${view.episode.number}` : episode)} title="New circle" description={<>For <Link href={episodeWheelHref.room(episode)} className="underline underline-offset-4">{label}</Link></>}>
      {children}
    </PageShell>
  );

  if (!view.reader) return shell(<SignInPrompt what="Opening a circle needs a person." />);
  if (!view.can.create_circle) {
    return shell(<p className="text-sm text-muted-foreground">Opening a circle needs the ceremony facilitator role or above.</p>);
  }

  return shell(
    <Card>
      <CardHeader>
        <CardTitle>Open a circle for this episode</CardTitle>
        <CardDescription>You become its facilitator. Invite others with a code from the circle&rsquo;s page, then hold its first ceremony there.</CardDescription>
      </CardHeader>
      <CardContent>
        <CircleOpenForm episodePath={episode} episodeLabel={label} idPrefix="nci" onOpened={(id) => router.push(episodeWheelHref.circle(id, episode))} />
      </CardContent>
    </Card>,
  );
}

export default function NewCirclePage() {
  return (
    <Suspense fallback={<PageShell title="New circle"><Loading /></PageShell>}>
      <NewCircle />
    </Suspense>
  );
}
