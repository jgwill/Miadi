import {
  deriveIdempotencyKey,
  discoverPlanPerspectives,
  perspectiveReadyEventFromRecord,
  planReviewIdempotencyKey,
  validatePlanReviewEvent,
} from "@miadi/hooks-core"

import type {
  DiscoveredPlanInsightPerspective,
  DiscoverPlanInsightPerspectivesOptions,
} from "./types"

export function discoverPlanInsightPerspectives(
  rootDir: string,
  options: DiscoverPlanInsightPerspectivesOptions,
): DiscoveredPlanInsightPerspective[] {
  return discoverPlanPerspectives(rootDir).map((record) => {
    const seed = deriveIdempotencyKey({
      sessionId: record.session_id,
      agent: options.source.agent ?? options.source.system,
      nativeEvent: "miadi.miette.perspective.ready",
      payload: {
        episode_key: options.episodeKey,
        record,
        source: options.source,
        plan_pane_id: options.planPaneId ?? "unknown",
      },
    })
    const event = perspectiveReadyEventFromRecord(record, {
      episode_key: options.episodeKey,
      source: { ...options.source },
      plan_pane_id: options.planPaneId,
      event_id: `evt_plan_insight_discovery_${seed.slice(0, 24)}`,
      occurred_at: record.modified_at,
    })
    const validation = validatePlanReviewEvent(event)

    return {
      record,
      event,
      validation,
      idempotencyKey: planReviewIdempotencyKey(event),
    }
  })
}
