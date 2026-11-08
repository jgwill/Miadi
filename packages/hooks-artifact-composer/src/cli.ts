#!/usr/bin/env node
/**
 * hooks-artifact-composer — stub CLI.
 *
 * Commands:
 *   intent     print the package's full intent (the contract in prose)
 *   contract   print the subscription/section contract as JSON shapes
 *   demo       run the in-memory skeleton once with a synthetic event
 *
 * The CLI exists so the stub is inspectable from a shell on any host —
 * including a phone — before any wiring exists.
 */

import { createComposer, INTENT, type ComposableEvent } from "./index";

const [, , cmd] = process.argv;

function contract(): string {
  return JSON.stringify(
    {
      subscription: {
        artifact: "path-or-url",
        section: "section-id",
        events: ["tool.after", "session.start", "…canonical names, empty = all"],
        filter: { ceremonyId: "?", episodeRef: "?", traceId: "?" },
        subscriber: "REQUIRED — the named relation accountable for the composition",
      },
      composedSection: {
        artifact: "…",
        section: "…",
        composedFrom: ["envelope ids — the provenance trail"],
        composedAt: "ISO instant",
        content: "renderer output",
      },
      episodes: ["miadichronicle://090", "miadichronicle://311"],
      seam: "@miadi/hooks-gateway StreamPublisher → composer.receive()",
    },
    null,
    2,
  );
}

function demo(): string {
  const composer = createComposer();
  composer.subscribe(
    {
      artifact: "ceremony-event-architecture.html",
      section: "flow-as-it-exists",
      events: ["tool.after"],
      subscriber: "mia-architecture-seat",
    },
    (events) => `${events.length} event(s) composed into the flow section`,
  );
  const event: ComposableEvent = {
    schema_version: "miadi.hooks.v1",
    id: "demo-evt-1",
    idempotency_key: "demo-key-1",
    session_id: "demo-session",
    canonical_event: "tool.after",
    captured_at: new Date().toISOString(),
    captured_by: "hooks-artifact-composer demo",
  };
  composer.receive(event);
  composer.receive(event); // idempotency: composes once
  const sections = composer.compose();
  return JSON.stringify(sections, null, 2);
}

switch (cmd) {
  case "intent":
    console.log(INTENT);
    break;
  case "contract":
    console.log(contract());
    break;
  case "demo":
    console.log(demo());
    break;
  default:
    console.log(
      [
        "hooks-artifact-composer (stub 0.1.0) — artifacts as subscriptions",
        "",
        "  hooks-artifact-composer intent     the full intent, in prose",
        "  hooks-artifact-composer contract   the shapes, as JSON",
        "  hooks-artifact-composer demo       one synthetic compose, idempotency shown",
        "",
        "Born of miadichronicle://090 and miadichronicle://311.",
      ].join("\n"),
    );
}
