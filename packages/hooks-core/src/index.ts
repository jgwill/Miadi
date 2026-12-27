// Public barrel for @miadi/hooks-core.

// Safety validator (Phase 1)
export {
  GIT_COMMAND_VETO_EXIT_CODE,
  validateGitCommand,
  type GitCommandVerdict
} from "./validators/gitCommand";

// Canonical event taxonomy (Phase 0 → code)
export {
  AGENT_KINDS,
  CANONICAL_EVENTS,
  NATIVE_EVENT_MAP,
  isCanonicalEvent,
  toCanonicalEvent,
  type AgentKind,
  type CanonicalEvent,
  type RoutingInfo
} from "./events";

// Event envelope + idempotency
export {
  SCHEMA_VERSION,
  buildAgentEnvelope,
  deriveIdempotencyKey,
  stableStringify,
  terminalDomainId,
  type HookEventEnvelope,
  type HookEventSource,
  type PaneRole,
  type BuildEnvelopeInput,
  type IdempotencyParts
} from "./envelope";

// What a companion's seat reads of a fact, and a pull request as a fact (jgwill/Miadi#1461)
export { heardFactOf, outsideLine, type HeardFact } from "./heard";
export {
  GITHUB_REPOSITORIES,
  PULL_REQUEST_ACTIONS,
  PULL_REQUEST_EVENTS,
  normalizeGitHubPullRequest,
  type PullRequestAction,
  type PullRequestPayload
} from "./github-events";

// A file that arrived in a folder shared with a studio, as a fact (jgwill/Miadi#1461)
export {
  SHARED_FILES,
  SHARED_FILE_ARRIVED,
  normalizeSharedFile,
  type SharedFileArrival,
  type SharedFilePayload,
  type SharedNotice
} from "./shared-files";

// Service events: facts a service announces about its records (jgwill/Miadi#995)
export {
  REVIEW_SERVICE,
  TRANSCRIPT_SERVICE,
  REVIEW_CREATED_EVENT,
  REVIEW_TRANSCRIPT_EVENTS,
  REVIEW_EVENTS,
  reviewTraceId,
  deriveServiceIdempotencyKey,
  normalizeReviewServiceEvent,
  buildReviewCreatedEvent,
  reviewCreatedOf,
  buildReviewTranscriptEvent,
  type ReviewEvent,
  type ReviewTranscriptEvent,
  type ReviewCreatedPayload,
  type ReviewTranscriptPayload,
  // mail.received: an email arrived in a mailbox the factory reads (jgwill/Miadi#1024)
  MAIL_SERVICE,
  MAIL_RECEIVED_EVENT,
  MAIL_EVENTS,
  mailTraceId,
  normalizeMailEvent,
  buildMailReceivedEvent,
  mailReceivedOf,
  type MailEvent,
  type MailReceivedPayload,
  // the sender check a mail fact carries (jgwill/Miadi#1015)
  MAIL_AUTHENTICATED_BY,
  type MailAuthenticatedBy,
  type MailAuthentication
} from "./service-events";

// Dependency wait contracts
export {
  EPISODE_DEPENDENCY_AWAITING_EVENT,
  buildEpisodeDependencyAwaitingPayload,
  type BuildEpisodeDependencyAwaitingInput,
  type DependencyBundle,
  type DependencyReference,
  type DependencyReferenceInput,
  type DependencyStatus,
  type EpisodeDependencyAwaitingPayload
} from "./dependencies";

// Episode 099 plan-review event contracts
export {
  PLAN_REVIEW_EVENT_TYPES,
  isPlanReviewEventType,
  buildMiettePerspectiveReadyEvent,
  buildPlanAudioReviewRequestedEvent,
  buildPlanRevisionRequestedEvent,
  buildPlanApprovedEvent,
  buildPlanExecutionAuthorizedEvent,
  validatePlanReviewEvent,
  planReviewIdempotencyKey,
  type PlanReviewEventType,
  type PlanReviewEventEnvelope,
  type PlanReviewSource,
  type PlanProvenance,
  type PerspectiveReadyProvenance,
  type ReviewReturnProvenance,
  type PlanReviewSection,
  type PlanReviewBlock,
  type PlanDecisionBlock,
  type PlanAuthorizationBlock,
  type PlanReviewValidation,
  type BuildMiettePerspectiveReadyInput,
  type BuildPlanAudioReviewRequestedInput,
  type BuildPlanRevisionRequestedInput,
  type BuildPlanApprovedInput,
  type BuildPlanExecutionAuthorizedInput
} from "./plans";

// Episode 128 permission-evidence correlation
export {
  PLAN_PERMISSION_STATES,
  PERMISSION_NEUTRAL_EVENTS,
  derivePlanPermissionState,
  type PlanPermissionState,
  type PermissionEvidenceEvent,
  type IgnoredPermissionEvent,
  type PlanPermissionDerivation,
  type DerivePlanPermissionOptions
} from "./permission";

// Episode 128 supervised-launch record
export {
  validateSupervisedLaunch,
  type SupervisedLaunch,
  type SupervisedLaunchValidation
} from "./launch";

// Miette perspective discovery over sessiondata roots
export {
  PERSPECTIVE_FILENAME,
  discoverPlanPerspectives,
  perspectiveReadyEventFromRecord,
  type PlanPerspectiveRecord,
  type PerspectiveReadyFromRecordOptions
} from "./perspectives";

// Payload reading + stamping
export {
  defaultNow,
  parsePayload,
  readStdinText,
  stampPayload,
  type ParsePayloadOptions,
  type ParsePayloadResult,
  type StampedPayload
} from "./payload";

// Sessiondata writers
export {
  appendJsonl,
  ensureSessionDirs,
  recordAlias,
  recordEvent,
  resolveSessionDir,
  writeLastJson,
  type RecordEventInput,
  type RecordEventResult
} from "./sessiondata";

// Sinks
export { fileSink } from "./sinks/fileSink";
export { sessionIndexSink } from "./sinks/sessionIndexSink";
export type { HookSink, SinkContext } from "./sinks/types";

// Adapters
export {
  ADAPTERS,
  claudeAdapter,
  codexAdapter,
  copilotAdapter,
  defineAdapter,
  geminiAdapter,
  getAdapter,
  hermesAdapter,
  DEFAULT_SESSION_INDEX_PATH,
  type AgentAdapter,
  type AgentAdapterConfig,
  type RoutingSources,
  type SessionIdSource
} from "./adapters/index";

// Runtime + CLI
export {
  processHookEvent,
  type ProcessOptions,
  type ProcessResult
} from "./runtime";
export { runCli, type CliStreams } from "./cli";
