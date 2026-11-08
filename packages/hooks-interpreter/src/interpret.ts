// read → project → aspects → ceremony, in one call. The CLI and any consumer
// use this; the four modules stay separately testable underneath it.

import { emitAspects, type Aspect } from "./aspects";
import { buildCeremonyEntry, type CeremonyEntry } from "./ceremony";
import { projectSession, type SessionProjection } from "./project";
import { readSession, type ReadSessionOptions } from "./read";

export type Interpretation = {
  projection: SessionProjection;
  aspects: Aspect[];
  ceremony: CeremonyEntry;
};

export async function interpretSession(
  idOrDir: string,
  options: ReadSessionOptions & { observedAt?: string } = {}
): Promise<Interpretation> {
  const { events, report } = await readSession(idOrDir, options);
  const projection = projectSession(events, report);
  const aspects = emitAspects(projection);
  const ceremony = buildCeremonyEntry(projection, aspects, {
    observedAt: options.observedAt
  });
  return { projection, aspects, ceremony };
}
