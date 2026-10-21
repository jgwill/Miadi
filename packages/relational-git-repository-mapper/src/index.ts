// @miadi/relational-git-repository-mapper — a git repository as Miadi sees it:
// the rows its owner hub holds beside the agent sessions that worked in it.
// "Repository" here is always a git repository, never the DDD Repository or a
// Data Mapper. Formerly @miadi/relational-repository-mapper (deprecated).

export type {
  RepositorySession,
  MappingState,
  HubState,
  RepositoryView,
  RepositorySummary,
  InventoryState,
  RepositoryListing,
} from "./types";

export {
  dayOf,
  teamOf,
  dispositionOf,
  sessionOf,
  repositoryKey,
  sessionsByRepository,
  repositoryView,
  listRepositories,
  type SessionsByRepository,
} from "./join";

export {
  inventoryDir,
  hubPath,
  readHubState,
  readMapper,
  repositoryListing,
  repositoryDetail,
  type ReadOptions,
  type MapperRead,
} from "./read";
