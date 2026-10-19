// Reading, on Node: the hub (a jgwill/jgwill clone, whose meta mapping reads
// the hubs it registers) and the session inventory. Read-only; nothing here
// writes a mapping or a record.

import { homedir } from "node:os";
import { join } from "node:path";
import { findMappingDir, readHub } from "@medicine-wheel/developer-repository-mapping/node";
import type { MergedMapping } from "@medicine-wheel/developer-repository-mapping";
import { readInventoryRecords } from "@miadi/hooks-interpreter";
import { listRepositories, repositoryView, sessionsByRepository, type SessionsByRepository } from "./join";
import type { HubState, InventoryState, RepositoryListing, RepositoryView } from "./types";

type Env = Record<string, string | undefined>;

/** The witness team's inventory: `MIADI_SESSION_INVENTORY_DIR`, else `~/workspace/.mino/session-inventory`. */
export function inventoryDir(env: Env = process.env): string {
  return env.MIADI_SESSION_INVENTORY_DIR?.trim() || join(homedir(), "workspace", ".mino", "session-inventory");
}

/** The hub to read: `MIADI_REPOSITORY_MAPPING_HUB`, a hub clone or its mapping folder. Unset means none. */
export function hubPath(env: Env = process.env): string | undefined {
  return env.MIADI_REPOSITORY_MAPPING_HUB?.trim() || undefined;
}

export interface ReadOptions {
  /** hub clone or mapping folder; default {@link hubPath} */
  hub?: string;
  /** inventory directory; default {@link inventoryDir} */
  inventory?: string;
}

export async function readHubState(path: string | undefined): Promise<{ hub: HubState; mapping?: MergedMapping }> {
  if (!path) return { hub: { state: "no-hub", hubs: [], errors: 0, warnings: 0 } };
  const dir = await findMappingDir(path);
  if (!dir) return { hub: { state: "no-mapping-yet", path, hubs: [], errors: 0, warnings: 0 } };
  const read = await readHub(dir);
  const errors = read.issues.filter((i) => i.severity === "error").length;
  return {
    hub: { state: read.merged ? "read" : "unreadable", path, hubs: read.hubs, errors, warnings: read.issues.length - errors },
    ...(read.merged ? { mapping: read.merged } : {}),
  };
}

export interface MapperRead {
  hub: HubState;
  mapping?: MergedMapping;
  inventory: InventoryState;
  sessions: SessionsByRepository;
}

export async function readMapper(options: ReadOptions = {}): Promise<MapperRead> {
  const { hub, mapping } = await readHubState(options.hub ?? hubPath());
  const from = options.inventory ?? inventoryDir();
  const sessions = sessionsByRepository(readInventoryRecords(from));
  return {
    hub,
    ...(mapping ? { mapping } : {}),
    inventory: { from, records: sessions.records, without_repo: sessions.withoutRepo },
    sessions,
  };
}

export async function repositoryListing(options: ReadOptions = {}): Promise<RepositoryListing> {
  const read = await readMapper(options);
  return { hub: read.hub, inventory: read.inventory, repositories: listRepositories(read.mapping, read.sessions) };
}

export async function repositoryDetail(
  repository: string,
  options: ReadOptions = {},
): Promise<{ hub: HubState; inventory: InventoryState; repository?: RepositoryView }> {
  const read = await readMapper(options);
  const view = repositoryView(repository, read.mapping, read.sessions, read.mapping?.sources);
  return { hub: read.hub, inventory: read.inventory, ...(view ? { repository: view } : {}) };
}
