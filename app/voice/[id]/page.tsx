/**
 * `/voice/[id]` — one message's own room.
 *
 * William, after tapping a voice card on his phone and landing in the operator
 * cockpit: *"I'm getting somewhere where I can't reply to you… I'm entering the
 * cockpit, inside a user interface that is meant to be a way to communicate with
 * the terminal agent. It not only enables me to steer some response, but it
 * enables me to play back again the audio that we listened to."*
 *
 * WHY A ROUTE AND NOT A BRANCH INSIDE /tide. He could reach the cockpit — the
 * deep link resolved, the pane was selected, the scrollback was live. He could
 * not answer, and the reason was one unguarded ternary: `/tide` switches to two
 * equal columns the moment a pane is selected, on every viewport, so on a 390px
 * phone the reply box was about 115px wide — fourteen monospace characters —
 * behind a 280px inner scroller holding forty wrapped terminal lines. The page
 * was not hiding the composer; it was crushing it.
 *
 * Making `/tide?from=` read as a conversation would mean suppressing seven
 * things (the domain bar, the filter chips, the pane grid, the herdr section,
 * the two-column grid, the copy menu, the command preview) and then guarding
 * every future operator feature against `from`. This route is smaller than that
 * suppression, and it leaves the cockpit free to remain a cockpit — its link is
 * kept in the footer for exactly that use.
 *
 * AND IT NEVER READS /api/tide/context. That route serves the navigator daemon's
 * last written snapshot, and the daemon died 2026-06-13 — its 134 terminals are
 * the "unknown 114 · miadi 20" William saw on his phone, a June inventory beside
 * a live selection. This room reads /api/tide/terminals and /api/tide/peek only.
 */
import type { Metadata } from "next";
import { accessDoor } from "@/components/community/access-door";
import { VoiceRoom } from "./voice-room";
import { pageTitle } from "@/lib/page-title";

export const dynamic = "force-dynamic";

// `interactiveWidget: "resizes-content"` so the fixed composer rides above the
// iOS keyboard instead of being covered by it.
export const viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content" as const,
};

export const metadata: Metadata = { title: pageTitle("Voice Reply") };

export default async function VoiceMessagePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  // Replying to an agent pane is the operator's: admins only (jgwill/Miadi#712).
  const door = await accessDoor("admin", "A voice message's room is for the people who run this host.");
  if (door) return door;

  const { id } = await params;
  return <VoiceRoom id={id} />;
}
