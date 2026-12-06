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
  parseTraceRef,
  repositoriesOfRecord,
  capabilityKey,
  capabilitySessions,
  type CapabilitySession,
  type CapabilityEntry,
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
  capabilityAddress,
  medicineWheelSkills,
  CODE_READERS,
  type CapabilityKind,
  type CodeReader,
  type Artefact,
  type CapabilityRowContext,
  type ProvidesEdge,
} from "./capabilities";

export { SHIPPED_CAPABILITIES, SHIPPED_CAPABILITIES_SCANS, SHIPPED_CAPABILITIES_SOURCE } from "./shipped-capabilities";
export { readRepositoryCapabilities, scanRepository, type RepositoryCapabilities, type ScanOptions, type ScanResult } from "./scan";

export {
  PackageReadingSchema,
  consumesEdges,
  bumpVersion,
  satisfies,
  impactOf,
  type PackageReading,
  type ConsumesEdge,
  type BumpLevel,
  type ImpactLink,
  type ImpactConsumer,
  type ImpactAnswer,
} from "./impact";

export {
  RepositoryHostSchema,
  RepositoryWhereSchema,
  parseWhere,
  whereOf,
  webUrlOf,
  type RepositoryHost,
  type RepositoryWhere,
} from "./hosts";

export { checkWhere, type CheckWhereOptions } from "./where";
export { SHIPPED_PACKAGES } from "./shipped-capabilities";
export { SHIPPED_HOSTS, SHIPPED_HOSTS_SOURCE } from "./shipped-hosts";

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
  repositoryCapabilitiesLive,
  readCloneCapabilities,
  findRepositoryClone,
  cloneRoots,
  isRepositoryCapabilityFile,
  OWN_FILE_NOT_A_MAP,
  type CloneReading,
  stageOf,
  readWhere,
  readPackages,
  repositoryImpact,
  findCapability,
  findFeature,
  featureAddress,
  type FeatureRecord,
  type FeatureLookup,
  type RealizedCapability,
  type CapabilityRecord,
  type RelatedCapability,
  type ReadOptions,
  type MapperRead,
  type LineageRead,
  type LineageAnswer,
  type CapabilitiesRead,
  type CapabilitiesAnswer,
  type WhereRead,
  type ImpactRead,
} from "./read";

export {
  capabilitiesOfCommit,
  changedCapabilities,
  changesOnlyVersions,
  remoteRepository,
  CommitReadError,
  type CommitCapability,
  type CommitCapabilities,
  type CommitCapabilitiesOptions,
  type CommitReadFailure,
  type ChangedCapabilitiesInput,
} from "./commit";
