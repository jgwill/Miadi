// What P4 shows for a repository: the rows its owner hub holds, beside the
// agent sessions that worked in it. The rows come from
// @medicine-wheel/developer-repository-mapping; the sessions from the witness
// team's session inventory, read through @miadi/hooks-interpreter.
// Ref: rispecs/developer-suite/repository-mapping/STATUS.md (P4) in jgwill/medicine-wheel.

import type {
  FeatureFacet,
  LifecycleReading,
  RelationRow,
  RepositoryFacet,
} from "@medicine-wheel/developer-repository-mapping";
import type { HubStatus } from "@medicine-wheel/developer-repository-mapping/node";
import type { CapabilityFacet } from "@medicine-wheel/capabilities";
import type { CapabilityKind } from "./capabilities";
import type { RepositoryHost } from "./hosts";
import type { RepositoryLineage } from "./lineage";

/** One session that worked in a repository, as its inventory record says it, by title. */
export interface RepositorySession {
  session_id: string;
  tmux_session_name?: string;
  status?: string;
  /** `team_fit.team.id` (measured at inventory time), else `team` (the binding line's at session start). */
  team?: string;
  mission?: string;
  /** the record's `date`, as YYYY-MM-DD */
  date?: string;
  /** titles of `work_completed` */
  work_completed: string[];
  /** the ending proposed for the session, and the one decided */
  disposition?: { proposed?: string; decided?: string };
  /** `links.evidence` refs: what the session started from */
  evidence?: string[];
  /** the episode the record names */
  episode?: { number?: number; title?: string; folder?: string };
  /** the commits its `links.trace` names in this repository, as shas */
  commits?: string[];
  /** the record file's modification time */
  modified_at: string;
}

/**
 * Where the mapping stands on this host.
 * - `no-hub`: no hub configured (`MIADI_REPOSITORY_MAPPING_HUB` unset).
 * - `no-mapping-yet`: the hub clone holds no `.miadi/repository-mapping/`.
 * - `read`: the hub was read (a meta hub with the hubs it registers).
 * - `unreadable`: the folder is there and its manifest does not read.
 */
export type MappingState = "no-hub" | "no-mapping-yet" | "read" | "unreadable";

export interface HubState {
  state: MappingState;
  /** the hub clone or mapping folder configured */
  path?: string;
  hubs: HubStatus[];
  errors: number;
  warnings: number;
}

export interface RepositoryView {
  /** `repository:<owner>/<name>`, in the case the mapping holds, else the first record's */
  nodeId: string;
  owner: string;
  name: string;
  /** its web page: only a repository found on GitHub has one */
  url?: string;
  /** where it lives: github, host-git (a host's own git server), missing, or unchecked */
  where: { host: RepositoryHost; url?: string; note?: string; private?: boolean; archived?: boolean };
  /** whether a hub holds the repository's row */
  mapped: boolean;
  repository?: RepositoryFacet;
  /** the declared lifecycle against git */
  reading?: LifecycleReading;
  /** the hub the row came from */
  source?: string;
  features: FeatureFacet[];
  relations: RelationRow[];
  /** newest first */
  sessions: RepositorySession[];
  /** what it learned from, and who learned from it */
  lineage: RepositoryLineage;
  /** what it provides: its packages, CLIs and skills */
  capabilities: (CapabilityFacet & { kind?: CapabilityKind })[];
  /** the episodes its sessions worked in, most sessions first */
  episodes: { number?: number; title?: string; folder?: string; sessions: number }[];
}

export interface RepositorySummary {
  nodeId: string;
  owner: string;
  name: string;
  mapped: boolean;
  host: RepositoryHost;
  url?: string;
  lifecycle?: string;
  drift?: string;
  sessions: number;
  /** how many capabilities it provides */
  capabilities: number;
  /** the newest session's date */
  last_session?: string;
  /** distinct teams of its sessions, sorted */
  teams: string[];
}

export interface InventoryState {
  /** the inventory directory read */
  from: string;
  records: number;
  /** records that name no repository (no owner/name `repo`, no `links.trace` commit): counted, not shown */
  without_repo: number;
}

export interface RepositoryListing {
  hub: HubState;
  inventory: InventoryState;
  repositories: RepositorySummary[];
  /** named only where no repository was found: on GitHub (checked with a token) or on a host's git server */
  missing: RepositorySummary[];
}
