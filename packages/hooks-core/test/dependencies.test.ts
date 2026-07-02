import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildEpisodeDependencyAwaitingPayload,
  type EpisodeDependencyAwaitingPayload
} from "../src/dependencies";

test("buildEpisodeDependencyAwaitingPayload records a cross-episode wait bundle", () => {
  const payload: EpisodeDependencyAwaitingPayload = buildEpisodeDependencyAwaitingPayload({
    from_episode: "episode-092-relational-accountability-in-practice",
    waiting_on: [
      {
        episode: "episode-068b-medicine-wheel-film-production",
        result: "published Medicine Wheel package/application capability",
        evidence: ["/srv/miadi/episodes/miadi-chronicle/2026-06-24-episode-092-relational-accountability-in-practice/FINAL-VOICE-NOTE.md"],
        resume_paths: ["/srv/miadi/episodes/miadi-chronicle/2026-06-24-episode-092-relational-accountability-in-practice/RESUME.md"]
      }
    ],
    bundle: {
      kind: "chronicle",
      path: "/srv/miadi/episodes/miadi-chronicle/2026-06-24-episode-092-relational-accountability-in-practice",
      title: "Episode 092 suspended pending Episode 068B"
    },
    desired_outcome: "Resume only after the dependent episode result is present.",
    next_resume_action: "Inspect the dependency result, then decide whether to draft or wait."
  });

  assert.equal(payload.dependency_status, "awaiting");
  assert.equal(payload.from_episode, "episode-092-relational-accountability-in-practice");
  assert.equal(payload.waiting_on.length, 1);
  assert.equal(payload.waiting_on[0].status, "awaiting");
  assert.equal(payload.waiting_on[0].episode, "episode-068b-medicine-wheel-film-production");
  assert.equal(payload.bundle?.kind, "chronicle");
  assert.equal(payload.next_resume_action, "Inspect the dependency result, then decide whether to draft or wait.");
});
