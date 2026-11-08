// Ceremony entry — the Interpreter's second output.
//
// The contract (hooks-core docs/observer-interpreter-role.md) asks for a
// Medicine-Wheel record that "subscribes the Interpreter into the ceremony and
// references the Implementer's session_id, so observation becomes a relation in
// the ledger, not a disposable summary."
//
// THIS PACKAGE BUILDS THE ENTRY. IT DOES NOT WRITE IT.
// Writing into a shared store is an outward act on a surface with other
// occupants, and it is the caller's to take. `store_hint` names where the
// contract says the record belongs; `written` is always false here so no reader
// can mistake a built entry for a landed one.

import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { Aspect } from "./aspects";
import type { SessionProjection } from "./project";

export type CeremonyRelation = {
  type: "observes";
  from: string;
  to: string;
};

export type CeremonyEntry = {
  kind: "ceremony.observation";
  interpreter: {
    package: string;
    version: string;
    role: "interpreter/observer";
  };
  /** the Implementer's session, which is what makes this a relation. */
  implementer_session_id: string;
  implementer_agents: string[];
  observed_at: string;
  session_state: SessionProjection["state"];
  aspects: Aspect[];
  relation: CeremonyRelation;
  /** where the contract says this belongs. This package does not write there. */
  store_hint: string;
  written: false;
};

export const CEREMONY_STORE_HINT = "/src/Miadi/.mw/store";

/**
 * Version read from the manifest that was actually installed, never a literal.
 * A constant here would drift from package.json the way stateloom-mcp reported
 * 0.2.0 while the registry served 0.2.2 — a confident wrong answer. When the
 * manifest cannot be found (a test build compiled to a temp dir), it says
 * "unknown" rather than guessing.
 */
export function interpreterVersion(): string {
  for (const rel of ["../package.json", "../../package.json"]) {
    try {
      const raw: unknown = JSON.parse(readFileSync(join(__dirname, rel), "utf8"));
      if (raw && typeof raw === "object") {
        const version = (raw as Record<string, unknown>)["version"];
        const name = (raw as Record<string, unknown>)["name"];
        if (typeof version === "string" && name === "@miadi/hooks-interpreter") {
          return version;
        }
      }
    } catch {
      // keep looking
    }
  }
  return "unknown";
}

export type BuildCeremonyEntryOptions = {
  /** ISO-8601 observation time. Injectable so the entry is testable. */
  observedAt?: string;
  /** the observer's own identity, when it has one. */
  observerId?: string;
};

export function buildCeremonyEntry(
  projection: SessionProjection,
  aspects: Aspect[],
  options: BuildCeremonyEntryOptions = {}
): CeremonyEntry {
  const observer = options.observerId ?? "@miadi/hooks-interpreter";
  return {
    kind: "ceremony.observation",
    interpreter: {
      package: "@miadi/hooks-interpreter",
      version: interpreterVersion(),
      role: "interpreter/observer"
    },
    implementer_session_id: projection.session_id,
    implementer_agents: [...projection.agents],
    observed_at: options.observedAt ?? new Date().toISOString(),
    session_state: projection.state,
    aspects,
    relation: {
      type: "observes",
      from: observer,
      to: `session:${projection.session_id}`
    },
    store_hint: CEREMONY_STORE_HINT,
    written: false
  };
}
