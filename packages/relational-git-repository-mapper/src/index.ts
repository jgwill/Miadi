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
  LineageRowSchema,
  parseLineage,
  lineageOf,
  lineageGraph,
  type LineageRow,
  type LineageEdge,
  type LineageLink,
  type RepositoryLineage,
  type LineageGraph,
} from "./lineage";

export { SHIPPED_LINEAGE_JSONL, SHIPPED_LINEAGE_SOURCE } from "./shipped-lineage";

export {
  CAPABILITY_KINDS,
  capabilityId,
  kindOf,
  parsePackageJson,
  parseSkillFrontMatter,
  workspaceGlobs,
  packageManifests,
  skillFiles,
  capabilityRows,
  mergeCapabilityRows,
  providesEdges,
  capabilitiesOf,
  type CapabilityKind,
  type Artefact,
  type CapabilityRowContext,
  type ProvidesEdge,
} from "./capabilities";

export { SHIPPED_CAPABILITIES, SHIPPED_CAPABILITIES_SCANS, SHIPPED_CAPABILITIES_SOURCE } from "./shipped-capabilities";
export { scanRepository, type ScanOptions, type ScanResult } from "./scan";

export {
  inventoryDir,
  hubPath,
  readHubState,
  readMapper,
  repositoryListing,
  repositoryDetail,
  readLineage,
  repositoryLineage,
  readCapabilities,
  repositoryCapabilities,
  type ReadOptions,
  type MapperRead,
  type LineageRead,
  type LineageAnswer,
  type CapabilitiesRead,
  type CapabilitiesAnswer,
} from "./read";
