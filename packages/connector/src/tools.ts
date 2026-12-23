/**
 * The connector's tools: the verbs of jgwill/Miadi#815 ("Connector v2") and
 * #816 (Review Bridge), each a thin adapter over a Miadi route, the review
 * service, or the connector's own ledger.
 *
 * Three kinds:
 * - reads (readOnlyHint), for any signed-in person, within their Miadi tier;
 * - contributions, which append a record in the person's name (scope
 *   miadi:contribute) and change nothing else;
 * - requests, which append a record awaiting approval and return the page
 *   where a person with Miadi's write tier approves it. Only that page runs it.
 */
import { z } from "zod";
import { citationStyleSchema, DEFAULT_CITATION_STYLE, researchBibliographySchema, researchReportTemplate } from "@miadi/research-report";
import { proofWithoutHost } from "@miadi/inquiry-weave";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import type { ConnectorConfig } from "./config.js";
import type { MiadiClient } from "./miadi.js";
import { MiadiError } from "./miadi.js";
import type { ReviewClient, ReviewSummary } from "./reviews.js";
import { reviewIdOf, videoIdOf } from "./reviews.js";
import type { JsonFile, Ledger } from "./store.js";
import type { OAuthState } from "./oauth.js";
import { SCOPE_APPROVE, SCOPE_CONTRIBUTE } from "./oauth.js";
import { DeliveryRefusal, type ClientFile, type DeliveryTarget } from "./delivery.js";
import type { MiadiPerson } from "./people.js";
import {
  CIRCLES,
  CIRCLE_IDS,
  CLAIM_CATEGORIES,
  DOMAINS,
  HANDOFF_STATES,
  current,
  newRecordId,
  type ConnectorRecord,
  type RecordKind,
} from "./records.js";
import { VERSION } from "./version.js";
import { DEFAULT_MEDIA_DOOR, filmOf, isFilmRecord, piecesOf, type Film } from "./media.js";
import {
  AlreadyDecided,
  DECISIONS,
  noteRequired,
  DecisionConflict,
  KIND_LABELS,
  ModelFloorUnmet,
  ProviderChoiceRequired,
  STILL_RUNNING,
  StaleVersion,
  approvalStateOf,
  accountPlanOf,
  accountRefusedNow,
  approverRoutingOf,
  startAccountsFor,
  consequenceOf,
  decide,
  decisionWaitOf,
  isApprovable,
  isBeingDecided,
  isClaudeRouted,
  logDecision,
  readQueueState,
  transcriptJobIo,
  requestProjection,
  settleWithin,
  type ApprovalDeps,
  type Decided,
  type Decision,
} from "./approve.js";
import { RevisionRefused, requestHistory, revisionRecord, supersedeRecords, versionOf } from "./revisions.js";
import { coverage } from "./captions.js";
import { readingRuntimeReport } from "./reading/runtime-report.js";
import { ensureTranscript, transcriptStatus, type TranscriptLinks, type TranscriptStatus } from "./transcript-job.js";
import { DECISIONS_CARD_EARLIER_URIS, DECISIONS_CARD_HTML, DECISIONS_CARD_URI, DECISION_TOKENS_META, type DecisionTokens } from "./decisions.js";
import {
  applyFloor,
  CLAUDE_MODELS,
  CLAUDE_MODELS_VERIFIED,
  claudeModelCandidates,
  claudeModelConfig,
  firstModelInTranscript,
  floorOf,
  floorRefusal,
  JEV_WITHIN_CLAUDE,
  labelsOf,
  MODEL_NAME,
  modelPlan,
  modelsMeetingFloor,
  type ApproverRouting,
} from "./claude-models.js";
import { discoverProviders, jevConfigOf, resolveProvider, routerPreflight, PROVIDERS, type DiscoveryProbe, type ProviderId } from "./providers.js";
import type { DraftReview, DraftReviewService } from "./draft-review.js";
import { MODEL_ASPECT } from "./mission-standard.js";
import { authorizesActions, missionStatus, primaryIssueOf, resolveMissionSubject } from "./mission-status.js";
import { authorizationReceipt, authorizeProvider, CHOICE_PROVIDERS, isPersonId, needsPersonChoice, providerPolicyOf, type ProviderAuthorization } from "./provider-policy.js";
import {
  candidatesFor,
  CRITICALITIES,
  jevAdapter,
  modelPreflight,
  PREFLIGHT_CONTRACT,
  PREFLIGHT_VERSION,
  TASK_TYPES,
  type JevAdapter,
} from "./model-preflight.js";
import { ShelfRefusal, listShelfArtefacts, readShelfArtefact } from "./research-shelf.js";
import { AudienceRefusal, MAX_AUDIENCE, deliver, outcome, parseAudience, reportOf, sharesOf, type AudienceTarget } from "./research-delivery.js";
import { isShareRelation, shareTarget } from "./record-shares.js";
import { cites, parseChronicleAddress, refMatcher } from "./refs.js";
import { commentOf, commentsOf, formatPosition, isComment, sameMedia, type CircleTurn } from "./comments.js";
import { registerCeremonyTools } from "./ceremonies.js";
import { claudeSeatsById, DELIVERY_STATES, readSteerDelivery, revokeInInbox, seatInPane, settlementOf, type RuntimeDeps, transcriptPathOf } from "./runtime-steer.js";
import { endStanding, looksLikeSessionId, parseSessionAddress, reachSession, SAME_WORDS_MS, standingPermissionOf, steersUnder, stoppedMission } from "./standing-steer.js";
import { ADAPTERS, readFactoryConfig, runSteering, STEERING_CONTRACT_ID, steeringSupport, type AdapterProbe, type SteeringSupport } from "./steering-adapters.js";
import { checkGrant, isBusy, steerAttempts, steeringGrantOf, steeringRevoked, steerSession, type TmuxLike } from "./steer.js";
import { accountTmux, missionAccountOf, ownAccount } from "./account-door.js";
import { accountChoiceOf, accountLabel, accountRefusal, choosesAccount, defaultAccountOf, openAccounts, type StartAccounts } from "./mission-account.js";
import { factoryLedgerPath, readFactoryReceipts, receiptsForRecord, recordsForSession, type FactoryReceipt } from "./factory-receipt.js";
import { associationOf, missionResult, redactResult, type GithubAnswer, type GithubGet } from "./mission-result.js";
import { capabilitiesInput, clonesFromEnv, readChangedCapabilities, resolveCapabilities, type DeclaredCapability } from "./capabilities.js";
import { factoryDir as defaultFactoryDir } from "./queue-state.js";
import { join } from "node:path";
import { readingScope, canonicalVideo, suppliedDialogue } from "./reading/contract.js";
import { workflowId } from "./reading/workflow.js";
import { readingTask } from "./reading/adapters.js";
import { recordsSeenBy, redactRecord } from "./record-view.js";
import {
  INTENTION_ID,
  INTENTION_STATES,
  PROVISIONAL,
  chartIdOf,
  chartProblems,
  chartRecords,
  carriedCompletedSteps,
  changedFields,
  completedStepsRefusal,
  contentOf,
  isIntention,
  missionOf,
  chartWithMissions,
  liveMissionOf,
  missionEnd,
  missionRecordOf,
  missionsOf,
  readStewardship,
  stewardRecordOf,
  parentRefusal,
  readChart,
  revisionsOf,
  type IntentionBody,
  type IntentionContent,
} from "./intentions.js";
import {
  MAX_REGISTRATION_BYTES,
  MIN_REGISTRATION_BYTES,
  REGISTRY_REVIEW_KIND,
  REVIEW_SOURCE_RELATION,
  ScreenwalkRefusal,
  inventoryOf,
  listRegistrations,
  looksLikeScreenwalk,
  namesOf,
  namesScreenwalk,
  pageText,
  partIndex,
  readBrief,
  readMoments,
  readRegistration,
  readinessOf,
  registryOrigins,
  relateRegistration,
  reviewRecordsOf,
  reviewRelationsOf,
  screenwalkRefOf,
  screenwalksOfReview,
  selectRegistration,
  videoOf,
  type ScreenwalkRef,
} from "./screenwalks.js";
import { annotateTools, clientToolsBlock, type ClientKey, type ClientLists } from "./client-tools.js";
import { activeShares, artefactVisibility, readArtefactWeave, ResearchDeliveryError, ResearchReportValidationError, saveResearchArtefact } from "@miadi/inquiry-weave";
import { checkShelfIdentity } from "./shelf-identity.js";
import { ResearchUploads, UploadRefusal } from "./uploads.js";
import {
  DEFAULT_PAGE_BYTES,
  FOUNDATIONS_PERMISSION,
  FileRefusal,
  MAX_TEXT_BYTES,
  MIN_PAGE_BYTES,
  TEXT_TYPES,
  checkRelativePath,
  episodeNumberOf,
  extensionOf,
  fileRef,
  holdsFoundationRead,
  isFoundationDoc,
  pageOf,
  parseFileRef,
  type MiadiText,
} from "./episode-files.js";

/** Which standard judges a mission now, and whether Jev takes part; no key value is read into it. */
async function standardStatus(service: DraftReviewService) {
  const standard = await service.standard();
  return {
    name: standard.name,
    version: standard.version,
    source: standard.source,
    ...(standard.note ? { note: standard.note } : {}),
    // S7 is checked in code while the stored standard has none of its own (jgwill/Miadi#1028).
    aspects: [...standard.aspects, ...(standard.aspects.some((a) => a.code === MODEL_ASPECT.code) ? [] : [{ ...MODEL_ASPECT, checked_in: "code" as const }])].map((a) => ({
      code: a.code,
      name: a.name,
      requires: a.requires,
      settled_by: a.settled_by,
      ...("checked_in" in a ? { checked_in: a.checked_in } : {}),
    })),
    jev: service.jevConfigured ? "configured" : "unconfigured",
  };
}

export interface ToolContext {
  config: ConnectorConfig;
  miadi: MiadiClient;
  reviews: ReviewClient;
  ledger: Ledger<ConnectorRecord>;
  oauthState: JsonFile<OAuthState>;
  /** The factory directory holding queue/ (default /srv/miadi/factory). */
  factoryDir?: string;
  /** What the in-chat approval card needs to run a decided request. */
  approval?: ApprovalDeps;
  decisionTokens?: DecisionTokens;
  /** The steering surface (jgwill/Miadi#893); absent, steering answers unavailable. */
  tmux?: TmuxLike;
  /** The door to another local account's sessions, and the account this connector runs as (jgwill/Miadi#1282); tests inject both. */
  accountTmux?: (account: string) => TmuxLike;
  ownAccount?: string;
  /** Where sessions and their steering inboxes live (jgwill/Miadi#930). Absent, no runtime route is known. */
  steeringRuntime?: RuntimeDeps;
  /** Asks the factory runner for a pass now. Its timer is the net (jgwill/Miadi#942). */
  wakeRunner?: () => void;
  tmuxSessions?: () => string[];
  /** Provider discovery probes; tests inject fakes (jgwill/Miadi#893). */
  providersProbe?: DiscoveryProbe;
  /** Where to read which steering adapters this host would load (jgwill/Miadi#942). Default: this account's home. */
  steeringProbe?: AdapterProbe;
  /** The configured default model of a provider; tests inject fakes (jgwill/Miadi#913). */
  modelOf?: (provider: ProviderId) => string | null;
  /** A Jev decider; tests inject a synthetic fixture. Absent, the connector's env decides (jgwill/Miadi#913). */
  jevAdapter?: JevAdapter;
  /** The report a drafted mission gets against the mission standard (jgwill/Miadi#939). */
  draftReview?: DraftReviewService;
  /** Re-peek delay after a steer is typed (default 4000ms; tests pass 0). */
  steerSettleMs?: number;
  /** Where a repository's clone lives on this host, for reading the commits of a completion (jgwill/Miadi#993). Default: MIADI_CONNECTOR_CLONES, then the service's own checkout for jgwill/Miadi. */
  clones?: (repository: string) => string | undefined;
  /** The tool list this request's client last fetched, and under which key it is kept (jgwill/Miadi#1180, client-tools.ts). Absent, get_capabilities says nothing of it. */
  clientTools?: { lists: ClientLists; key: ClientKey | null };
}

type Extra = { authInfo?: AuthInfo };

class ToolRefusal extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly detail?: unknown,
  ) {
    super(message);
  }
}

function personOf(extra: Extra): { person: MiadiPerson; auth: AuthInfo } {
  const auth = extra.authInfo;
  const person = auth?.extra?.person as MiadiPerson | undefined;
  if (!auth || !person) throw new ToolRefusal("unauthenticated", "No signed-in person on this request.");
  return { person, auth };
}

function requireContribute(auth: AuthInfo): void {
  if (!auth.scopes.includes(SCOPE_CONTRIBUTE)) {
    throw new ToolRefusal("insufficient_scope", "This sign-in did not allow contributions. Sign in again and allow contributions in your name.");
  }
}

function requireTier(person: MiadiPerson, tier: "read" | "write"): void {
  const ok = person.api_tier === "write" || (tier === "read" && person.api_tier === "read");
  if (!ok) {
    throw new ToolRefusal(
      "forbidden",
      `Miadi gives the ${person.role ?? "current"} role ${person.api_tier ? `the ${person.api_tier} tier` : "no API tier"}; this tool needs the ${tier} tier.`,
    );
  }
}

const ok = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] });
const fail = (value: unknown) => ({ isError: true, content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] });

function wrap<A>(fn: (args: A, extra: Extra) => Promise<unknown>) {
  return async (args: A, extra: Extra) => {
    try {
      return ok(await fn(args, extra));
    } catch (error) {
      if (error instanceof ToolRefusal) return fail({ error: error.code, message: error.message, ...(error.detail ? { detail: error.detail } : {}) });
      if (error instanceof ScreenwalkRefusal) return fail({ error: error.code, message: error.message, ...(error.detail ? { detail: error.detail } : {}) });
      if (error instanceof DeliveryRefusal) return fail({ error: error.code, message: error.message, ...(error.detail ? { detail: error.detail } : {}) });
      if (error instanceof UploadRefusal) return fail({ error: "invalid_upload", message: error.message });
      if (error instanceof FileRefusal) return fail({ error: error.code, message: error.message });
      if (error instanceof MiadiError) {
        const unavailable = error.status === 0;
        return fail({
          error: unavailable ? "unavailable" : error.status === 404 ? "not_found" : "miadi_error",
          status: error.status,
          path: error.path,
          body: error.body,
        });
      }
      return fail({ error: "failed", message: error instanceof Error ? error.message : String(error) });
    }
  };
}

const READ = { readOnlyHint: true, destructiveHint: false, openWorldHint: false } as const;
const WRITE = { readOnlyHint: false, destructiveHint: false, openWorldHint: false } as const;

const refs = z.array(z.string()).max(50).default([]).describe("References: miadi-review:<uuid>, miadi-chronicle://<n>, miadi-screenwalk:<id>, owner/repo#n, session:<uuid>, a record id, or a URL.");
const circle = z.enum(CIRCLE_IDS);
const audienceIds = z.array(z.string().min(1).max(200)).max(MAX_AUDIENCE).optional();
const claim = z.enum(CLAIM_CATEGORIES).describe("observed, hypothesis, desired_future, fiction or verified_implementation.");

const primaryIssue = z
  .string()
  .regex(/^[\w.-]+\/[\w.-]+#\d+$/)
  .optional()
  .describe("owner/repo#n: the one issue this mission implements. Other refs stay related. Without it, mission_status can only infer the mission from the first issue in refs (jgwill/Miadi#913).");

const deliveryField = z.string().min(1).max(500).optional().describe("The one exact place the result lands: a path, a branch, a pull request, an issue, a review or an episode. Not a kind of place or a choice among places (jgwill/Miadi#939).");
/** The local account a mission opens in, or the one its named session runs in (jgwill/Miadi#1282, #1301). */
const accountField = z
  .string()
  .regex(/^[a-z_][a-z0-9_-]{0,31}$/)
  .optional()
  .describe(
    "The local account on the factory host the mission runs in. Leave it out: it opens in the requester's own account. Name one only when the person asks for another, for example mia. Miadi decides which a person may start in: their own, and those of people they hold full trust toward (get_capabilities.mission_accounts lists them); the approver is checked too and may choose another. With `session`, the account that session runs in, or where it opens when it does not run.",
  );
const personWordsField = z.string().min(1).max(4000).optional().describe("The person's own words, verbatim from your conversation, for any rule, correction or decision the mission credits to them. The person reads them on the card and the worker reads them in the brief.");

/** Refs with the declared primary issue first, never duplicated. */
function withPrimary(refs: string[], primary: string | undefined): string[] {
  return primary ? [primary, ...refs.filter((r) => r !== primary)] : refs;
}

/**
 * What a mission names, resolved against the registry before anything is stored: an address the
 * registry does not hold is refused by name (brings-into-being may name one with no row yet), and one
 * refusal stores nothing (jgwill/Miadi#993).
 */
function declareCapabilities(input: ReadonlyArray<{ address: string; relation: "uses" | "revises" | "brings-into-being" }>): DeclaredCapability[] {
  const { declared, refused } = resolveCapabilities(input);
  if (refused.length) {
    throw new ToolRefusal(
      refused.every((r) => r.code === "not_in_registry") ? "unknown_capability" : "invalid_capability",
      `${refused.map((r) => r.message).join(" ")} Nothing was stored.`,
      { refused },
    );
  }
  return declared;
}

/**
 * Why GitHub did not answer a reference (jgwill/Miadi#913 B). A 404 without a
 * token is a private repository as often as a missing issue, so nothing here is
 * ever reported as not found.
 */
export function githubAccess(status: number, hasToken: boolean): string {
  if (status === 404) return hasToken ? "not_visible_to_token" : "no_github_token";
  if (status === 401) return "token_rejected";
  if (status === 403 || status === 429) return "forbidden_or_rate_limited";
  return `github_${status}`;
}

/** GitHub answers kept briefly, so one status read does not spend the unauthenticated rate limit twice. */
const githubCache = new Map<string, { at: number; answer: GithubAnswer }>();
const GITHUB_CACHE_MS = 5 * 60_000;

/** A GitHub REST read as the connector can make it: GITHUB_TOKEN when the host has one, else anonymous. */
export function githubGetter(fetchImpl: typeof fetch = fetch, token: string | undefined = process.env.GITHUB_TOKEN): GithubGet {
  return async (path) => {
    // Keyed by whether a token was sent: an anonymous 404 is not a token's answer (#922 R9).
    const key = `${token ? "token" : "anonymous"}:${path}`;
    const hit = githubCache.get(key);
    if (hit && Date.now() - hit.at < GITHUB_CACHE_MS) return hit.answer;
    const headers: Record<string, string> = { accept: "application/vnd.github+json", ...(token ? { authorization: "Bearer " + token } : {}) };
    let answer: GithubAnswer;
    try {
      const res = await fetchImpl(`https://api.github.com${path}`, { headers, signal: AbortSignal.timeout(15_000) });
      answer = res.ok ? { ok: true, json: await res.json() } : { ok: false, status: res.status, access: githubAccess(res.status, Boolean(token)) };
    } catch {
      answer = { ok: false, status: 0, access: "unreachable" };
    }
    // Rate limits and outages are not kept: the next read asks again.
    if (answer.ok || answer.status === 404) {
      if (githubCache.size >= 500) for (const [k, v] of githubCache) if (Date.now() - v.at >= GITHUB_CACHE_MS) githubCache.delete(k);
      if (githubCache.size < 1000) githubCache.set(key, { at: Date.now(), answer });
    }
    return answer;
  };
}

/** Whether the steering transport works now: registered is not operational (jgwill/Miadi#909). */
/**
 * The provider interface as a client reads it (jgwill/Miadi#930). A correction goes to the session's
 * own runtime, and busy is normal. Only the adapter named here exists. No other provider is assumed
 * to behave like Claude Code.
 */
/** A steer being sent now, by its record: a retry arriving during it waits for this answer and sends nothing (jgwill/Miadi#930). */
const steersInFlight = new Map<string, Promise<void>>();

export const STEERING_CONTRACT = {
  contract: STEERING_CONTRACT_ID,
  busy_is_normal: true,
  connector: "Admits the steer, resolves mission → session → runtime, hands it to that session's inbox and reports what the runtime accepted. It does not watch tools or wait for idle.",
  runtime: "The agent's own lifecycle presents it to its model at the next supported continuation. Each provider's adapter says which one, and what it was shown to do on a real session.",
  delivery_states: DELIVERY_STATES,
  provider_adapters: {
    ...Object.fromEntries(Object.values(ADAPTERS).map((a) => [a.provider, { route: a.route, level: "same_turn", continuation: a.continuation, idle: a.idle, needs: a.needs, tested_on: a.tested_on, limits: a.limits }])),
    gemini: { route: "unsupported" },
  },
} as const;

export function steeringTransport(tmux: TmuxLike | undefined): { tool: "registered"; transport: "operational" | "unavailable"; reason?: string } {
  if (!tmux) return { tool: "registered", transport: "unavailable", reason: "The connector host was started without a steering surface." };
  if (tmux.available && !tmux.available()) return { tool: "registered", transport: "unavailable", reason: "The host's tmux server does not answer." };
  return { tool: "registered", transport: "operational" };
}

function episodeRef(input: string): string {
  // miadi-chronicle://316, miadi-chronicle:316, chronicle:<folder>, a folder, or a number
  return encodeURIComponent(input.replace(/^miadi-chronicle:(\/\/)?/, "").replace(/^chronicle:/, "").trim());
}

/** How a mission's Claude Code model is named or chosen, on both kinds that launch one (jgwill/Miadi#943). */
const launchModelFields = {
  model: z
    .string()
    .regex(MODEL_NAME)
    .optional()
    .describe("The Claude Code model to launch on. Name it only when the person asked for that model; leave it out and Jev chooses among the permitted Claude Code models when it is approved. A model on a mission that runs on any other provider is refused."),
  task_type: z
    .enum(TASK_TYPES)
    .optional()
    .describe("The kind of task, which with criticality is all Jev learns of it when it chooses the model. Set it: left out, the task is labelled implementation, which the fit notes give to Sonnet, and the draft review and the approval page say the label was a default."),
  criticality: z.enum(CRITICALITIES).optional().describe("Left out, normal, and the approval page says it was a default."),
  model_floor: z
    .string()
    .regex(MODEL_NAME)
    .optional()
    .describe(
      "The weakest Claude Code model this mission may run on (opus, sonnet, haiku or fable), when the person's words set a floor such as \"needs a high-reasoning model\" or \"at least opus\". Jev then chooses only among permitted models at or above it, and reads no words. When no permitted model meets it, approving is refused and the approval page says so before the click.",
    ),
};

/** Registers every tool, and returns the names it registered: what a tools/list of this server answers. */
export function registerTools(server: McpServer, ctx: ToolContext): { tools: string[] } {
  const { config, miadi, reviews, ledger } = ctx;

  // The names as they are registered, for the record of what each client last fetched (client-tools.ts).
  const offered: string[] = [];
  const registerTool = server.registerTool.bind(server) as (...a: unknown[]) => unknown;
  server.registerTool = ((name: string, ...rest: unknown[]) => {
    offered.push(name);
    return registerTool(name, ...rest);
  }) as typeof server.registerTool;

  // One server is made per request, so the person a tool call runs for is this request's viewer.
  let viewer: MiadiPerson | undefined;
  /**
   * The signed-in person, held to Miadi's read tier unless the tool says
   * otherwise: a person Miadi gives no API tier reaches get_capabilities,
   * read_episode_file's foundation documents and the inquiry shelf's two reads,
   * where the shelf's own rule decides (jgwill/Miadi#1005).
   */
  const who = (extra: Extra, minTier: "read" | "none" = "read") => {
    const found = personOf(extra);
    if (minTier === "read") requireTier(found.person, "read");
    viewer = found.person;
    return found;
  };
  /** What a record shows to the viewer (`record-view.ts`, shared with the factory's pages). */
  const redact = (r: ConnectorRecord): ConnectorRecord => redactRecord(r, viewer);

  const actorOf = (person: MiadiPerson, auth: AuthInfo) => {
    const client = ctx.oauthState.read().clients[auth.clientId];
    return { person_id: person.id, name: person.name, client_id: auth.clientId, ...(client?.client_name ? { client_name: client.client_name } : {}) };
  };

  const approvalUrl = (id: string) => `${config.publicUrl}/approve/${encodeURIComponent(id)}`;

  /** The record this person already made with this key, which the same key hands back instead of a duplicate. */
  const priorOf = (kind: RecordKind, person: MiadiPerson, key: string | undefined): ConnectorRecord | undefined =>
    key
      ? // A request already decided (approved, declined, sent back) is not handed back: the same key makes a new one.
        all().find(
          (r) =>
            r.kind === kind &&
            r.idempotency_key === key &&
            r.actor.person_id === person.id &&
            (r.approval_state === undefined || r.approval_state === "awaiting_approval" || r.approval_state === "not_required"),
        )
      : undefined;

  const append = (
    kind: RecordKind,
    person: MiadiPerson,
    auth: AuthInfo,
    fields: Partial<ConnectorRecord> & { body: Record<string, unknown> },
  ): ConnectorRecord => {
    const prior = priorOf(kind, person, fields.idempotency_key);
    if (prior) return prior;
    return ledger.append({
      id: newRecordId(kind),
      kind,
      created_at: new Date().toISOString(),
      actor: actorOf(person, auth),
      refs: [],
      evidence_refs: [],
      ...fields,
    });
  };

  /** A person's standing preferences are read by that person and by the write tier. */
  const reviewShownTo = (review: DraftReview | undefined, r: ConnectorRecord, reader: MiadiPerson) =>
    review ? (reader.api_tier === "write" || r.actor.person_id === reader.id ? review : { ...review, preferences: [] }) : null;

  /** The report for a mission's current version; a failure here never refuses the request (jgwill/Miadi#939). */
  const draftReviewOf = async (r: ConnectorRecord) =>
    ctx.draftReview ? ctx.draftReview.review(all().find((x) => x.id === r.id) ?? r, all()) : { state: "unavailable", message: "This connector runs no draft review." };

  /**
   * A forwarded steer's record moves when the runtime's evidence moves: done once the model has it,
   * stopped once it never will. The ledger then agrees with its delivery on every surface that reads it
   * (jgwill/Miadi#930). This only reads the inbox and the transcript, and appends when something changed.
   */
  const settleSteers = () => {
    if (!ctx.steeringRuntime) return;
    for (const r of current(ledger.all())) {
      if (r.kind !== "session_steer_request") continue;
      const settled = settlementOf(ctx.steeringRuntime, r);
      if (!settled) continue;
      ledger.append({
        id: newRecordId(r.kind),
        kind: r.kind,
        created_at: new Date().toISOString(),
        actor: r.actor,
        refs: r.refs,
        evidence_refs: r.evidence_refs,
        supersedes: r.id,
        ...(r.approval_state ? { approval_state: r.approval_state } : {}),
        state: settled.state,
        completion_receipt: { ...r.completion_receipt, outcome: settled.outcome, delivery_state: settled.outcome, settled_at: new Date().toISOString(), ...(settled.at ? { delivered_at: settled.at } : {}), message: settled.message },
        body: r.body,
      });
    }
  };
  /** Every record, folded; for logic. What a tool returns goes through `shown`. */
  const all = () => {
    settleSteers();
    return current(ledger.all());
  };
  const records = () => recordsSeenBy(all(), viewer);

  /** Whether the person's assistants may steer running sessions with no decision each time, and how (jgwill/Miadi#1306). */
  const standingOut = (person: MiadiPerson) => {
    const page = `${config.publicUrl}/steering`;
    const permission = standingPermissionOf(all(), person.id);
    if (!permission) return { state: "off", page, meaning: `${person.name} gives it once on that page, signed in there. Until then a session with no approved run cannot be steered from here, and a steer its run does not cover waits for a decision.` };
    return {
      state: "on",
      id: permission.id,
      since: permission.created_at,
      steers: steersUnder(all(), permission.id).length,
      covers: "every running session Miadi lets you type into: your own accounts and the ones that trust you. Miadi is asked at each steer.",
      how: "request_session_steer with session (tmux name, miadi-tmux:// address or agent session id) and instruction. No run_request, no card, no approval. When your client's tool list still requires run_request, put the session there: run_request \"session:<name or id>\".",
      end: `revoke_session_steering with only a reason, or ${page}`,
      page,
    };
  };

  /** Which provider a run may launch with and who authorized it, as every surface shows it (jgwill/Miadi#926). */
  const providerAuthorizationOf = (r: ConnectorRecord | undefined): ProviderAuthorization | undefined =>
    r && r.kind === "run_request" ? authorizeProvider(r, ledger.all(), { requireFresh: r.approval_state === "awaiting_approval" }) : undefined;
  const authorizationOut = (a: ProviderAuthorization) => ({
    ...authorizationReceipt(a),
    explanation: a.explanation,
    ...(a.not_binding ? { not_binding: a.not_binding } : {}),
  });
  /** The intention a mission carries out: its label, state and steward at the write tier, its id alone below it (jgwill/Miadi#1280). */
  const withIntention = (writeTier: boolean, status: any) => {
    const subject = status?.subject?.id ? all().find((r) => r.id === status.subject.id) : undefined;
    const id = subject?.body?.intention_id;
    if (typeof id !== "string") return status;
    const intention = writeTier ? all().find((r) => r.id === id && isIntention(r)) : undefined;
    const b = intention?.body as IntentionBody | undefined;
    return { ...status, intention: b ? { id, label: b.label, state: b.state, steward: b.steward } : { id } };
  };
  /** A mission's status with the authorization of its provider, and a note when the provider that ran was never authorized. */
  const withProviderAuthorization = (status: any) => {
    const subject = status?.subject?.id ? all().find((r) => r.id === status.subject.id) : undefined;
    const a = providerAuthorizationOf(subject);
    if (!a) return status;
    // An approval records the authorization it was given; a run approved before jgwill/Miadi#926 recorded none.
    const given = (subject?.completion_receipt as Record<string, any> | undefined)?.provider_authorization;
    const actual = typeof status.provider?.actual === "string" ? status.provider.actual : null;
    const unauthorizedLaunch = Boolean(actual && needsPersonChoice(actual) && !a.authorized && !given?.authorized);
    return {
      ...status,
      provider_authorization: { ...authorizationOut(a), ...(given ? { at_approval: given } : {}), ...(unauthorizedLaunch ? { launched_without_authorization: true } : {}) },
      ...(unauthorizedLaunch
        ? {
            notes: [
              ...(Array.isArray(status.notes) ? status.notes : []),
              `${actual} ran for this mission without ${a.requester.name}'s own choice for it on record (jgwill/Miadi#926). Nothing was stopped or re-run because of it.`,
            ],
          }
        : {}),
    };
  };
  const uploads = new ResearchUploads(join(config.stateDir, "uploads"));
  /** The records that cite a reference. An episode's address is compared by the episode it names, whatever its written form (./refs.ts, jgwill/Miadi#1093). */
  const touching = (ref: string) => {
    const is = refMatcher(ref);
    return records().filter((r) => cites(r, is) || r.id === ref);
  };
  /** The factory runner's delivery receipts, read fresh: operator data, for the write tier only. */
  const receipts = (): FactoryReceipt[] => readFactoryReceipts(factoryLedgerPath(ctx.factoryDir ?? defaultFactoryDir()));
  /** The Claude Code models this host permits, and the one it falls back to (jgwill/Miadi#943). */
  const modelConfig = () => claudeModelConfig(ctx.factoryDir ?? defaultFactoryDir(), ctx.modelOf);
  /** What the card offers a person approving with changes, and what the mission is chosen from now (jgwill/Miadi#1029). */
  const modelChoiceOf = (r: ConnectorRecord) => {
    const b = r.body as Record<string, unknown>;
    const config = modelConfig();
    const t = labelsOf(b);
    const floor = floorOf(b);
    const named = typeof b.model === "string" && b.model ? b.model : null;
    return {
      permitted: config.permitted,
      ...(named ? { requested_model: named } : { task_types: TASK_TYPES, criticalities: CRITICALITIES, labels: { task_type: { value: t.type, set_by: t.labels.task_type }, criticality: { value: t.criticality, set_by: t.labels.criticality } } }),
      ...(floor ? { floor, met_by: modelsMeetingFloor(config, floor) } : {}),
    };
  };
  /** The body mark of a request whose model Jev chooses, when it runs on Claude Code. */
  const routedOn = (provider: string) => (provider === "claude" ? { model_routing: JEV_WITHIN_CLAUDE } : {});
  const factoryConfig = () => readFactoryConfig(ctx.factoryDir ?? defaultFactoryDir()) as (NonNullable<AdapterProbe["factory"]> & { person_default_provider?: Record<string, string> }) | null;
  /** A person's policy with what the operator's factory.json says for them. */
  const policyOf = (personId: string) => providerPolicyOf(ledger.all(), personId, factoryConfig()?.person_default_provider);
  /** What a new session of this provider on this host can promise, before anyone depends on it. */
  const steeringOf = (providerId: string, cliVersion?: string | null): SteeringSupport => steeringSupport(providerId, cliVersion, { factory: factoryConfig(), ...ctx.steeringProbe });
  const steeringOfCard = runSteering(() => discoverProviders(ctx.providersProbe), () => ({ factory: factoryConfig(), ...ctx.steeringProbe }));
  /** The accounts this person may start a mission in, asked of Miadi as them (jgwill/Miadi#1301). */
  const startsOf = (person: MiadiPerson): Promise<StartAccounts> => startAccountsFor(ctx.approval ?? { miadi }, person);
  const planOf = (personId: string) => accountPlanOf({ ...(ctx.ownAccount ? { ownAccount: ctx.ownAccount } : {}), factoryDir: ctx.factoryDir }, personId);
  const choicesOut = (known: StartAccounts) => known.accounts.map((x) => ({ account: x.account, ...(x.owner ? { owner: x.owner } : {}), yours: x.own, factory: x.factory }));
  /**
   * Where a new mission of this person opens: the account they name, checked when no session is named (a session is checked
   * where it runs, at approval), and their own default, kept apart so that naming nobody stays readable on the record.
   */
  const missionAccount = async (person: MiadiPerson, named: string | undefined, session: string | undefined) => {
    const known = await startsOf(person);
    const plan = planOf(person.id);
    if (named && !session && known.state !== "unavailable") {
      const why = accountRefusal({ account: named, by: "request" }, { kind: "run_request", body: {}, actor: { person_id: person.id, name: person.name } } as unknown as ConnectorRecord, person, known, plan.own);
      if (why) throw new ToolRefusal("account_not_permitted", `${why}${openAccounts(known)} Nothing was recorded.`, { accounts: choicesOut(known) });
    }
    const fallback = defaultAccountOf(known, plan.setting);
    const account = named ?? fallback ?? plan.own;
    return {
      fields: { ...(named ? { account: named } : {}), ...(fallback ? { default_account: fallback } : {}) },
      runs_in: {
        account,
        label: accountLabel(account, known, plan.own),
        chosen_by: named ? "request" : fallback ? "your_default" : "factory_default",
        ...(session ? { session: `${session} is reached where it runs; a new one opens in ${account} only when it does not run.` } : {}),
        may_choose: choicesOut(known),
        ...(known.state === "known" ? {} : { note: known.why }),
      },
    };
  };
  const runProvider = (r: ConnectorRecord): string | undefined => {
    const b = r.body as Record<string, unknown>;
    return r.kind === "run_request" && typeof (b.resolved_provider ?? b.provider) === "string" ? String(b.resolved_provider ?? b.provider) : undefined;
  };
  const github = githubGetter(ctx.approval?.fetchImpl ?? fetch);

  // ── reads ──────────────────────────────────────────────────────────────

  server.registerTool(
    "get_capabilities",
    {
      title: "What this connector can do for you",
      description:
        "Start here with the Miadi connector. The capability handshake: who you are signed in as (who am I), your Miadi tier and scopes, the full list of Miadi tools with each one's status (live, needs_approval, write_tier), the services reached and the five circles. When the tool list your client holds is older than this server, client_tools says so: the version of that list, the tools it lacks, and how a person makes the client fetch it again. Call this first.",
      inputSchema: {},
      annotations: READ,
    },
    wrap(async (_args: Record<string, never>, extra) => {
      const { person, auth } = who(extra, "none");
      let fresh: string[] | undefined;
      let kind: unknown;
      const startable = startsOf(person);
      const miadiUp = await miadi.get<{ permissions?: unknown; kind?: unknown }>(person.token, "/api/identity/me").then(
        (me) => {
          if (Array.isArray(me?.permissions)) fresh = me.permissions.map(String);
          kind = me?.kind;
          return "reachable";
        },
        (e: unknown) => (e instanceof MiadiError && e.status === 0 ? "unavailable" : "reachable"),
      );
      // Miadi's answer now, not the sign-in's last one (cached up to five minutes).
      const foundations = holdsFoundationRead(fresh ?? person.permissions);
      // The tool list this client last fetched, against the one this version offers (jgwill/Miadi#1180).
      const oauthClient = ctx.oauthState.read().clients[auth.clientId];
      const clientTools = ctx.clientTools
        ? clientToolsBlock({ key: ctx.clientTools.key, entry: ctx.clientTools.lists.read(ctx.clientTools.key), version: VERSION, offered, client: { name: oauthClient?.client_name, redirect_uris: oauthClient?.redirect_uris } })
        : null;
      const starts = await startable;
      const startPlan = planOf(person.id);
      return {
        service: "@miadi/connector",
        version: VERSION,
        // Said first when it applies: what follows names what the server offers, and this client's list is older.
        ...(clientTools ? { client_tools: clientTools } : {}),
        contract: "jgwill/Miadi#815 Connector v2, jgwill/Miadi#816 Review Bridge",
        reading_workflow: {
          contract: "transcript-first-v1",
          // Found by loading the module the host names, not by whether a path is set (jgwill/Miadi#995).
          ...(await readingRuntimeReport()),
          transcript_store: "private connector ledger source-part receipts before generation",
          import: "blocked_until_authenticated_sha256_cas_v1_handshake",
          publication: "separate_exact_candidate_approval",
        },
        // How a review gets its transcript: no card and no decision needed (jgwill/Miadi#995).
        transcript_acquisition: {
          start: "ensure_review_transcript",
          follow: "review_transcript_status",
          status_page: `${config.publicUrl}/transcripts/<review id>`,
          captions: ctx.approval?.captions ? "on (the video's spoken-language track)" : "off",
          local_transcription: ctx.approval?.localTranscription ? "on (a video with no captions is transcribed from its audio on this host, never a withheld source)" : "off (the operator enables it with MIADI_TRANSCRIPT_LOCAL=faster-whisper)",
          review_service_token: reviews.canSearch ? "present" : "absent",
          decision_required: false,
          independent_of_public_import: true,
        },
        signed_in_as: { person_id: person.id, name: person.name, role: person.role ?? null, miadi_api_tier: person.api_tier, via: auth.clientId, ...(kind != null ? { kind } : {}) },
        scopes: auth.scopes,
        can_contribute: auth.scopes.includes(SCOPE_CONTRIBUTE),
        services: {
          miadi: { url: config.miadiPublicUrl, state: miadiUp },
          review_service: { url: config.reviewUrl, search: reviews.canSearch ? "enabled" : "disabled: no token on the connector host" },
          ledger: "connector ledger (append-only, /srv/miadi/connector)",
        },
        tools: annotateTools(TOOL_STATUS, clientTools),
        mission_standard: ctx.draftReview ? await standardStatus(ctx.draftReview) : { state: "unavailable" },
        // Registered is not operational: whether a steer can reach a pane on this host now (jgwill/Miadi#909).
        steering: {
          ...steeringTransport(ctx.tmux),
          runtime_route: ctx.steeringRuntime ? "configured" : "not_configured",
          standing_permission: standingOut(person),
          contract: STEERING_CONTRACT,
          // Host truth, as provider_capabilities is: what this host would load into a new session.
          ...(person.api_tier !== "write" ? {} : { on_this_host: Object.fromEntries(Object.values(ADAPTERS).map((a) => { const s = steeringOf(a.provider); return [a.provider, { steerable: s.steerable, adapter: s.adapter?.version ?? null, ...(s.reason ? { reason: s.reason } : {}) }]; })) }),
        },
        // Where a mission this person asks for opens, and the other accounts they may name (jgwill/Miadi#1301).
        mission_accounts: {
          default: defaultAccountOf(starts, startPlan.setting) ?? startPlan.own,
          may_choose: choicesOut(starts),
          choose_with: "account, on request_authorized_run, propose_work and revise_pending_request; the approver may choose another on the approval page or the card",
          ...(starts.state === "known" ? {} : { note: starts.why }),
        },
        // The Screenwalk Registry, read as the person through Miadi's registry door (jgwill/Miadi#1180).
        screenwalk_registry: {
          read: "get_screenwalk",
          list: "list_screenwalks",
          review_step: "request_screenwalk_review",
          registry: `${config.miadiPublicUrl}/screenwalks`,
          accepts: ["<registry id>", "miadi-screenwalk:<id>", `${config.miadiPublicUrl}/screenwalks/<id>`],
          authority: "your own Miadi sign-in: the registry's rights decide what you read (review or steward screenwalk registrations, or a facilitator's seat), and stewarding decides whether a relation is written on a registration",
          review_match: "the registration's YouTube video id, searched in the Miadi Review Service",
          review_search: reviews.canSearch ? "enabled" : "disabled: no review service token on the connector host",
          relation: `a link (${REVIEW_SOURCE_RELATION}) in the connector's records from the registration to the review, and a ${REGISTRY_REVIEW_KIND} relation on the registration to the review`,
          not_done_here: "No review is created without a person's approval. No inventory is copied into a review. A registration is not a transcript.",
        },
        foundation_read: {
          permission: FOUNDATIONS_PERMISSION,
          held: foundations,
          reads: foundations
            ? "read_episode_file reads foundations/<topic>/*.md in episodes you can see; Miadi checks the permission on every read."
            : person.api_tier
              ? "Not held. read_episode_file reads an episode's text files through your Miadi read tier."
              : "Not held: nothing to read. An admin gives it under /admin → People → Additional permissions.",
        },
        domains: DOMAINS,
        circles: CIRCLES.map((c) => ({ id: c.id, glyph: c.glyph, name: c.name })),
        not_built: [
          "Calendar events are drafts with an .ics text; nothing is put on a calendar.",
          "A decided session ending is recorded, never executed: no pane is closed through the connector.",
          "Narrative clustering (#314) has no code; beats come from NCP projects and candidate beats recorded here.",
          "Langfuse scores are not read; evaluations are the tracing records of an episode and the assessments recorded here.",
        ],
      };
    }),
  );

  server.registerTool(
    "get_context",
    {
      title: "Resolve a reference",
      description:
        "Resolve one reference to what it points at: miadi-review:<uuid> (with the episodes that hold it), miadi-screenwalk:<id> or a screenwalk's page URL (its registration's identity, video and standing), miadi-chronicle://<n> or chronicle:<folder>, miadi-ceremony:, miadi-circle:, miadi-foundation:, miadi-tracing:, session:<uuid>, owner/repo#n (GitHub issue), a YouTube URL or video id, or a connector record id. Also lists connector records that cite it.",
      inputSchema: { ref: z.string().min(1) },
      annotations: READ,
    },
    wrap(async ({ ref }: { ref: string }, extra) => {
      const { person } = who(extra);
      const r = ref.trim();
      const cited = touching(r);
      if (/^session:/.test(r)) {
        requireTier(person, "write");
        const id = r.replace(/^session:/, "");
        return { ref: r, kind: "session", session: await miadi.get(person.token, `/api/session/${encodeURIComponent(id)}`), cited_by: cited };
      }
      if (/^[a-z_]+:[0-9a-f-]{36}$/.test(r) && r.split(":")[0] !== "miadi-review" && r.split(":")[0] !== "review" && r.split(":")[0] !== "session") {
        const rec = records().find((x) => x.id === r);
        if (rec) return { ref: r, kind: "connector_record", record: rec, cited_by: cited.filter((x) => x.id !== r) };
      }
      const issue = r.match(/^([\w.-]+)\/([\w.-]+)#(\d+)$/);
      if (issue) {
        const res = await fetch(`https://api.github.com/repos/${issue[1]}/${issue[2]}/issues/${issue[3]}`, {
          headers: { accept: "application/vnd.github+json", ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) },
          signal: AbortSignal.timeout(15_000),
        });
        if (!res.ok) return { ref: r, kind: "github_issue", state: "unverified", access: githubAccess(res.status, Boolean(process.env.GITHUB_TOKEN)), cited_by: cited };
        const i: any = await res.json();
        return {
          ref: r,
          kind: i.pull_request ? "github_pull_request" : "github_issue",
          title: i.title,
          state: i.state,
          url: i.html_url,
          labels: (i.labels ?? []).map((l: any) => l.name),
          updated_at: i.updated_at,
          body: String(i.body ?? "").slice(0, 6000),
          cited_by: cited,
        };
      }
      if (looksLikeScreenwalk(r, walkOrigins)) {
        const w = await walkRead(person, r);
        return { ref: r, kind: "screenwalk", ...walkHead(person, w), cited_by: records().filter((x) => namesScreenwalk(x, w.named.id)), next: "get_screenwalk reads the whole registration, its brief or its moments." };
      }
      const video = videoIdOf(r);
      if (video && !reviewIdOf(r)) {
        return { ref: r, kind: "video", video_id: video, reviews: await lookupByVideo(video), cited_by: cited };
      }
      const reviewId = reviewIdOf(r);
      const uri = reviewId ? `miadi-review:${reviewId}` : r.replace(/^chronicle:/, "miadi-chronicle:");
      const resolved = await miadi.get(person.token, `/api/chronicle/resolve?uri=${encodeURIComponent(uri)}`);
      return { ref: r, kind: "miadi_reference", resolved, cited_by: cited };
    }),
  );

  /** Where a review's transcript job and result can be followed without a card: plain links that outlast the conversation (jgwill/Miadi#995). */
  const transcriptLinks = (reviewId: string, jobId?: string): TranscriptLinks => ({
    status: `${config.publicUrl}/transcripts/${reviewId}`,
    review: `${config.reviewUrl}/review/${reviewId}`,
    transcript_api: `${config.reviewUrl}/api/reviews/${reviewId}/transcript`,
    ...(jobId ? { job: `${config.publicUrl}/records/${encodeURIComponent(jobId)}` } : {}),
    decision: null,
  });

  /** A review's transcript state for lookups: read-only, and never a reason for the lookup to fail. */
  async function transcriptBrief(reviewId: string, videoId: string | null | undefined): Promise<Pick<TranscriptStatus, "state" | "summary" | "links"> & { job?: string }> {
    const links = transcriptLinks(reviewId);
    if (!ctx.approval || !reviews.canSearch) return { state: "unknown", summary: "The connector host has no review service token, so the transcript's state cannot be read.", links };
    try {
      const st = await transcriptStatus(transcriptJobIo(ctx.approval), { review_id: reviewId, video_id: videoId ?? null }, (job) => transcriptLinks(reviewId, job));
      return { state: st.state, summary: st.summary, links: st.links, ...(st.job ? { job: st.job.id } : {}) };
    } catch (error) {
      return { state: "unknown", summary: `The transcript's state could not be read: ${error instanceof Error ? error.message : String(error)}.`, links };
    }
  }

  /** A review named by id, URL or video, with the video it reviews. Never creates anything. */
  async function reviewNamed(input: string): Promise<{ review_id: string; video_id: string }> {
    const id = reviewIdOf(input);
    if (id) {
      const r = await reviews.get(id);
      if (!r) throw new ToolRefusal("not_found", "No review with this id.");
      const video = typeof r.video_id === "string" && r.video_id ? r.video_id : typeof r.video_url === "string" ? videoIdOf(r.video_url) : null;
      if (!video) throw new ToolRefusal("invalid_ref", "This review names no YouTube video, so it has no transcript to acquire.");
      return { review_id: id, video_id: video };
    }
    const video = videoIdOf(input);
    if (!video) throw new ToolRefusal("invalid_ref", "Give a review UUID, miadi-review:<uuid>, the review's URL, or its video's YouTube URL or id.");
    const found = await lookupByVideo(video);
    if (!Array.isArray(found)) throw new ToolRefusal("unavailable", found.message);
    if (!found.length) throw new ToolRefusal("no_review", "No review of this video exists, so there is nothing to attach a transcript to. request_review_operation create makes one and stores the captions once it is approved.");
    if (found.length > 1) throw new ToolRefusal("ambiguous", "Several reviews exist for this video; pass the review id.", { reviews: found });
    return { review_id: (found[0] as { review_id: string }).review_id, video_id: video };
  }

  async function lookupByVideo(videoId: string) {
    if (!reviews.canSearch) return { state: "search_unavailable", message: "The connector host has no review service token; give the review id instead." };
    const found = (await reviews.search(videoId, 10)).filter((x: any) => x.video_id === videoId);
    return found.map((x: any) => reviews.summary(x));
  }

  // ── the screenwalk registry, read as the person (jgwill/Miadi#1180) ─────

  const walkOrigins = registryOrigins(config);
  /** Where a registration is read by a person, on this factory's public address. */
  const walkLinks = (id: string) => {
    const record = `${config.miadiPublicUrl}/api/screenwalks/registrations/${encodeURIComponent(id)}`;
    return { page_url: `${config.miadiPublicUrl}/screenwalks/${encodeURIComponent(id)}`, record_url: record, brief_url: `${record}?format=brief`, moments_url: `${record}?format=moments` };
  };

  interface WalkRead {
    named: ScreenwalkRef;
    registration: Record<string, any>;
    summary: Record<string, any> | null;
    read_at: string;
  }

  /** A registration read as the person. The registry's refusal becomes this tool's, in the registry's terms. */
  async function walkRead(person: MiadiPerson, input: string): Promise<WalkRead> {
    const named = screenwalkRefOf(input, walkOrigins);
    const read = await readRegistration(miadi, person.token, named.id);
    if (read.state !== "found") throw new ToolRefusal(read.state, read.message, { screenwalk: named.reference });
    return { named, registration: read.registration, summary: read.summary, read_at: new Date().toISOString() };
  }

  /** What every answer about one registration carries: its identity, its video, where it stands, and where and as whom it was read. */
  const walkHead = (person: MiadiPerson, w: WalkRead) => ({
    state: "found" as const,
    screenwalk: { id: w.named.id, reference: w.named.reference, ...walkLinks(w.named.id) },
    resolved_from: w.named.form,
    schema: w.registration.schema ?? null,
    revision: w.registration.revision as number,
    registered: w.registration.registered ?? null,
    ...(w.registration.test === true ? { test: true } : {}),
    video: videoOf(w.registration),
    names: namesOf(w.registration, w.summary),
    readiness: readinessOf(w.registration, w.summary),
    inventory: inventoryOf(w.registration),
    source: {
      registry: `${config.miadiPublicUrl}/screenwalks`,
      door: `GET /api/screenwalks/registrations/${w.named.id}`,
      read_as: { person_id: person.id, name: person.name },
      read_at: w.read_at,
      revision: w.registration.revision as number,
    },
  });

  type VideoReviews = { state: "found" | "no_review" | "ambiguous" | "lookup_unavailable"; reviews: ReviewSummary[]; message?: string };

  /**
   * The reviews the Miadi Review Service holds of one video, matched by its YouTube video id: the key the registry and
   * the Review Service share. A search that cannot run is an answer of its own, never read as "no review".
   */
  async function reviewsOfVideo(videoId: string): Promise<VideoReviews> {
    if (!reviews.canSearch) return { state: "lookup_unavailable", reviews: [], message: "The connector host has no review service token, so the Miadi Review Service cannot be searched by video." };
    try {
      const found = (await reviews.search(videoId, 10)).filter((x: any) => x.video_id === videoId).map((x: any) => reviews.summary(x));
      return { state: found.length === 0 ? "no_review" : found.length === 1 ? "found" : "ambiguous", reviews: found };
    } catch (error) {
      return { state: "lookup_unavailable", reviews: [], message: `The Miadi Review Service could not be searched: ${error instanceof Error ? error.message : String(error)}.` };
    }
  }

  const WALK_REVIEW_NEXT: Record<VideoReviews["state"] | "related", string> = {
    related: "The registration and the review of its video are related in both directions. review_lookup reads the review.",
    found: "A review of this video exists. request_screenwalk_review records the relation between the two and creates nothing.",
    no_review: "No review of this video exists. request_screenwalk_review prepares one create request with this registration as its source, for a person to approve.",
    ambiguous: "Several reviews of this video exist. Nothing is related or created until a person names the one.",
    lookup_unavailable: "Whether a review exists is unknown. Ask for no new review until the lookup works.",
  };

  /** Read-only: whether a review of the registration's video exists, and what relates the two on each side. */
  async function walkReview(w: WalkRead) {
    const video = videoOf(w.registration);
    const onRegistration = reviewRelationsOf(w.registration);
    const inRecords = reviewRecordsOf(records(), w.named.id);
    const base = { matched_by: "youtube_video_id" as const, video_id: video.video_id, service: config.reviewUrl };
    if (!video.video_id) {
      return { ...base, state: "no_video_id" as const, message: "The registration's video URL names no YouTube video id, so no review can be matched to it.", reviews: [], relation: { on_registration: onRegistration, in_connector_records: inRecords } };
    }
    const found = await reviewsOfVideo(video.video_id);
    const one = found.state === "found" ? found.reviews[0]! : null;
    const recorded = one ? { from_registration: onRegistration.some((x) => x.review_id === one.review_id), from_review: inRecords.some((x) => x.review_id === one.review_id) } : null;
    return {
      ...base,
      state: found.state,
      ...(found.message ? { message: found.message } : {}),
      reviews: found.reviews,
      relation: { on_registration: onRegistration, in_connector_records: inRecords, ...(recorded ? { recorded } : {}) },
      next: WALK_REVIEW_NEXT[recorded?.from_registration && recorded.from_review ? "related" : found.state],
    };
  }

  /**
   * Record that a review is the review of a registered screenwalk's video, on both sides, once: a link in the
   * connector's records (the name those records already give a source and its review), which a review's page and
   * review_lookup read, and a relation on the registration itself, which its page and its brief read. The second is
   * written as the person and needs the right to steward registrations; without it the first still stands.
   */
  async function relateWalkReview(person: MiadiPerson, auth: AuthInfo, w: WalkRead, review: ReviewSummary, source: Record<string, unknown>, a: { intention?: string; role?: string }) {
    const to = `miadi-review:${review.review_id}`;
    const prior = all().find((r) => r.kind === "link" && r.body.relation === REVIEW_SOURCE_RELATION && namesScreenwalk(r, w.named.id) && reviewIdOf(String(r.body.to ?? "")) === review.review_id);
    const link =
      prior ??
      append("link", person, auth, {
        circle: "continuity",
        refs: [w.named.reference, to],
        intention: a.intention ?? "Relate a registered screenwalk to the Miadi Review of its video.",
        ...(a.role ? { role: a.role } : {}),
        idempotency_key: `screenwalk-review:${w.named.id}:${review.review_id}`,
        body: {
          from: w.named.reference,
          to,
          relation: REVIEW_SOURCE_RELATION,
          note: `The Miadi Review Service holds this one review of the video the screenwalk registers (YouTube video id ${String(source.video_id)}). The registration was read at revision ${String(source.revision)}.`,
          source,
        },
      });
    const held = reviewRelationsOf(w.registration).find((x) => x.review_id === review.review_id);
    // The registry writes its addresses with "//" (miadi-chronicle://257); the review's address follows it there.
    const relation = { id: `review-${review.review_id}`, kind: REGISTRY_REVIEW_KIND, target: `miadi-review://${review.review_id}` };
    const words = {
      ...relation,
      label: "Miadi Review of this walk's video",
      note: `${review.url}. Matched by the YouTube video id ${String(source.video_id)}. Recorded through the Miadi connector; the connector's record is ${link.id}.`,
    };
    let written: Awaited<ReturnType<typeof relateRegistration>> = held ? { state: "held" } : await relateRegistration(miadi, person.token, w.named.id, w.registration.revision, words);
    if (written.state === "not_recorded" && written.reason === "conflict") {
      // The registration moved between the read and the write: read it once more and write against what it is now.
      const again = await readRegistration(miadi, person.token, w.named.id);
      if (again.state === "found") {
        written = reviewRelationsOf(again.registration).some((x) => x.review_id === review.review_id)
          ? { state: "held" }
          : await relateRegistration(miadi, person.token, w.named.id, again.registration.revision, words);
      }
    }
    return {
      from_review: { state: prior ? "held" : "recorded", where: "the connector's records", record: link.id, from: w.named.reference, to, relation: REVIEW_SOURCE_RELATION, read_by: ["review_lookup", "get_screenwalk", `${config.miadiPublicUrl}/reviews/${review.review_id}`] },
      from_registration: {
        where: "the registration",
        ...(held ? { relation: held.id, kind: held.kind, target: held.target } : relation),
        ...written,
        read_by: ["get_screenwalk", walkLinks(w.named.id).page_url],
      },
    };
  }

  server.registerTool(
    "list_circles",
    {
      title: "The five circles, and the talking circles you belong to",
      description:
        "The five accountable circles (Story, Stewardship, Engineering, Evaluation, Continuity) with what each is accountable for and how many handoffs each holds open, and the Miadi talking circles your person token reaches.",
      inputSchema: {},
      annotations: READ,
    },
    wrap(async (_args: Record<string, never>, extra) => {
      const { person } = who(extra);
      const open = records().filter((r) => r.kind === "handoff" && r.state !== "completed" && r.state !== "withdrawn");
      const talking = await miadi.get(person.token, "/api/circles").then(
        (b: any) => (b.circles ?? []).map((c: any) => ({ id: c.id, name: c.name, intention: c.intention, member: c.member ?? undefined })),
        (e: unknown) => ({ state: e instanceof MiadiError ? `miadi_${e.status}` : "unavailable" }),
      );
      return {
        accountability_circles: CIRCLES.map((c) => ({ ...c, open_handoffs: open.filter((r) => r.to_circle === c.id || r.circle === c.id).length })),
        note: "The legacy teams T1–T7 (miadi-orchestration-kit teams/teams.json) are migration evidence; no team is mapped to a circle until that mapping is decided.",
        talking_circles: talking,
      };
    }),
  );

  server.registerTool(
    "get_circle",
    {
      title: "One circle",
      description:
        "One of the five circles by id (story, stewardship, engineering, evaluation, continuity) with its open handoffs, proposals and requests, or a Miadi talking circle by its id with its members and ceremonies.",
      inputSchema: { circle_id: z.string().min(1) },
      annotations: READ,
    },
    wrap(async ({ circle_id }: { circle_id: string }, extra) => {
      const { person } = who(extra);
      const five = CIRCLES.find((c) => c.id === circle_id.toLowerCase());
      if (five) {
        const mine = records().filter((r) => r.circle === five.id || r.to_circle === five.id || r.from_circle === five.id);
        return {
          circle: five,
          handoffs: mine.filter((r) => r.kind === "handoff"),
          proposals: mine.filter((r) => r.kind === "work_proposal" || r.kind === "run_request"),
          observations: mine.filter((r) => r.kind === "observation" || r.kind === "inquiry").slice(-25),
        };
      }
      return { talking_circle: await miadi.get(person.token, `/api/circles/${encodeURIComponent(circle_id.replace(/^miadi-circle:/, ""))}`) };
    }),
  );

  server.registerTool(
    "list_sessions",
    {
      title: "Agent sessions",
      description:
        "Agent sessions as Miadi joins them (binding line, live registry, witness inventory): intention, team, accountable circle, episode, review refs, and work_status, runtime_status and closure_status kept apart. Newest first. Needs Miadi's write tier: session names and panes are operator data.",
      inputSchema: {
        episode: z.string().optional().describe("An episode folder, to list the sessions that worked in it."),
        live_only: z.boolean().optional(),
        team: z.string().optional().describe("Legacy team id, e.g. T3."),
        status: z.string().optional().describe("A work_status (complete, in_progress, held…) or a runtime_status (running, ended, not_running)."),
        q: z.string().optional().describe("Text in the name, intention, repo or review refs."),
        limit: z.number().int().min(1).max(200).optional(),
      },
      annotations: READ,
    },
    wrap(async (args: { episode?: string; live_only?: boolean; team?: string; status?: string; q?: string; limit?: number }, extra) => {
      const { person } = who(extra);
      requireTier(person, "write");
      const qs = new URLSearchParams();
      if (args.episode) qs.set("episode", args.episode);
      if (args.live_only) qs.set("live", "1");
      if (args.team) qs.set("team", args.team);
      if (args.status) qs.set("status", args.status);
      if (args.q) qs.set("q", args.q);
      qs.set("limit", String(args.limit ?? 30));
      return miadi.get(person.token, `/api/session?${qs}`);
    }),
  );

  server.registerTool(
    "search_sessions",
    {
      title: "Search inside agent sessions",
      description:
        "Which agent sessions said, wrote, ran or committed something: words in a person's prompts and the agent's replies, a command, a file written, a commit, a push, an issue (owner/repo#n) or a repository. Each session comes with its matching moments (kind, time, an excerpt), newest first, and bounds that name how many sessions the read left. Miadi searches the capture on its host (miadi-hooks-interpret search), so a seat with no file access gets the same answer. Needs Miadi's write tier: sessions are operator data.",
      inputSchema: {
        q: z.string().min(1).describe('Words a moment holds, all of them, any case. "a phrase" is one word; owner/repo#n also matches the issue\'s URL and #n in a commit of that repository.'),
        since: z.string().optional().describe("A duration back from now (45m, 2h, 3d), a date or an ISO time."),
        until: z.string().optional().describe("A duration back from now, a date or an ISO time."),
        team: z.string().optional().describe("The binding line's team id, e.g. T8."),
        session_ids: z.array(z.string()).max(50).optional().describe("Only these sessions: ids, session:<id>, or id prefixes of 8 characters or more."),
        kinds: z
          .array(z.enum(["prompt", "message", "reply", "command", "file", "commit", "push", "publication"]))
          .optional()
          .describe("Only these kinds of moment."),
        limit: z.number().int().min(1).max(100).optional().describe("Sessions to return (default 10)."),
        moments: z.number().int().min(1).max(50).optional().describe("Moments per session (default 5)."),
      },
      annotations: READ,
    },
    wrap(
      async (
        args: { q: string; since?: string; until?: string; team?: string; session_ids?: string[]; kinds?: string[]; limit?: number; moments?: number },
        extra,
      ) => {
        const { person } = who(extra);
        requireTier(person, "write");
        const qs = new URLSearchParams({ q: args.q });
        if (args.since) qs.set("since", args.since);
        if (args.until) qs.set("until", args.until);
        if (args.team) qs.set("team", args.team);
        if (args.session_ids?.length) qs.set("session", args.session_ids.map((s) => s.replace(/^session:/, "")).join(","));
        if (args.kinds?.length) qs.set("kind", args.kinds.join(","));
        if (args.limit) qs.set("limit", String(args.limit));
        if (args.moments) qs.set("moments", String(args.moments));
        return miadi.get(person.token, `/api/session/search?${qs}`);
      },
    ),
  );

  server.registerTool(
    "get_session",
    {
      title: "One agent session",
      description:
        "One session by id: what it was asked to do, what its record says it completed, what it holds, its ending (proposed or decided), the live pane state, its commits and related episodes, its missions (each labelled by binding: factory_receipt for a brief the factory runner delivered, miadi_run for a miadi-run mission given to it or signed by it), and the connector records that cite it (handoffs, completion proposals).",
      inputSchema: { session_id: z.string().min(8) },
      annotations: READ,
    },
    wrap(async ({ session_id }: { session_id: string }, extra) => {
      const { person } = who(extra);
      requireTier(person, "write");
      const id = session_id.replace(/^session:/, "");
      const session = await miadi.get(person.token, `/api/session/${encodeURIComponent(id)}`);
      // The missions the factory delivered to this session, by the runner's receipt (jgwill/Miadi#909).
      const all = receipts();
      const delivered = recordsForSession(all, id).map((record) => {
        const rc = all.filter((x) => x.record === record && x.session_id === id).sort((a, b) => b.at.localeCompare(a.at))[0];
        return { record, binding: "factory_receipt", delivered_at: rc?.at, tmux_session: rc?.tmux_session, pane_id: rc?.pane_id, read: `mission_status with ${record}` };
      });
      // Beside them, the miadi-run missions Miadi links to the session from their records and its inventory record (jgwill/Miadi#993).
      const view = (session as { session?: { missions?: unknown } } | null)?.session;
      const runs = (Array.isArray(view?.missions) ? view.missions : [])
        .filter((m): m is Record<string, unknown> & { id: string } => typeof (m as { id?: unknown })?.id === "string")
        .map((m) => ({ ...m, binding: "miadi_run" }));
      return { ...session, missions: [...delivered, ...runs], connector_records: touching(`session:${id}`) };
    }),
  );

  /**
   * The five stages as Miadi's episode door proves them (GET /api/chronicle/episodes/<ref>), without the
   * host's paths, commands and private network addresses, which a client agent cannot use (jgwill/Miadi#1267). The cleaning is the
   * one Miadi's own door uses for a visitor (jgwill/Miadi#1361). Miadi's refusal is kept as it answers.
   */
  const episodeStages = (status: any) => {
    if (!Array.isArray(status?.closing)) return status;
    return { all_proven: status.ok === true, proofs: proofWithoutHost(status.closing) };
  };

  server.registerTool(
    "get_evidence",
    {
      title: "What an episode holds as evidence",
      description:
        "For one Chronicle episode: its five stages (created, committed, pushed, registered, receipt verified), each proven or not with what was observed, its files by name, its screenwalks, the reviews it holds with their versions, and the connector records that cite it. Captures other than screenwalks are not listed by Miadi yet.",
      inputSchema: { episode: z.string().min(1).describe("miadi-chronicle://<n>, an episode number or its folder.") },
      annotations: READ,
    },
    wrap(async ({ episode }: { episode: string }, extra) => {
      const { person } = who(extra);
      const ref = episodeRef(episode);
      const [status, files, screenwalks, epReviews] = await Promise.all([
        miadi.get(person.token, `/api/chronicle/episodes/${ref}`).catch(asState),
        miadi.get(person.token, `/api/chronicle/episodes/${ref}/files`).catch(asState),
        miadi.get(person.token, `/api/chronicle/episodes/${ref}/screenwalks`).catch(asState),
        miadi.get(person.token, `/api/chronicle/episodes/${ref}/reviews`).catch(asState),
      ]);
      return {
        episode: decodeURIComponent(ref),
        stages: episodeStages(status),
        files: withReadRefs(files),
        screenwalks,
        reviews: epReviews,
        connector_records: touching(`miadi-chronicle://${decodeURIComponent(ref)}`),
      };
    }),
  );

  /**
   * One text file of one episode, read as the person through Miadi's file
   * door; Miadi applies their audience, the room rule and the vessel's path
   * guard, and the path is checked here before a URL is built (jgwill/Miadi#815).
   */
  /** A number, epNNN or a folder name; `..` would be folded by the URL parser into another route. */
  const checkedEpisodeRef = (episode: string) => {
    const ref = episodeRef(episode);
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(decodeURIComponent(ref))) {
      throw new FileRefusal("invalid_path", "Name the episode as miadi-chronicle://<n>, its number or its folder.");
    }
    return ref;
  };

  /** An episode's foundation documents, by path and size: what read_episode_file reads with the permission alone. */
  const foundationListing = async (person: MiadiPerson, episode: string) => {
    const listing: any = await miadi.get(person.token, `/api/chronicle/episodes/${checkedEpisodeRef(episode)}/files`);
    const folder = listing?.episode?.path;
    const number = listing?.episode?.number ?? (folder ? episodeNumberOf(folder) : null);
    const docs = (Array.isArray(listing?.files) ? listing.files : []).filter(
      (f: any) => f?.previewable && isFoundationDoc(String(f.relativePath).split("/")),
    );
    return {
      episode: { ref: number === null ? `chronicle:${folder}` : `miadi-chronicle://${number}`, number, folder },
      foundations: docs.map((f: any) => ({ path: f.relativePath, bytes: f.size, modified_at: f.modifiedAt, read_ref: fileRef(number ?? folder, f.relativePath) })),
      count: docs.length,
    };
  };

  // ── the comments of an episode (jgwill/Miadi#1093, rispecs/episode-participants) ──

  /** Who reads a published comment, in words (D2's recommendation: what the ledger gives today). */
  const COMMENT_READERS = "Every person signed in to Miadi who may open this episode reads it, on the episode's page and through this connector. A visitor does not.";

  /**
   * One episode as Miadi resolves it for this person: its folder (the key), its number, the address
   * this connector emits for it, its page and its media files. Any written form names the same
   * episode, and Miadi answers its own 404 for an episode the person may not open.
   */
  const episodeFor = async (person: MiadiPerson, episode: string) => {
    const listing: any = await miadi.get(person.token, `/api/chronicle/episodes/${checkedEpisodeRef(episode)}/files`);
    const folder: string | null = typeof listing?.episode?.path === "string" ? listing.episode.path : null;
    if (!folder) throw new ToolRefusal("not_found", `No episode answers to ${episode}.`);
    const number: number | null = typeof listing.episode.number === "number" ? listing.episode.number : episodeNumberOf(folder);
    return {
      folder,
      number,
      title: typeof listing.episode.title === "string" ? (listing.episode.title as string) : null,
      route: encodeURIComponent(folder),
      ref: number === null ? `chronicle:${folder}` : `miadi-chronicle://${number}`,
      label: number === null ? folder : `Episode ${number}`,
      page: `${config.miadiPublicUrl}/chronicle/${encodeURIComponent(folder)}#comments`,
      media: (Array.isArray(listing.files) ? listing.files : []).filter((f: any) => f?.kind === "media").map((f: any) => String(f.relativePath)) as string[],
    };
  };

  /**
   * A comment by a person seated in the episode's Root Circle is also a turn in its main ceremony
   * (D12; Guillaume, 2026-11-23: "When a user comments, does that go on a talking circle for the
   * episode? That could make sense."). It is said with the commenter's own token at the door a seated
   * person speaks at, so Miadi applies its own seat rule, and the arrival wall shows it to the members.
   * The comment stays the record and keeps the turn's id, so a repeated key never speaks twice.
   * Nobody is seated and no circle is opened here. Whatever cannot happen is answered with its
   * reason, and the comment stands.
   */
  const sayInRootCircle = async (
    person: MiadiPerson,
    auth: AuthInfo,
    record: ConnectorRecord,
    episode: { route: string; ref: string; label: string },
  ): Promise<({ said: true } & CircleTurn) | { said: false; reason: string }> => {
    try {
      const comment = commentOf(record);
      if (comment.circle_turn) return { said: true, ...comment.circle_turn };
      const circle: any = await miadi.request(person.token, "GET", `/api/chronicle/episodes/${episode.route}/circle`, undefined, 15_000);
      const main = circle?.main;
      const seated = Array.isArray(main?.circle?.members) && main.circle.members.some((m: any) => m?.person_id === person.id);
      if (!main || !seated) return { said: false, reason: `You do not sit in a Root Circle of ${episode.label}, so the comment is read on the episode's page and not in a circle.` };
      const ceremonyId = typeof main.ceremony?.id === "string" ? (main.ceremony.id as string) : null;
      if (!ceremonyId) return { said: false, reason: `${main.circle.name ?? "The Root Circle"} has no open ceremony to speak in.` };
      const at = comment.anchor?.at_seconds ?? null;
      const where = [episode.ref, comment.anchor?.media ? `${comment.anchor.media}${at === null ? "" : ` at ${formatPosition(at)}`}` : null].filter(Boolean).join(" · ");
      const answer: any = await miadi.post(person.token, `/api/ceremony/${encodeURIComponent(ceremonyId)}/turns`, {
        said: [comment.text, where, record.id].join("\n\n"),
        title: `${person.name} comments on ${episode.label}`.slice(0, 120),
      });
      const beatId = typeof answer?.turn?.id === "string" ? (answer.turn.id as string) : null;
      if (!beatId) return { said: false, reason: "The circle answered without a turn." };
      const turn: CircleTurn = {
        ceremony_id: ceremonyId,
        beat_id: beatId,
        ...(typeof main.circle.id === "string" ? { circle_id: main.circle.id } : {}),
        ...(typeof main.circle.name === "string" ? { circle_name: main.circle.name } : {}),
        at: typeof answer.turn.timestamp === "string" ? answer.turn.timestamp : new Date().toISOString(),
      };
      ledger.append({
        id: newRecordId("observation"),
        kind: "observation",
        created_at: new Date().toISOString(),
        actor: actorOf(person, auth),
        refs: record.refs,
        evidence_refs: record.evidence_refs,
        supersedes: record.id,
        completion_receipt: { ...(record.completion_receipt ?? {}), circle_turn: turn },
        body: {},
      });
      return { said: true, ...turn };
    } catch (error) {
      const refused = error instanceof MiadiError && error.body && typeof error.body === "object" ? (error.body as Record<string, unknown>).error : undefined;
      return { said: false, reason: `The Root Circle did not take the turn: ${typeof refused === "string" ? refused : asState(error).state}.` };
    }
  };

  server.registerTool(
    "list_episode_comments",
    {
      title: "The comments on an episode",
      description:
        "The comments people published on one Chronicle episode: each with its author, its text, when it was published and where it points (the media file and the position in seconds, when it has them), and the turn it became in the episode's Root Circle when its author sits there. Narrow it to one media file, a span of positions or one author. Ordered by media file, then position, then time. A comment is published with comment_on_episode; the comments a Space published earlier with append_observation are read too.",
      inputSchema: {
        episode: z.string().min(1).describe("miadi-chronicle://<n>, an episode number or its folder. Every written form names the same episode."),
        media: z.string().max(500).optional().describe("One media file, by its path inside the episode as get_evidence lists it."),
        from_seconds: z.number().min(0).optional(),
        to_seconds: z.number().min(0).optional(),
        person_id: z.string().optional().describe("Only this person's comments."),
        limit: z.number().int().min(1).max(200).optional(),
      },
      annotations: READ,
    },
    wrap(async (a: { episode: string; media?: string; from_seconds?: number; to_seconds?: number; person_id?: string; limit?: number }, extra) => {
      const { person } = who(extra);
      const ep = await episodeFor(person, a.episode);
      const found = commentsOf(records(), { number: ep.number, folder: ep.folder }, { media: a.media, from_seconds: a.from_seconds, to_seconds: a.to_seconds, person_id: a.person_id });
      const comments = found.slice(0, a.limit ?? 100);
      return {
        episode: { ref: ep.ref, number: ep.number, folder: ep.folder, title: ep.title },
        comments,
        count: comments.length,
        total: found.length,
        shown_at: ep.page,
        readable_by: COMMENT_READERS,
      };
    }),
  );

  const readEpisodeFile = async (
    person: MiadiPerson,
    a: { episode: string; path: string; offset?: number; max_bytes?: number; revision?: string },
  ) => {
    const path = a.path.trim();
    const segments = checkRelativePath(path);
    const extension = extensionOf(path);
    const contentType = TEXT_TYPES[extension];
    if (!contentType) {
      throw new FileRefusal(
        "unsupported",
        `${path} is not read as text here: only ${Object.keys(TEXT_TYPES).join(", ")} files are. Miadi serves documents (html, pdf, csv, svg) as downloads and images and media by their own routes; get_evidence lists them.`,
      );
    }
    const ref = checkedEpisodeRef(a.episode);
    // Without a tier, a foundation document is all this tool reads, through
    // Miadi's foundation door, which decides on every call whether the person
    // holds the permission: a grant or a revocation counts from the next call,
    // whatever the sign-in cached. A tier holder reads the room as before.
    const foundation = person.api_tier === null && isFoundationDoc(segments);
    if (!foundation && person.api_tier === null) {
      throw new ToolRefusal("forbidden", `Without Miadi's read tier, this tool reads only foundation documents (foundations/<topic>/<file>.md), with the ${FOUNDATIONS_PERMISSION} permission.`);
    }
    const url = foundation
      ? `/api/chronicle/episodes/${ref}/foundations/${segments.slice(1).map(encodeURIComponent).join("/")}`
      : `/api/chronicle/episodes/${ref}/files/${segments.map(encodeURIComponent).join("/")}`;
    let text: MiadiText;
    try {
      text = await miadi.get<MiadiText>(person.token, url);
    } catch (error) {
      if (!(error instanceof MiadiError)) throw error;
      const body = (error.body ?? {}) as { error?: string; message?: string };
      const detail = { episode: decodeURIComponent(ref), path, miadi: { status: error.status, ...body } };
      if (error.status === 0) throw new ToolRefusal("unavailable", "Miadi could not be reached.", detail);
      if (body.error === "not_in_the_room") throw new ToolRefusal("forbidden", body.message ?? "This file is not part of the episode room.", detail);
      if (error.status === 401) throw new ToolRefusal("unauthenticated", "Miadi does not recognise this sign-in's token.", detail);
      if (error.status === 403 && foundation) {
        throw new ToolRefusal("forbidden", `Reading foundation documents needs the ${FOUNDATIONS_PERMISSION} permission; an admin gives it under /admin → People → Additional permissions.`, detail);
      }
      if (error.status === 403) throw new ToolRefusal("forbidden", body.message ?? "Miadi does not let this person read that file.", detail);
      if (error.status === 404) throw new ToolRefusal("not_found", body.message ?? `No file ${path} in ${decodeURIComponent(ref)}.`, detail);
      if (body.error === "TOO_LARGE") throw new ToolRefusal("too_large", `${path} is larger than the ${MAX_TEXT_BYTES / 1024} KiB Miadi reads as text whole; nothing of it is returned.`, detail);
      if (error.status === 415) throw new ToolRefusal("unsupported", body.message ?? `${path} is not text Miadi reads.`, detail);
      if (error.status === 400) throw new ToolRefusal("invalid_path", body.message ?? `${path} is not a readable path in the episode.`, detail);
      throw error;
    }
    if (typeof text?.content !== "string") throw new ToolRefusal("unsupported", `Miadi did not return ${path} as text.`);
    const number = episodeNumberOf(text.episode);
    const episodeAddress = number === null ? `chronicle:${text.episode}` : `miadi-chronicle://${number}`;
    return {
      ref: fileRef(number ?? text.episode, text.file ?? path),
      episode: { ref: episodeAddress, number, folder: text.episode },
      path: text.file ?? path,
      content_type: contentType,
      ...pageOf(text, { offset: a.offset, maxBytes: a.max_bytes, revision: a.revision }),
    };
  };

  /** Each text file Miadi lists as previewable carries the ref read_episode_file and fetch take. */
  const withReadRefs = (listing: any) => {
    const folder = listing?.episode?.path;
    if (!folder || !Array.isArray(listing?.files)) return listing;
    const number = listing.episode.number ?? episodeNumberOf(folder);
    return {
      ...listing,
      files: listing.files.map((f: any) =>
        f?.kind === "text" && f.previewable && TEXT_TYPES[extensionOf(String(f.relativePath))]
          ? { ...f, read_ref: fileRef(number ?? folder, f.relativePath) }
          : f,
      ),
      connector_read: "A file with read_ref is read whole, in pages if long, by read_episode_file or fetch. Files without one are listed only.",
    };
  };

  server.registerTool(
    "read_episode_file",
    {
      title: "Read one file an episode holds",
      description:
        "The full UTF-8 text of one text file (md, txt, yaml, yml, json) in a Chronicle episode, read as you through Miadi, with its content type, byte count and sha256. Name the episode and the path get_evidence lists (or pass its read_ref as episode alone); name the episode alone to list its foundation documents. With Miadi's read tier it reads the episode's text files; with the chronicle_foundations_read permission alone, foundations/<topic>/*.md only. A file longer than max_bytes comes in pages: pass page.next back to read the next one; joined, the pages hash to sha256. Read only: nothing is changed.",
      inputSchema: {
        episode: z.string().min(1).describe("miadi-chronicle://<n>, an episode number or its folder; or a read_ref (miadi-chronicle://<n>/<path>) with path left out."),
        path: z.string().optional().describe("The file's path inside the episode, as get_evidence lists it, e.g. foundations/broker-adapters/README.md."),
        offset: z.number().int().min(0).optional().describe("0, or page.next.offset from the previous page."),
        revision: z.string().regex(/^[0-9a-f]{64}$/).optional().describe("page.next.revision from the previous page: refuses with changed if the file moved since."),
        max_bytes: z.number().int().min(MIN_PAGE_BYTES).max(MAX_TEXT_BYTES).optional().describe(`Page size in bytes (default ${DEFAULT_PAGE_BYTES}).`),
      },
      annotations: READ,
    },
    wrap(async (a: { episode: string; path?: string; offset?: number; revision?: string; max_bytes?: number }, extra) => {
      // No API tier needed: the permission alone admits foundation documents (jgwill/Miadi#905).
      const { person } = who(extra, "none");
      let episode = a.episode;
      let path = a.path;
      if (!path) {
        const parsed = parseFileRef(a.episode);
        if (!parsed) {
          // Miadi's answer now: the sign-in's copy may be five minutes old, and a
          // person just given the permission would be refused the listing.
          const now = person.api_tier === null ? await miadi.get<any>(person.token, "/api/identity/me").catch(() => null) : null;
          const permissions = Array.isArray(now?.permissions) ? now.permissions.map(String) : person.permissions;
          if (person.api_tier === null && !holdsFoundationRead(permissions)) {
            throw new ToolRefusal("forbidden", `Listing an episode's foundation documents needs Miadi's read tier or the ${FOUNDATIONS_PERMISSION} permission.`);
          }
          return foundationListing(person, a.episode);
        }
        ({ episode, path } = parsed);
      }
      return readEpisodeFile(person, { ...a, episode, path });
    }),
  );

  // ── the media of an episode (jgwill/Miadi#1390) ──

  server.registerTool(
    "list_episode_media",
    {
      title: "The films and media of an episode",
      description:
        "The finished media one Chronicle episode holds, read as you through Miadi: its films with their versions, which version is in force and which are stored, and the other pieces it lists, each with the address a person opens (open). Give the person that address: it opens in their browser once they are signed in to Miadi, and it does not expire. A film's open follows the version in force; a version's own open stays on that version. A version with stored false has no address: its file is only where it was made. Recordings of people, captures and ceremony files are never listed here.",
      inputSchema: { episode: z.string().min(1).describe("miadi-chronicle://<n>, an episode number or its folder.") },
      annotations: READ,
    },
    wrap(async ({ episode }: { episode: string }, extra) => {
      const { person } = who(extra);
      const listing: any = await miadi.get(person.token, `/api/chronicle/episodes/${checkedEpisodeRef(episode)}/files`);
      const folder = typeof listing?.episode?.path === "string" ? (listing.episode.path as string) : null;
      if (!folder) throw new ToolRefusal("not_found", `No episode answers to ${episode}.`);
      const number: number | null = typeof listing.episode.number === "number" ? listing.episode.number : episodeNumberOf(folder);
      const door = config.mediaDoorUrl ?? DEFAULT_MEDIA_DOOR;
      const text = async (path: string) => (await readEpisodeFile(person, { episode: folder, path, max_bytes: MAX_TEXT_BYTES })).text;
      // What could not be read is named: an empty list must mean the episode holds none.
      const unread: { file: string; why: string }[] = [];
      const read = async <T,>(path: string, of: (content: string) => T): Promise<T | undefined> => {
        try {
          return of(await text(path));
        } catch (error) {
          unread.push({ file: path, why: error instanceof Error ? error.message : String(error) });
          return undefined;
        }
      };
      const records = (Array.isArray(listing.files) ? listing.files : []).map((f: any) => String(f?.relativePath)).filter(isFilmRecord).sort() as string[];
      const films = (await Promise.all(records.map((path) => read(path, (t) => filmOf(t, fileRef(number ?? folder, path), { door, episode: number }))))).filter((f): f is Film => f !== undefined);
      const media = (await read("episode.yaml", (t) => piecesOf(t, { door, episode: number, films }))) ?? [];
      return {
        episode: { ref: number === null ? `chronicle:${folder}` : `miadi-chronicle://${number}`, number, folder, title: typeof listing.episode.title === "string" ? listing.episode.title : null },
        films,
        media,
        ...(unread.length ? { unread } : {}),
        opens_for: "A person signed in to Miadi. The media door asks a browser that is not signed in to sign in first.",
      };
    }),
  );

  server.registerTool(
    "get_evaluations",
    {
      title: "Evaluations: provider traces and recorded assessments",
      description:
        "The tracing records (LLMOps provider traces and prompts) an episode holds, and the assessments people recorded with record_evaluation, operational and creator-experience kept apart.",
      inputSchema: { episode: z.string().optional(), subject_ref: z.string().optional() },
      annotations: READ,
    },
    wrap(async ({ episode, subject_ref }: { episode?: string; subject_ref?: string }, extra) => {
      const { person } = who(extra);
      const evals = records().filter((r) => r.kind === "observation" && typeof r.body?.assessment === "string");
      const scoped = subject_ref ? evals.filter((r) => r.refs.some(refMatcher(subject_ref))) : evals;
      return {
        tracing: episode ? await miadi.get(person.token, `/api/chronicle/episodes/${episodeRef(episode)}/tracing`).catch(asState) : "give an episode to read its tracing records",
        operational: scoped.filter((r) => r.body.assessment === "operational"),
        creator_experience: scoped.filter((r) => r.body.assessment === "creator_experience"),
      };
    }),
  );

  server.registerTool(
    "get_narrative_beats",
    {
      title: "Narrative beats",
      description:
        "Story beats of an NCP story project in Miadi's studio (e.g. chimera), and the candidate narrative beats people recorded with propose_narrative_beat, each with its claim category so a witnessed moment and an imagined one stay apart.",
      inputSchema: { project: z.string().optional().describe("NCP studio project id, e.g. chimera."), episode: z.string().optional() },
      annotations: READ,
    },
    wrap(async ({ project, episode }: { project?: string; episode?: string }, extra) => {
      const { person } = who(extra);
      let ncp: unknown = "give a project id to read its story beats";
      if (project) {
        ncp = await miadi.get(person.token, `/api/ncp/projects/${encodeURIComponent(project)}`).then(
          (b: any) => ({ project: project, beats: collectBeats(b?.project), validation: b?.validation ?? null }),
          asState,
        );
      }
      const candidates = records().filter((r) => r.body?.narrative_beat === true && (!episode || r.refs.some((x) => x.includes(String(episode)))));
      return { ncp, candidate_beats: candidates };
    }),
  );

  server.registerTool(
    "review_lookup",
    {
      title: "Find a Miadi review",
      description:
        "Find the review of a video before anything is created: by review id, review URL, YouTube URL or video id, or keywords. Returns review id, latest version, video, Deep Diver readiness, the episodes that hold it and the registered screenwalks related to it. Never creates a review.",
      inputSchema: { query: z.string().min(1) },
      annotations: READ,
    },
    wrap(async ({ query }: { query: string }, extra) => {
      const { person } = who(extra);
      const id = reviewIdOf(query);
      if (id) {
        const r = await reviews.get(id);
        if (!r) return { query, state: "not_found", review_id: id };
        const holders = await miadi.get(person.token, `/api/chronicle/resolve?uri=${encodeURIComponent(`miadi-review:${id}`)}`).then((b: any) => b?.holders ?? b?.resolution?.holders ?? null, () => null);
        return { query, state: "found", review: reviews.summary(r), transcript: await transcriptBrief(id, r.video_id), holders, screenwalks: screenwalksOfReview(records(), id), cited_by: touching(`miadi-review:${id}`) };
      }
      const video = videoIdOf(query);
      if (video) {
        const found = await lookupByVideo(video);
        const intents = records().filter((r) => r.kind === "source_intent" && r.body.video_id === video);
        const withTranscript = Array.isArray(found) ? await Promise.all(found.slice(0, 5).map(async (x: any) => ({ ...x, transcript: await transcriptBrief(x.review_id, video), screenwalks: screenwalksOfReview(records(), x.review_id) }))) : found;
        return { query, video_id: video, state: Array.isArray(found) && found.length ? "found" : "no_review", reviews: withTranscript, source_intents: intents };
      }
      if (!reviews.canSearch) return { query, state: "search_unavailable" };
      return { query, state: "searched", reviews: (await reviews.search(query, 10)).map((x: any) => reviews.summary(x)) };
    }),
  );

  server.registerTool(
    "review_versions",
    {
      title: "A review's versions",
      description: "Every version of a review (immutable history: number, model, date), and the text of one version (latest by default) with its aspects and results.",
      inputSchema: { review_id: z.string().min(8), version: z.number().int().min(1).optional() },
      annotations: READ,
    },
    wrap(async ({ review_id, version }: { review_id: string; version?: number }) => {
      const id = reviewIdOf(review_id);
      if (!id) throw new ToolRefusal("invalid_ref", "Give a review UUID, miadi-review:<uuid> or the review's URL.");
      const r = await reviews.get(id, version);
      if (!r) return { state: "not_found", review_id: id };
      return {
        review: reviews.summary(r),
        transcript: await transcriptBrief(id, r.video_id),
        versions: r.versions ?? [],
        selected: r.version
          ? { version: r.version.version, model: r.version.model, created_at: r.version.created_at, markdown: r.version.markdown, data: r.version.data }
          : null,
        raw_url: `${config.reviewUrl}/review/${id}/raw${version ? `?v=${version}` : ""}`,
      };
    }),
  );

  server.registerTool(
    "review_transcript_status",
    {
      title: "Where a review's transcript stands",
      description:
        "Read-only. For a review (id, miadi-review:<uuid>, URL, or its video), says whether its transcript is unknown, absent, acquiring, stored, held (a withheld source) or failed, with the job's stages, the retry schedule, the digest and coverage of what is stored, the failure's reason and who can remedy it, and plain links that work without a card (status page, review, transcript API, job record). verify:true reads the stored transcript back from the review service and hashes it now. It changes nothing; ensure_review_transcript is what acquires it.",
      inputSchema: { review: z.string().min(1).describe("Review id, miadi-review:<uuid>, review URL, or the video's YouTube URL or id."), verify: z.boolean().optional().describe("Read the stored transcript back from the review service and hash it now (no record is written).") },
      annotations: READ,
    },
    wrap(async ({ review, verify }: { review: string; verify?: boolean }, extra) => {
      who(extra);
      if (!ctx.approval) throw new ToolRefusal("unavailable", "This connector runs no transcript jobs.");
      if (!reviews.canSearch) throw new ToolRefusal("unavailable", "The connector host has no review service token, so a transcript's state cannot be read.");
      const named = await reviewNamed(review);
      return transcriptStatus(transcriptJobIo(ctx.approval), { ...named, ...(verify ? { verify } : {}) }, (job) => transcriptLinks(named.review_id, job));
    }),
  );

  server.registerTool(
    "ensure_review_transcript",
    {
      title: "Make sure a review holds its video's transcript",
      description:
        "For an existing review made anywhere (the review service's own page, a manual edit, another client), acquire its video's transcript, store it on the review and read it back. It runs now under the authority that already covers processing a review: no transcript decision is asked, and nothing needs pasting. A transcript the review already holds is reused and kept. It takes the video's spoken-language YouTube captions and, when the video has none, transcribes its audio on the Miadi host where the operator enabled that. It calls no model service. A source registered as withheld is held until released. It never overwrites, never creates a version and never publishes. It answers within about 20 seconds with the job's progress, a plain summary and links, and the job goes on if it needs longer: follow it with review_transcript_status or the status link. Asking again is safe; it joins the running attempt. Needs a person who may contribute and who holds the write tier or registered the video's source.",
      inputSchema: { review: z.string().min(1).describe("Review id, miadi-review:<uuid>, review URL, or the video's YouTube URL or id (when exactly one review of it exists)."), intention: z.string().max(2000).optional().describe("Why the transcript is needed, recorded with the job.") },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    wrap(async (a: { review: string; intention?: string }, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      if (!ctx.approval || (!ctx.approval.captions && !ctx.approval.localTranscription)) throw new ToolRefusal("unavailable", "This connector host has no captions reader, so it cannot acquire a transcript. An operator wires one in bin.ts.");
      if (!reviews.canSearch) throw new ToolRefusal("unavailable", "The connector host has no review service token, so a transcript cannot be stored or read back.");
      const named = await reviewNamed(a.review);
      // The authority that already covers processing a review: the write tier, or the person who registered the video's source.
      const registered = all().some((r) => r.kind === "source_intent" && r.body.video_id === named.video_id && r.actor.person_id === person.id);
      if (person.api_tier !== "write" && !registered) {
        throw new ToolRefusal("forbidden", "Acquiring a review's transcript needs Miadi's write tier or being the person who registered this video's source (register_source_intent).");
      }
      const io = transcriptJobIo(ctx.approval);
      const ensured = ensureTranscript(io, { review_id: named.review_id, video_id: named.video_id, actor: actorOf(person, auth), trigger: `ensure_review_transcript by ${person.name}${a.intention ? `: ${a.intention}` : ""}` });
      const waitedFrom = Date.now();
      const settled = await settleWithin(ensured.done, decisionWaitOf(ctx.approval));
      const status = await transcriptStatus(io, named, (job) => transcriptLinks(named.review_id, job));
      return {
        ...status,
        ensure: {
          authority: person.api_tier === "write" ? "Miadi write tier" : "the person who registered this video's source",
          decision_required: false,
          joined_running_attempt: ensured.joined,
          attempt: settled === STILL_RUNNING ? "running" : "finished",
          waited_ms: Date.now() - waitedFrom,
          next: settled === STILL_RUNNING ? "The attempt goes on. Follow it with review_transcript_status or the status link." : status.state === "acquiring" ? "The connector retries by itself at next_attempt_at." : "Nothing further is needed from this call.",
        },
      };
    }),
  );

  server.registerTool(
    "get_screenwalk",
    {
      title: "Read a registered screenwalk",
      description:
        "Read one screenwalk's registration from the Screenwalk Registry, as you: its registry id and page, the canonical YouTube URL and video id, the safe title, title and description with where they stand, its revision and who registered it, and the inventory already prepared for it (question sets and their states, segments, sources, questions, purpose lists and their items, relations including correlates, names as heard, coverage, and what a person checked), in the registry's own schema. Give the registry id (2612021410), miadi-screenwalk:<id>, or the screenwalk's page URL on this factory. format: record (the default; parts keeps only the top-level parts you name, purpose keeps one purpose list), brief (the registry's Markdown brief; purpose gives the brief of one list) or moments (one row per timeframe). A registration larger than max_bytes comes in pages with its size and sha256, never cut silently. With record it also says whether the Miadi Review Service holds a review of this video, matched by the YouTube video id, and what relates the two. Read-only: it never changes the registration and never creates a review. The inventory is the registry's record of what was asked about the video, not a review and not a transcript.",
      inputSchema: {
        ref: z.string().min(1).max(500).describe("The registry id, miadi-screenwalk:<id>, or the screenwalk's page URL on this factory's registry."),
        format: z.enum(["record", "brief", "moments"]).default("record"),
        purpose: z.string().max(80).optional().describe("A purpose list's id (follow-ups, circle-topics, …). With brief: the brief of that list. With record: that list only among the purposes."),
        parts: z.array(z.string().min(1).max(40)).max(30).optional().describe("With record: only these top-level parts of the registration (video, rounds, decisions, knowledge, purposes, relations, names, topics, notices, coverage, stages, …)."),
        offset: z.number().int().min(0).optional().describe("With a paged answer: the next.offset it returned."),
        revision: z.string().max(64).optional().describe("With offset: the next.revision it returned, so pages of two revisions are never joined."),
        max_bytes: z.number().int().min(MIN_REGISTRATION_BYTES).max(MAX_REGISTRATION_BYTES).optional().describe("The most bytes of registration, brief or moments one answer carries. Default 100000."),
      },
      annotations: READ,
    },
    wrap(async (a: { ref: string; format?: "record" | "brief" | "moments"; purpose?: string; parts?: string[]; offset?: number; revision?: string; max_bytes?: number }, extra) => {
      const { person } = who(extra);
      const format = a.format ?? "record";
      if (format !== "record" && a.parts?.length) throw new ToolRefusal("invalid_request", "parts selects parts of the record; the brief and the moment index are the registry's own projections and come whole.");
      if (format === "moments" && a.purpose) throw new ToolRefusal("invalid_request", "purpose selects a list in the brief or in the record; the moment index has no purpose filter.");
      const w = await walkRead(person, a.ref);
      const head = walkHead(person, w);
      const lists = (Array.isArray(w.registration.purposes) ? w.registration.purposes : []).map((l: any) => String(l?.id));
      if (a.purpose && !lists.includes(a.purpose)) throw new ToolRefusal("purpose_not_found", `No purpose list "${a.purpose}" in this registration.`, { purposes: lists });
      const paging = { ...(a.offset !== undefined ? { offset: a.offset } : {}), ...(a.revision ? { revision: a.revision } : {}), ...(a.max_bytes ? { maxBytes: a.max_bytes } : {}) };
      if (format === "brief") {
        const brief = await readBrief(miadi, person.token, w.named.id, a.purpose);
        if (brief.state !== "found") throw new ToolRefusal(brief.state, brief.message, { screenwalk: w.named.reference });
        const page = pageText(brief.markdown, paging);
        return { ...head, format, ...(a.purpose ? { purpose: a.purpose } : {}), brief: { bytes: page.bytes, sha256: page.sha256, complete: page.complete, page: page.page, markdown: page.text } };
      }
      if (format === "moments") {
        const m = await readMoments(miadi, person.token, w.named.id);
        if (m.state !== "found") throw new ToolRefusal(m.state, m.message, { screenwalk: w.named.reference });
        const page = pageText(JSON.stringify(m.moments), paging);
        return {
          ...head,
          format,
          moments_revision: m.revision,
          ...(m.revision !== null && m.revision !== w.registration.revision ? { note: "The registration changed between the two reads: the moment index is of the revision it names." } : {}),
          rows: m.moments.length,
          ...(page.complete ? { moments: m.moments } : { moments: null, paged: { encoding: "json", bytes: page.bytes, sha256: page.sha256, page: page.page, text: page.text } }),
        };
      }
      const selected = selectRegistration(w.registration, { ...(a.parts?.length ? { parts: a.parts } : {}), ...(a.purpose ? { purpose: a.purpose } : {}) });
      const page = pageText(JSON.stringify(selected.value), paging);
      return {
        ...head,
        format,
        parts: {
          returned: selected.returned,
          left_out: selected.left_out,
          ...("purposes_left_out" in selected ? { purpose: selected.purpose, purposes_left_out: selected.purposes_left_out } : {}),
          index: partIndex(w.registration),
        },
        ...(page.complete
          ? { registration: selected.value }
          : {
              registration: null,
              paged: {
                encoding: "json",
                bytes: page.bytes,
                sha256: page.sha256,
                page: page.page,
                text: page.text,
                note: "This selection is larger than one answer carries. Its JSON text comes in pages: join them in order and check the sha256, or ask for fewer parts.",
              },
            }),
        // A following page of one read does not search the Review Service again.
        ...(a.offset ? {} : { review: await walkReview(w) }),
      };
    }),
  );

  server.registerTool(
    "list_screenwalks",
    {
      title: "List registered screenwalks",
      description:
        "The screenwalk registrations you may see in the Screenwalk Registry, newest registration first, as the registry's own list returns them: registry id, page, video URL and id, title, where the names stand, revision, who registered it and when, coverage and counts. Filter by the day they were registered (registered_on, a UTC day) or a window (registered_from, registered_to), by status, coverage, a name heard in them, or a video (YouTube URL or id). with_review adds, for at most 10 rows, whether the Miadi Review Service holds a review of each video. Read-only. A registration listed here says nothing about whether another agent's validation of it has finished.",
      inputSchema: {
        registered_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("A UTC day, YYYY-MM-DD: the registrations registered that day."),
        registered_from: z.string().max(40).optional().describe("An ISO date or instant: registered at or after it."),
        registered_to: z.string().max(40).optional().describe("An ISO date or instant: registered before it."),
        status: z.enum(["proposed", "needs_review", "approved", "approved_with_changes", "rejected"]).optional(),
        coverage: z.enum(["thin", "partial", "complete"]).optional(),
        name: z.string().max(100).optional().describe("Words of a name heard, likely or settled in the registration."),
        video: z.string().max(200).optional().describe("A YouTube URL or video id: the registrations of that video."),
        with_review: z.boolean().optional().describe("Add each row's review state from the Miadi Review Service (at most 10 rows a call)."),
        limit: z.number().int().min(1).max(100).default(25),
        offset: z.number().int().min(0).default(0),
      },
      annotations: READ,
    },
    wrap(async (a: { registered_on?: string; registered_from?: string; registered_to?: string; status?: string; coverage?: string; name?: string; video?: string; with_review?: boolean; limit?: number; offset?: number }, extra) => {
      const { person } = who(extra);
      const instant = (value: string | undefined, what: string): number | null => {
        if (!value) return null;
        const t = Date.parse(value);
        if (!Number.isFinite(t)) throw new ToolRefusal("invalid_request", `${what} is an ISO date or instant (2026-12-02 or 2026-12-02T15:00:00Z).`);
        return t;
      };
      const day = instant(a.registered_on ? `${a.registered_on}T00:00:00.000Z` : undefined, "registered_on");
      const from = day ?? instant(a.registered_from, "registered_from");
      const to = day !== null ? day + 86_400_000 : instant(a.registered_to, "registered_to");
      const video = a.video ? videoOf({ video: { url: a.video.trim().length === 11 ? `https://youtu.be/${a.video.trim()}` : a.video } }).video_id : null;
      if (a.video && !video) throw new ToolRefusal("invalid_ref", "video is a YouTube URL or an 11-character video id.");
      const listed = await listRegistrations(miadi, person.token, { ...(a.status ? { status: a.status } : {}), ...(a.name ? { name: a.name } : {}), ...(a.coverage ? { coverage: a.coverage } : {}) });
      if (listed.state !== "found") throw new ToolRefusal(listed.state, listed.message);
      const read_at = new Date().toISOString();
      const kept = listed.registrations.filter((s) => {
        const at = Date.parse(String(s?.registered?.at ?? ""));
        if (from !== null && !(at >= from)) return false;
        if (to !== null && !(at < to)) return false;
        return !video || videoOf({ video: s?.video }).video_id === video;
      });
      const limit = Math.min(a.limit ?? 25, a.with_review ? 10 : 100);
      const offset = a.offset ?? 0;
      const page = kept.slice(offset, offset + limit);
      const rows = await Promise.all(
        page.map(async (s) => {
          const v = videoOf({ video: s?.video });
          const row = {
            screenwalk: s?.screenwalk ?? null,
            reference: s?.reference ?? null,
            page_url: walkLinks(String(s?.screenwalk ?? "")).page_url,
            registered: { at: s?.registered?.at ?? null, by: s?.registered?.by?.name ?? null },
            video: { url: v.url, video_id: v.video_id, duration: v.duration },
            title: s?.current?.title ?? v.uploaded_title,
            safe_title: s?.current?.safe_title ?? null,
            status: s?.status ?? null,
            approved: s?.approved === true,
            revision: s?.revision ?? null,
            coverage: s?.coverage ?? null,
            transcript: s?.transcript ?? null,
            counts: s?.counts ?? null,
            purpose_items: s?.detail?.checked?.purpose_items?.total ?? null,
            ...(s?.test ? { test: true } : {}),
          };
          if (!a.with_review) return row;
          if (!v.video_id) return { ...row, review: { state: "no_video_id", reviews: [] } };
          const found = await reviewsOfVideo(v.video_id);
          return { ...row, review: { state: found.state, ...(found.message ? { message: found.message } : {}), reviews: found.reviews.map((x) => ({ review_id: x.review_id, ref: x.ref, url: x.url, title: x.title, latest_version: x.latest_version })) } };
        }),
      );
      return {
        registry: `${config.miadiPublicUrl}/screenwalks`,
        filters: { ...(a.registered_on ? { registered_on: a.registered_on } : {}), ...(a.registered_from ? { registered_from: a.registered_from } : {}), ...(a.registered_to ? { registered_to: a.registered_to } : {}), ...(a.status ? { status: a.status } : {}), ...(a.coverage ? { coverage: a.coverage } : {}), ...(a.name ? { name: a.name } : {}), ...(video ? { video_id: video } : {}) },
        total: kept.length,
        offset,
        returned: rows.length,
        next_offset: offset + rows.length < kept.length ? offset + rows.length : null,
        ...(a.with_review && (a.limit ?? 25) > 10 ? { note: "with_review reads at most 10 rows a call; follow next_offset for the rest." } : {}),
        ...(a.with_review ? { review_match: "each video's YouTube id, searched in the Miadi Review Service" } : {}),
        registrations: rows,
        source: { door: "GET /api/screenwalks/registrations", read_as: { person_id: person.id, name: person.name }, read_at },
      };
    }),
  );

  server.registerTool(
    "handoff_status",
    {
      title: "Handoffs between circles",
      description:
        "Handoffs and their state (pending, blocked, ready, in_progress, completed, withdrawn), responsible circle, next action, receipts and human gates. Filter by a reference, a circle or a state.",
      inputSchema: { ref: z.string().optional(), circle: circle.optional(), state: z.enum(HANDOFF_STATES).optional() },
      annotations: READ,
    },
    wrap(async ({ ref, circle: c, state }: { ref?: string; circle?: string; state?: string }, extra) => {
      who(extra);
      let list = records().filter((r) => r.kind === "handoff" || r.kind === "source_intent");
      if (ref) {
        const is = refMatcher(ref);
        list = list.filter((r) => r.id === ref || cites(r, is));
      }
      if (c) list = list.filter((r) => r.to_circle === c || r.circle === c);
      if (state) list = list.filter((r) => r.state === state);
      const gates = records().filter((r) => r.approval_state === "awaiting_approval");
      return { handoffs: list, awaiting_approval: gates.map((r) => ({ id: r.id, kind: r.kind, created_at: r.created_at, by: r.actor.name, approval_url: approvalUrl(r.id) })) };
    }),
  );

  server.registerTool(
    "list_records",
    {
      title: "Records contributed through the connector",
      description: "The ledger, newest first: observations, inquiries, links, beats, evaluations, handoffs, proposals and requests, each with who made it and its claim category.",
      inputSchema: {
        kind: z.string().optional(),
        circle: circle.optional(),
        ref: z.string().optional().describe("A reference the records cite. An episode's address finds them under any written form: miadi-chronicle://92 and miadi-chronicle://092 name one episode."),
        person_id: z.string().optional(),
        limit: z.number().int().min(1).max(200).optional(),
      },
      annotations: READ,
    },
    wrap(async (a: { kind?: string; circle?: string; ref?: string; person_id?: string; limit?: number }, extra) => {
      who(extra);
      let list = records();
      if (a.kind) list = list.filter((r) => r.kind === a.kind);
      if (a.circle) list = list.filter((r) => r.circle === a.circle || r.to_circle === a.circle);
      if (a.ref) {
        const is = refMatcher(a.ref);
        list = list.filter((r) => cites(r, is));
      }
      if (a.person_id) list = list.filter((r) => r.actor.person_id === a.person_id);
      const out = list.reverse().slice(0, a.limit ?? 50);
      return { records: out, count: out.length, total: list.length };
    }),
  );

  server.registerTool(
    "get_run_result",
    {
      title: "Where a requested run stands",
      description:
        "A request's decision (approved, approved with changes, sent back for revision, declined), the approver's instructions, the brief queued for the factory intake once approved, whether the intake delivered it, its receipt, and for a run or work proposal the result its agent submitted (summary, outputs with their checks, tests, blockers, the pending or decided completion). mission_status joins the live session and every stage.",
      inputSchema: { record_id: z.string().min(1) },
      annotations: READ,
    },
    wrap(async ({ record_id }: { record_id: string }, extra) => {
      const { person } = who(extra);
      const r = records().find((x) => x.id === record_id);
      if (!r) return { state: "not_found", record_id };
      const isMission = r.kind === "run_request" || r.kind === "work_proposal";
      // The sessions a result must come from: the runner's receipts, for every tier, else the record's session refs (#922 R5).
      const bound = new Set<string>(receiptsForRecord(receipts(), r.id).flatMap((x) => (x.session_id ? [x.session_id] : [])));
      if (!bound.size) for (const ref of r.refs) if (/^session:[0-9a-f-]{36}$/.test(ref)) bound.add(ref.slice(8));
      const checked = isMission ? await missionResult(r, all(), bound, { githubGet: github, approvalUrl }) : undefined;
      const result = checked && person.api_tier !== "write" ? redactResult(checked) : checked;
      const projection = requestProjection(r, { reviewBase: ctx.approval?.config.reviewUrl, factoryDir: ctx.factoryDir });
      return {
        record: r,
        version: versionOf(r),
        ...(versionOf(r) > 1 ? { history: "Earlier versions: get_request_history." } : {}),
        approval_url: r.approval_state === "awaiting_approval" ? approvalUrl(r.id) : undefined,
        queue: r.kind === "run_request" || r.kind === "work_proposal" ? readQueueState(r, ctx.factoryDir) : undefined,
        // Where a steer stands, joined to its id: operator detail, as mission_status has it (jgwill/Miadi#930).
        ...(r.kind === "session_steer_request" && ctx.steeringRuntime && person.api_tier === "write" ? { delivery: readSteerDelivery(ctx.steeringRuntime, all().find((x) => x.id === r.id) ?? r) ?? undefined } : {}),
        // A run's corrections, each with where it stands; mission_status has the same with every receipt (jgwill/Miadi#942).
        ...((r.kind === "run_request" || r.kind === "work_proposal") && ctx.steeringRuntime && person.api_tier === "write"
          ? {
              steers: all()
                .filter((x) => x.kind === "session_steer_request" && x.refs.includes(r.id))
                .flatMap((x) => {
                  const delivery = readSteerDelivery(ctx.steeringRuntime!, x);
                  return delivery ? [{ id: x.id, at: x.created_at, by: x.actor.name, state: delivery.state, ...(delivery.continuation ? { continuation: delivery.continuation } : {}), ...(delivery.behavior ? { behavior: delivery.behavior } : {}), note: delivery.note }] : [];
                }),
            }
          : {}),
        // Where the request stands, in the words every surface uses (jgwill/Miadi#889).
        projection,
        // An approved delivery that waits for its file: how whoever asked brings it (jgwill/Miadi#1390).
        ...(ctx.approval?.deliveries?.howToBring(r) ? { bring_the_file: ctx.approval.deliveries.howToBring(r) } : {}),
        // Plain words and plain links, so a client that draws no card still shows where the request stands (jgwill/Miadi#995).
        ...(projection ? { summary: `${projection.label}. ${projection.lines.join(" ")}`.trim() } : {}),
        links: {
          decision: isApprovable(r) ? approvalUrl(r.id) : null,
          record: `${config.publicUrl}/records/${encodeURIComponent(r.id)}`,
          result: projection?.receipt_url ?? null,
        },
        ...(r.kind === "run_request" || r.kind === "work_proposal" ? { draft_review: reviewShownTo(ctx.draftReview?.stored(r), r, person) } : {}),
        ...(r.approval_state === "revision_requested"
          ? { revision: { instructions: (r.completion_receipt as { instructions?: string } | undefined)?.instructions, next: `Revise it in place: revise_pending_request with request_id ${r.id} and expected_version ${versionOf(r)}.` } }
          : {}),
        // What the agent returned (jgwill/Miadi#921). The projection above is the request; this is its result.
        ...(result ? { result, mission_status: `mission_status with ${r.id} joins the live session, the stages and the human gates.` } : {}),
      };
    }),
  );

  server.registerTool(
    "mission_status",
    {
      title: "Where a mission stands",
      description:
        "One mission, joined and verified: its source request and decision, the sessions bound to it (live or not), its issues and PRs, what is approved, queued, delivered, running, merged, released or closed — each by its evidence, never inferred from an idle pane — and the next authorized action. An issue or session resolves only through the request that holds it as primary; several are ambiguous_mission, citations alone are related_only, and an inference authorizes nothing (identity.authorizes_actions). Released needs a release receipt with artifact, target, production check and a fresh time; closed needs an approved session ending that cites the mission. A session the factory delivered a mission to resolves through the runner's receipt (factory_bound), cross-checked with Miadi's session registry (binding verified, receipt_only or unverified_association). result returns what the agent submitted through propose_session_completion naming the mission: summary, outputs with their checks, tests, blockers and the completion decision; mission_stage and pending_human_gates say where it stands and what waits on a person. Operator details need Miadi's write tier. jgwill/Miadi#893, #913, #909, #921.",
      inputSchema: {
        ref: z
          .string()
          .min(1)
          .describe("mission:<id>, run_request:<id>, work_proposal:<id>, another record id, session:<uuid>, or owner/repo#n the mission cites."),
      },
      annotations: READ,
    },
    wrap(async ({ ref }: { ref: string }, extra) => {
      const { person } = who(extra);
      const writeTier = person.api_tier === "write";
      // At the write tier an intention's id reads the Mission that carries it out (jgwill/Miadi#1280).
      const asked = ref.trim();
      const target = writeTier && INTENTION_ID.test(asked) ? (missionOf(asked, all())?.id ?? asked) : asked;
      return withIntention(writeTier, withProviderAuthorization(await missionStatus(target, records(), {
        draftMissionOf: async (id) => {
          try {
            const reply = await miadi.get<{ mission?: { id: string; state: "draft"; terminal_draft: { id: string; version: number } } }>(
              person.token, `/api/missions/drafts/${encodeURIComponent(id)}`,
            );
            return reply.mission ?? null;
          } catch (error) {
            if (error instanceof MiadiError && error.status === 404) return null;
            throw error;
          }
        },
        projectOf: (r) => requestProjection(r, { reviewBase: ctx.approval?.config.reviewUrl, factoryDir: ctx.factoryDir }),
        queueOf: (r) => (r.kind === "run_request" || r.kind === "work_proposal" ? readQueueState(r, ctx.factoryDir) : undefined),
        ...(writeTier && ctx.steeringRuntime
          ? {
              steeringSupportOf: (providerId: string) => steeringOf(providerId, discoverProviders(ctx.providersProbe).find((p) => p.id === providerId)?.version),
              steerDeliveryOf: (r: ConnectorRecord) => {
                const stored = all().find((x) => x.id === r.id) ?? r;
                return readSteerDelivery(ctx.steeringRuntime!, stored);
              },
            }
          : {}),
        // Without a lister the host cannot say which sessions live: unknown, never "absent" (jgwill/Miadi#909).
        tmuxSessions: writeTier ? (ctx.tmuxSessions ?? (ctx.tmux?.listSessions ? () => ctx.tmux!.listSessions!() : undefined)) : undefined,
        accountSessions: writeTier ? (account: string) => (ctx.accountTmux ?? accountTmux)(account).listSessions!() : undefined,
        ownAccount: ctx.ownAccount ?? ownAccount(),
        paneBusy:
          writeTier && ctx.tmux
            ? (session, paneId) => {
                try {
                  const panes = ctx.tmux!.listPanes(session);
                  const pane = paneId ? panes.find((p) => p.id === paneId) : panes[0];
                  if (!pane) return "unknown";
                  return isBusy(ctx.tmux!.capture(`${session}:${pane.window}.${pane.pane}`)) ? "busy" : "idle";
                } catch {
                  return "unknown";
                }
              }
            : undefined,
        panePresent:
          writeTier && ctx.tmux
            ? (session, paneId) => {
                try {
                  return ctx.tmux!.listPanes(session).some((p) => p.id === paneId);
                } catch {
                  return undefined;
                }
              }
            : undefined,
        factoryReceiptsOf: writeTier ? (id) => receiptsForRecord(receipts(), id) : undefined,
        modelAnsweredOf:
          writeTier && ctx.steeringRuntime
            ? (sessionId: string) => {
                const path = transcriptPathOf(ctx.steeringRuntime!, sessionId);
                return path ? firstModelInTranscript(path) : null;
              }
            : undefined,
        recordsBoundTo: writeTier ? (sessionId) => recordsForSession(receipts(), sessionId) : undefined,
        // What a result and a closure are checked against does not depend on who reads (#922 R5); only what is shown does.
        boundSessionIdsOf: (id) => receiptsForRecord(receipts(), id).flatMap((x) => (x.session_id ? [x.session_id] : [])),
        trustedRecords: all(),
        operator: writeTier,
        githubGet: github,
        approvalUrl,
        sessionOf: writeTier ? (id) => miadi.get(person.token, `/api/session/${encodeURIComponent(id)}`) : undefined,
        issueOf: async (owner, repo, n) => {
          const f = ctx.approval?.fetchImpl ?? fetch;
          const headers: Record<string, string> = {
            accept: "application/vnd.github+json",
            ...(process.env.GITHUB_TOKEN ? { authorization: "Bearer " + process.env.GITHUB_TOKEN } : {}),
          };
          const pr = await f(`https://api.github.com/repos/${owner}/${repo}/pulls/${n}`, { headers, signal: AbortSignal.timeout(15_000) });
          if (pr.ok) {
            const p: any = await pr.json();
            return { state: p.state, title: p.title, merged: Boolean(p.merged_at) };
          }
          const res = await f(`https://api.github.com/repos/${owner}/${repo}/issues/${n}`, { headers, signal: AbortSignal.timeout(15_000) });
          if (!res.ok) return { state: "unverified", access: githubAccess(res.status, Boolean(process.env.GITHUB_TOKEN)) };
          const i: any = await res.json();
          return { state: i.state, title: i.title };
        },
        liveVersionOf: (pkg) => (pkg === "@miadi/connector" ? VERSION : undefined),
      })));
    }),
  );

  server.registerTool(
    "provider_capabilities",
    {
      title: "Which agent providers this host can launch",
      description:
        "The provider reality of the connector host (jgwill/Miadi#893): which agent CLIs are installed, their versions, whether sign-in evidence exists, the default (Claude Code, on the model Jev chooses among claude_models; every other provider only when a request names it), the rule that a named Codex runs only on the requester's own choice for that mission or their own policy (jgwill/Miadi#926), your own provider policy, and the read-only Jev routing preflight. No token is read or shown. Needs Miadi's write tier: this is host truth.",
      inputSchema: {},
      annotations: READ,
    },
    wrap(async (_args: Record<string, never>, extra) => {
      const { person } = who(extra);
      requireTier(person, "write");
      return {
        preference_order: PROVIDERS.map((p) => p.id),
        explicit_only: PROVIDERS.filter((p) => !p.selectable_by_default).map((p) => p.id),
        needs_person_choice: [...CHOICE_PROVIDERS],
        your_policy: policyOf(person.id),
        policy_page: `${config.publicUrl}/providers`,
        providers: discoverProviders(ctx.providersProbe).map((p) => ({ ...p, steering: steeringOf(p.id, p.version) })),
        router: await routerPreflight(process.env, ctx.approval?.fetchImpl ?? fetch),
        claude_models: { ...modelConfig(), verified: CLAUDE_MODELS_VERIFIED, catalog: CLAUDE_MODELS, note: "A run naming no model has Jev choose among permitted when it is approved; on any Jev failure it launches on configured and its receipt says why. It never moves to another provider. Sign-in evidence is a config directory, not a live sign-in; verified is the one run that showed these names answer." },
        note: "A provider name in a task's text selects nothing; request_authorized_run's provider field is verified against this list, and an unavailable provider leaves the mission unstarted. A request may name Codex, but it runs only when its requester chooses Codex for that mission on the approval page, or their own policy on the providers page says so; a generic approval, the assistant's provider field, the host's order or Jev never choose it.",
      };
    }),
  );

  server.registerTool(
    "mission_model_preflight",
    {
      title: "Which provider and model fits a mission, and how that is known",
      description:
        "A typed, versioned, read-only preflight for one mission (jgwill/Miadi#913): the candidate providers with their concrete model when the host shows one (one candidate per permitted Claude Code model), sign-in evidence (config directory only), quota unknown, policy eligibility (the approved provider is kept; only Claude Code runs unnamed), a review floor, and a recommendation or an abstention with its reasons. It says where the choice came from: static_fallback, jev or a synthetic fixture. Jev is asked only with consult_jev and a Jev key in the connector's environment; that call is charged, and it carries no task text, mission id or repository name. A reported launch on another provider than the approved one fails closed as provider_mismatch. It authorizes nothing. Needs Miadi's write tier.",
      inputSchema: {
        ref: z.string().min(1).describe("The mission: run_request:<id> or work_proposal:<id> (an issue or session ref resolves only through its primary relation)."),
        task_type: z.enum(TASK_TYPES).optional().describe("Left out, the mission's own: the approver's when they set one, else the requester's, else the default a launch uses. labels says which (jgwill/Miadi#1028)."),
        criticality: z.enum(CRITICALITIES).optional().describe("Left out, the mission's own, as task_type."),
        consult_jev: z.boolean().default(false).describe("Ask Jev to choose among the eligible options. Charged by Jev; off by default."),
        launch: z
          .object({
            provider: z.enum(["codex", "pi", "copilot", "claude"]),
            model: z.string().max(120).optional(),
            evidence: z.string().min(1).max(500).describe("What shows it: a process line, a pane header."),
          })
          .optional()
          .describe("What actually launched, as observed. A provider other than the approved one fails closed."),
      },
      annotations: READ,
    },
    wrap(async (a: any, extra) => {
      const { person } = who(extra);
      requireTier(person, "write");
      const found = resolveMissionSubject(String(a.ref).trim(), records());
      if (!found?.record) {
        return {
          contract: PREFLIGHT_CONTRACT,
          version: PREFLIGHT_VERSION,
          state: "mission_unresolved",
          ref: a.ref,
          identity: found ? { resolution: found.resolution, candidates: found.candidates } : { resolution: "not_found", candidates: [] },
          note: "Name one mission by its record id; no model is chosen for an unidentified mission.",
        };
      }
      const record = found.record;
      const body = record.body as Record<string, unknown>;
      const provider = (typeof body.resolved_provider === "string" ? body.resolved_provider : typeof body.provider === "string" ? body.provider : null) as ProviderId | null;
      const basis = record.approval_state === "approved" ? "approved" : "requested";
      const authorization = providerAuthorizationOf(record);
      const onHost = discoverProviders(ctx.providersProbe);
      const listed = candidatesFor(onHost, provider, ctx.modelOf, basis, authorization);
      const claudeRow = listed.find((c) => c.provider === "claude");
      // The same options a launch offers Jev, so a consult here is a dry run of it (jgwill/Miadi#943).
      // The mission's own floor narrows the Claude Code options as it does at launch (jgwill/Miadi#1028).
      const candidates = claudeRow?.installed ? [...applyFloor(claudeModelCandidates(onHost, modelConfig(), claudeRow), floorOf(body)), ...listed.filter((c) => c.provider !== "claude")] : listed;
      // The labels a launch reads, unless the caller names its own: the approver's fields, else the requester's, else the default.
      const changes = (record.completion_receipt as { routing_changes?: ApproverRouting } | undefined)?.routing_changes;
      const own = labelsOf(body, changes);
      const jevConfig = jevConfigOf(process.env);
      const jev = a.consult_jev ? (ctx.jevAdapter ?? (jevConfig ? jevAdapter(jevConfig, ctx.approval?.fetchImpl ?? fetch) : undefined)) : undefined;
      const configured = Boolean(jevConfig);
      const primary = primaryIssueOf(record);
      const answer = await modelPreflight({
        mission: {
          id: record.id,
          resolution: found.resolution,
          authorizes_actions: authorizesActions(found),
          ...(primary ? { primary_issue: primary.ref } : {}),
        },
        approved_provider: provider,
        provider_basis: basis,
        task: a.task_type ?? own.type,
        criticality: a.criticality ?? own.criticality,
        candidates,
        ...(authorization ? { provider_authorization: authorizationOut(authorization) } : {}),
        ...(a.launch ? { launch: a.launch } : {}),
        ...(jev ? { adapter: jev } : { routerWhenAbsent: configured ? "not_requested" : "router_unconfigured" }),
      });
      return { ...answer, labels: { task_type: a.task_type ? "caller" : own.labels.task_type, criticality: a.criticality ? "caller" : own.labels.criticality } };
    }),
  );

  // search / fetch: the pair ChatGPT uses for connectors in search and deep research.
  server.registerTool(
    "search",
    {
      title: "Search Miadi",
      description: "Search reviews (title, channel, video, text) and the connector's records. Returns ids to pass to fetch.",
      inputSchema: { query: z.string().min(1) },
      annotations: READ,
    },
    wrap(async ({ query }: { query: string }, extra) => {
      who(extra);
      const needle = query.toLowerCase();
      const results: { id: string; title: string; url: string }[] = [];
      if (reviews.canSearch) {
        for (const r of await reviews.search(query, 10).catch(() => [])) {
          results.push({ id: `miadi-review:${r.id}`, title: r.title ?? r.id, url: `${config.reviewUrl}/review/${r.id}` });
        }
      }
      for (const r of records().reverse()) {
        if (results.length >= 25) break;
        if (JSON.stringify(r.body).toLowerCase().includes(needle) || (r.intention ?? "").toLowerCase().includes(needle)) {
          results.push({ id: r.id, title: `${r.kind} by ${r.actor.name}: ${String(r.body.title ?? r.body.text ?? r.intention ?? "").slice(0, 80)}`, url: `${config.publicUrl}/records/${encodeURIComponent(r.id)}` });
        }
      }
      return { results };
    }),
  );

  server.registerTool(
    "fetch",
    {
      title: "Fetch one item found by search",
      description:
        "The full text of an item returned by search: a review (miadi-review:<uuid>) or a connector record id; or of an episode file by the read_ref get_evidence lists (miadi-chronicle://<n>/<path>), its first page when long.",
      inputSchema: { id: z.string().min(1) },
      annotations: READ,
    },
    wrap(async ({ id }: { id: string }, extra) => {
      const { person } = who(extra);
      const file = parseFileRef(id);
      if (file) {
        const read = await readEpisodeFile(person, file);
        return {
          id: read.ref,
          title: `${read.path} (${read.episode.ref})`,
          text: read.text,
          url: `${config.miadiPublicUrl}/chronicle/${encodeURIComponent(read.episode.folder)}`,
          metadata: {
            content_type: read.content_type,
            bytes: read.bytes,
            sha256: read.sha256,
            verified: read.verified,
            complete: read.page.complete,
            ...(read.page.next ? { next: { tool: "read_episode_file", episode: read.ref, ...read.page.next } } : {}),
          },
        };
      }
      const reviewId = reviewIdOf(id);
      if (reviewId) {
        const r = await reviews.get(reviewId);
        if (!r) return { id, state: "not_found" };
        // The review's stored transcript comes with it, so the agent that asked for the review can read what was said.
        const turns: { at?: string | null; speaker?: string | null; label?: string | null; text: string }[] = Array.isArray(r.transcript?.turns) ? r.transcript.turns : [];
        const said = turns.map((t) => `${t.at ? `[${t.at}] ` : ""}${t.speaker || t.label ? `${t.speaker || t.label}: ` : ""}${t.text}`).join("\n\n");
        return {
          id,
          title: r.title,
          text: `${r.version?.markdown ?? ""}${said ? `\n\n## Transcript\n\n${said}\n` : ""}`,
          url: `${config.reviewUrl}/review/${reviewId}`,
          metadata: { latest_version: r.latest_version, video_id: r.video_id, has_transcript: Boolean(said), ...(r.transcript?.source ? { transcript_source: r.transcript.source } : {}) },
        };
      }
      const rec = records().find((x) => x.id === id);
      if (!rec) return { id, state: "not_found" };
      return { id, title: `${rec.kind} by ${rec.actor.name}`, text: JSON.stringify(rec, null, 2), url: `${config.publicUrl}/records/${encodeURIComponent(rec.id)}`, metadata: { kind: rec.kind } };
    }),
  );

  // ── contributions ──────────────────────────────────────────────────────

  const base = {
    intention: z.string().max(2000).optional().describe("Why this is recorded: the human intention it serves."),
    role: z.string().max(80).optional().describe("The role you act in: author, steward, agent, reviewer…"),
    idempotency_key: z.string().max(200).optional().describe("Repeat the same key to get the first record back instead of a duplicate."),
  };

  // ── intentions: what a Mission carries out (jgwill/Miadi#1280) ─────────────

  const intentionsById = () => new Map(all().filter(isIntention).map((r) => [r.id, r] as const));
  const missionBrief = (m: ConnectorRecord) => {
    const end = missionEnd(m, all());
    return {
      id: m.id,
      kind: m.kind,
      approval_state: m.approval_state ?? null,
      state: m.state ?? null,
      ...(end ? { ended: end.ended, ended_by: end.by } : {}),
      approval_url: approvalUrl(m.id),
    };
  };
  const intentionOut = (r: ConnectorRecord & { body: IntentionBody }) => {
    const revisions = revisionsOf(r.id, ledger.all());
    const mission = liveMissionOf(r.id, all());
    const sessionOf = (id: string) => {
      const receipt = receiptsForRecord(receipts(), id).find((x) => x.session_id);
      return receipt?.session_id ? { sessionId: receipt.session_id, ...(receipt.tmux_session ? { tmux: receipt.tmux_session } : {}) } : undefined;
    };
    // The steward and the Missions as the stc contract holds them (contract version 2, @medicine-wheel/ontology-core 0.32.0).
    const charted = chartWithMissions(r.body, missionsOf(r.id, all()).map((m) => missionRecordOf(m, all(), sessionOf)));
    return {
      id: r.id,
      version: revisions.length,
      label: r.body.label,
      state: r.body.state,
      steward: r.body.steward,
      parent: r.body.parent,
      children: [...intentionsById().values()].filter((x) => x.body.parent === r.id).map((x) => ({ id: x.id, label: x.body.label, state: x.body.state })),
      // Read back through the stc contract's own readers, so what is shown is what COAIA and the wheel would read.
      chart: { id: r.body.chart_id, ...readChart(r.body), ...readStewardship(charted, r.body.chart_id), problems: chartProblems(charted), records: r.body.chart },
      // The one live Mission; those that ended (declined, or closed by their final report) stay in missions.
      mission: mission ? missionBrief(mission) : null,
      missions: missionsOf(r.id, all()).map(missionBrief),
      revisions,
      provisional: r.body.provisional,
    };
  };
  /** The chart an intention's content makes, refused unless it conforms to the stc contract. */
  const conformingChart = (id: string, content: IntentionContent, at: string, createdAt: string, map: Map<string, ConnectorRecord & { body: IntentionBody }>, steward: IntentionBody["steward"]) => {
    const parent = content.parent ? map.get(content.parent) : undefined;
    const chart = chartRecords(id, content, at, parent ? readChart(parent.body).level : null, createdAt, stewardRecordOf(steward));
    const problems = chartProblems(chart);
    if (problems.length) throw new ToolRefusal("invalid_chart", "This intention's chart does not conform to the stc contract (@medicine-wheel/ontology-core/stc-contract).", { problems });
    return chart;
  };
  /**
   * The intention a new Mission names: one this connector holds, with no Mission yet, and open.
   * A retry with the same idempotency key passes, and gets its first request back from append.
   */
  const intentionForMission = (id: string | undefined, kind: RecordKind, person: MiadiPerson, key: string | undefined): string | undefined => {
    if (!id) return undefined;
    requireTier(person, "write");
    const intention = intentionsById().get(id);
    if (!intention) throw new ToolRefusal("not_found", `${id} is not an intention this connector holds. Record it with record_intention first.`);
    if (key && priorOf(kind, person, key)) return id;
    const existing = liveMissionOf(id, all());
    if (existing) {
      throw new ToolRefusal(
        "intention_has_mission",
        `${id} ("${intention.body.label}") is already carried out by ${existing.id}. An intention has one live Mission: while that one awaits a decision, change it with revise_pending_request; read where it stands with mission_status. Once it is declined or closed by its final report, the intention is free for a new Mission.`,
        { intention: id, mission: missionBrief(existing) },
      );
    }
    if (intention.body.state === "fulfilled") throw new ToolRefusal("intention_fulfilled", `${id} ("${intention.body.label}") is fulfilled. A new Mission carries out an open intention.`);
    return id;
  };
  const intentionField = z
    .string()
    .regex(INTENTION_ID)
    .optional()
    .describe(
      "The one intention this Mission carries out, as intention:<uuid> from record_intention. An intention has one live Mission: naming one whose Mission is still live is refused with that Mission's id. A declined Mission, or one closed by its final report, frees the intention for a new one. Needs Miadi's write tier. Leave it out and the request works as before.",
    );

  server.registerTool(
    "record_intention",
    {
      title: "Record an intention",
      description:
        "Record what people want carried out together, in your name as its steward, written as a structural tension chart (@medicine-wheel/ontology-core/stc-contract): the outcome that will exist, the current reality it stands against, and the action steps when known. It may name one parent intention it helps fulfill. A Mission then names it: request_authorized_run or propose_work with intention_id, and an intention has at most one live Mission. Read it with read_intention and change it with revise_intention. Needs Miadi's write tier, and only the write tier reads intentions. The one-live-Mission rule is settled (Episode 548, 2026-12-13); the two states (open, fulfilled) and the stewardship are provisional.",
      inputSchema: {
        label: z.string().min(1).max(200).describe("A short name for the intention."),
        desired_outcome: z.string().min(1).max(6000).describe("What will exist when it is fulfilled, stated as a result."),
        current_reality: z.string().min(1).max(6000).describe("What is true now, against that outcome."),
        action_steps: z.array(z.string().min(1).max(2000)).max(30).optional().describe("The steps that move current reality toward the outcome, in order."),
        parent: z.string().regex(INTENTION_ID).optional().describe("The intention this one helps fulfill, as intention:<uuid>."),
        role: base.role,
        idempotency_key: base.idempotency_key,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      requireTier(person, "write");
      const prior = priorOf("intention", person, a.idempotency_key);
      if (isIntention(prior)) return intentionOut(prior);
      const id = newRecordId("intention");
      const map = intentionsById();
      if (a.parent) {
        const why = parentRefusal(id, a.parent, map);
        if (why) throw new ToolRefusal("invalid_parent", why);
      }
      const at = new Date().toISOString();
      const content: IntentionContent = {
        label: a.label,
        desired_outcome: a.desired_outcome,
        current_reality: a.current_reality,
        action_steps: a.action_steps ?? [],
        completed_steps: [],
        parent: a.parent ?? null,
        state: "open",
      };
      const body: IntentionBody = {
        ...content,
        steward: { person_id: person.id, name: person.name },
        chart_id: chartIdOf(id),
        chart: conformingChart(id, content, at, at, map, { person_id: person.id, name: person.name }),
        provisional: PROVISIONAL,
      };
      ledger.append({
        id,
        kind: "intention",
        created_at: at,
        actor: actorOf(person, auth),
        ...(a.role ? { role: a.role } : {}),
        refs: [],
        evidence_refs: [],
        ...(a.idempotency_key ? { idempotency_key: a.idempotency_key } : {}),
        body: body as unknown as Record<string, unknown>,
      });
      return intentionOut(intentionsById().get(id)!);
    }),
  );

  server.registerTool(
    "read_intention",
    {
      title: "Read an intention",
      description:
        "One intention as recorded: its label, state, steward, parent and children, its chart read back through the stc contract, the Mission that carries it out if one does, and every revision with who wrote it and when. Leave id out to list every intention. Needs Miadi's write tier.",
      inputSchema: {
        id: z.string().regex(INTENTION_ID).optional().describe("intention:<uuid>. Leave it out to list them all."),
      },
      annotations: READ,
    },
    wrap(async (a: any, extra) => {
      const { person } = who(extra);
      requireTier(person, "write");
      const map = intentionsById();
      if (a.id) {
        const r = map.get(a.id);
        if (!r) throw new ToolRefusal("not_found", `${a.id} is not an intention this connector holds.`);
        return intentionOut(r);
      }
      return {
        intentions: [...map.values()].map((r) => ({
          id: r.id,
          label: r.body.label,
          state: r.body.state,
          steward: r.body.steward,
          parent: r.body.parent,
          mission: liveMissionOf(r.id, all())?.id ?? null,
        })),
      };
    }),
  );

  server.registerTool(
    "revise_intention",
    {
      title: "Revise an intention",
      description:
        "Change an intention you steward: its label, outcome, current reality, action steps, which of its action steps are done (completed_steps), parent (null removes it), or its state (open or fulfilled). A done step is a completed step on its chart; say what it changed in current_reality. The intention keeps its id; the new version is written in your name with its time, and read_intention lists every version. A parent that would make the intention its own ancestor is refused. Only its steward revises it, at Miadi's write tier.",
      inputSchema: {
        id: z.string().regex(INTENTION_ID),
        expected_version: z.number().int().min(1).optional().describe("The version you read. A newer one refuses with stale_version, so a change made since is never overwritten."),
        label: z.string().min(1).max(200).optional(),
        desired_outcome: z.string().min(1).max(6000).optional(),
        current_reality: z.string().min(1).max(6000).optional(),
        action_steps: z.array(z.string().min(1).max(2000)).max(30).optional(),
        // A client holding a tool list from before 0.1.58 does not know this input and sends it as its
        // JSON text ("[1,2]"), which the array would refuse. Read that text as the array it spells.
        completed_steps: z
          .preprocess(
            (v) => {
              if (typeof v !== "string") return v;
              try {
                return JSON.parse(v);
              } catch {
                return v;
              }
            },
            z.array(z.number().int().min(1).max(30)).max(30),
          )
          .optional()
          .describe("The numbers (1 = first) of the action steps that are done, as the whole list: [] marks none done. Leave it out to keep them; when action_steps changes, a done step whose words are unchanged stays done."),
        parent: z.string().regex(INTENTION_ID).nullable().optional(),
        state: z.enum(INTENTION_STATES).optional(),
        reason: z.string().max(2000).optional().describe("Why it changes, kept with the version."),
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      requireTier(person, "write");
      const map = intentionsById();
      const live = map.get(a.id);
      if (!live) throw new ToolRefusal("not_found", `${a.id} is not an intention this connector holds.`);
      if (live.body.steward.person_id !== person.id) throw new ToolRefusal("forbidden", `Only its steward, ${live.body.steward.name}, revises ${a.id}.`);
      const version = revisionsOf(a.id, ledger.all()).length;
      if (a.expected_version !== undefined && a.expected_version !== version) {
        throw new ToolRefusal("stale_version", `${a.id} is at version ${version}, not ${a.expected_version}. Read it again with read_intention.`, { version });
      }
      const next: IntentionContent = {
        label: a.label ?? live.body.label,
        desired_outcome: a.desired_outcome ?? live.body.desired_outcome,
        current_reality: a.current_reality ?? live.body.current_reality,
        action_steps: a.action_steps ?? live.body.action_steps,
        completed_steps: a.completed_steps
          ? [...new Set<number>(a.completed_steps)].sort((x, y) => x - y)
          : a.action_steps
            ? carriedCompletedSteps(contentOf(live.body), a.action_steps)
            : (live.body.completed_steps ?? []),
        parent: a.parent === undefined ? live.body.parent : a.parent,
        state: a.state ?? live.body.state,
      };
      const stepsWhy = completedStepsRefusal(next.completed_steps ?? [], next.action_steps.length);
      if (stepsWhy) throw new ToolRefusal("invalid_steps", stepsWhy, { action_steps: next.action_steps.length });
      if (next.parent && next.parent !== live.body.parent) {
        const why = parentRefusal(a.id, next.parent, map);
        if (why) throw new ToolRefusal("invalid_parent", why);
      }
      const changed = changedFields(contentOf(live.body), next);
      if (!changed.length) return { ...intentionOut(live), note: "Nothing differs from the current version, so nothing was written." };
      const at = new Date().toISOString();
      const body: IntentionBody = {
        ...live.body,
        ...next,
        chart: conformingChart(a.id, next, at, live.created_at, map, live.body.steward),
        ...(a.reason ? { revision_reason: a.reason } : {}),
      };
      if (!a.reason) delete body.revision_reason;
      ledger.append({
        id: newRecordId("intention"),
        kind: "intention",
        created_at: at,
        actor: actorOf(person, auth),
        refs: [],
        evidence_refs: [],
        supersedes: a.id,
        body: body as unknown as Record<string, unknown>,
      });
      return intentionOut(intentionsById().get(a.id)!);
    }),
  );


  server.registerTool(
    "append_observation",
    {
      title: "Record an observation",
      description:
        "Record what was observed (or hypothesised, desired, imagined) about a source, in your name, with its claim category and the circle it concerns. Fiction and desired futures stay labelled as such. To comment on a Chronicle episode at a moment of its media, use comment_on_episode.",
      inputSchema: {
        text: z.string().min(1).max(20000),
        claim_category: claim,
        refs,
        evidence_refs: refs,
        circle: circle.optional(),
        domain: z.enum(DOMAINS).optional(),
        consent_boundary: z.string().max(1000).optional().describe("Who may see or use this, when it matters."),
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const record = append("observation", person, auth, {
        claim_category: a.claim_category,
        circle: a.circle,
        domain: a.domain,
        consent_boundary: a.consent_boundary,
        refs: a.refs,
        evidence_refs: a.evidence_refs,
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key,
        body: { text: a.text },
      });
      // A comment a Space publishes this way (./comments.ts) follows comment_on_episode's circle rule (jgwill/Miadi#1093).
      if (!isComment(record)) return record;
      const address = record.refs.map(parseChronicleAddress).find((x) => x !== null);
      if (!address) return record;
      const head = address.folder ?? String(address.number);
      await sayInRootCircle(person, auth, record, {
        route: encodeURIComponent(head),
        ref: address.folder ? `chronicle:${address.folder}` : `miadi-chronicle://${address.number}`,
        label: address.number === null ? head : `Episode ${address.number}`,
      });
      return all().find((r) => r.id === record.id) ?? record;
    }),
  );

  server.registerTool(
    "comment_on_episode",
    {
      title: "Publish a comment on an episode",
      description:
        "Publishes a comment on one Chronicle episode, in your name: what you say about it, optionally at a position of one of its media files. It is read by every person signed in to Miadi who may open the episode, on the episode's page and with list_episode_comments. When you sit in the episode's Root Circle, it is also said there as a turn, in your name, and the circle's members see it on their arrival wall. Nothing is kept that is not published: a call either publishes the comment or refuses and writes nothing. Publish only on the person's own request to publish at Miadi.",
      inputSchema: {
        episode: z.string().min(1).describe("miadi-chronicle://<n>, an episode number or its folder. Every written form names the same episode."),
        text: z.string().min(1).max(20000),
        media: z.string().max(500).optional().describe("The media file the comment is about, by its path inside the episode as get_evidence lists it (audio/…mp3). Leave it out for a comment on the whole episode."),
        at_seconds: z.number().min(0).optional().describe("The position in that media file, in seconds."),
        until_seconds: z.number().min(0).optional().describe("The end of the span, when the comment is about more than a moment."),
        claim_category: claim.optional().describe("observed (the default), hypothesis, desired_future, fiction or verified_implementation."),
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const ep = await episodeFor(person, a.episode);
      let media: string | null = null;
      if (a.media !== undefined) {
        const named = String(a.media).trim();
        checkRelativePath(named);
        const found = ep.media.filter((path) => sameMedia(path, named));
        if (found.length !== 1) {
          throw new ToolRefusal(
            "invalid_path",
            found.length ? `${named} names ${found.length} media files of ${ep.label}. Give the whole path of one.` : `${named} is not a media file of ${ep.label}.`,
            { media: ep.media },
          );
        }
        media = found[0]!;
      }
      const seconds = (v: unknown) => (typeof v === "number" ? Math.round(v * 1000) / 1000 : null);
      const at = seconds(a.at_seconds);
      const until = seconds(a.until_seconds);
      if (at !== null && !media) throw new ToolRefusal("invalid_position", "A position is a moment of one media file: name the file in media. A comment on the whole episode has neither.", { media: ep.media });
      if (until !== null && (at === null || until <= at)) throw new ToolRefusal("invalid_position", "until_seconds ends a span that at_seconds starts, and is greater than it.");
      const repeated = Boolean(priorOf("observation", person, a.idempotency_key));
      const record = append("observation", person, auth, {
        claim_category: a.claim_category ?? "observed",
        refs: [ep.ref],
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key,
        body: { text: a.text, anchor: { episode: { folder: ep.folder, number: ep.number }, media, at_seconds: at, until_seconds: until } },
      });
      const circle_turn = await sayInRootCircle(person, auth, record, ep);
      const stored = all().find((r) => r.id === record.id) ?? record;
      return {
        published: true,
        ...(repeated ? { repeated: true, note: "This key was already published. This is that comment; nothing new was written." } : {}),
        record: stored,
        comment: commentOf(stored),
        shows_at: ep.page,
        readable_by: COMMENT_READERS,
        circle_turn,
      };
    }),
  );

  // An episode's circles, a circle's ceremonies, a ceremony's turns, replies and diary, and contributing to one (jgwill/Miadi#1232, ./ceremonies.ts).
  registerCeremonyTools(server, {
    config,
    miadi,
    wrap,
    who: (extra) => who(extra),
    requireContribute,
    refuse: (code, message, detail) => new ToolRefusal(code, message, detail),
    clientOf: (auth) => {
      const { client_id, client_name } = actorOf(auth.extra?.person as MiadiPerson, auth);
      return { client_id, ...(client_name ? { client_name } : {}) };
    },
    checkedEpisodeRef,
    annotations: { read: READ, write: WRITE },
  });

  server.registerTool(
    "open_inquiry",
    {
      title: "Open an inquiry",
      description: "Record an open question for a circle to carry, with the sources it rests on. It stays open until a later record answers it.",
      inputSchema: { question: z.string().min(1).max(5000), refs, circle: circle.optional(), episode: z.string().optional(), ...base },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      return append("inquiry", person, auth, {
        circle: a.circle,
        refs: a.episode ? [...a.refs, `miadi-chronicle://${String(a.episode).replace(/^miadi-chronicle:(\/\/)?/, "")}`] : a.refs,
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key,
        state: "pending",
        body: { question: a.question },
      });
    }),
  );

  server.registerTool(
    "link_records",
    {
      title: "Relate two references",
      description:
        "Record a relation between two references (a review and an episode, a session and an issue, a beat and a source), with the relation's name and why. " +
        "To share a record you made (an inquiry, a handoff, a proposal) with a talking circle or one person, link from the record's id to miadi-circle:<circle id> or the person's id with the relation shared_with: its members, or that person, then read it on the record's page and in My Research. The relation share_withdrawn, from the same record to the same reader, ends the share. Only a record's author shares it.",
      inputSchema: { from: z.string().min(1), to: z.string().min(1), relation: z.string().min(1).max(80), note: z.string().max(2000).optional(), ...base },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      if (isShareRelation(a.relation)) {
        const shared = all().find((r) => r.id === a.from);
        if (!shared) throw new ToolRefusal("not_found", `No record with the id ${a.from}: a share links from a record's id.`);
        if (shared.actor.person_id !== person.id) throw new ToolRefusal("forbidden", "Only a record's author shares it, or withdraws a share; this record was made by someone else.");
        if (!shareTarget(a.to)) throw new ToolRefusal("invalid_ref", "A share reaches a talking circle (miadi-circle:<circle id>) or one person (their node id).");
      }
      return append("link", person, auth, {
        refs: [a.from, a.to],
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key,
        body: { from: a.from, to: a.to, relation: a.relation, note: a.note },
      });
    }),
  );

  server.registerTool(
    "propose_narrative_beat",
    {
      title: "Propose a candidate narrative beat",
      description:
        "A candidate beat for the author to consider: a witnessed moment (observed) or an imagined one (desired_future, fiction), with the source it comes from. The author chooses whether it enters a chapter or song.",
      inputSchema: {
        title: z.string().min(1).max(200),
        text: z.string().min(1).max(10000),
        claim_category: z.enum(["observed", "desired_future", "fiction"]),
        source_refs: refs,
        episode: z.string().optional(),
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      return append("observation", person, auth, {
        circle: "story",
        claim_category: a.claim_category,
        refs: a.episode ? [...a.source_refs, `miadi-chronicle://${String(a.episode).replace(/^miadi-chronicle:(\/\/)?/, "")}`] : a.source_refs,
        evidence_refs: a.source_refs,
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key,
        state: "pending",
        body: { narrative_beat: true, title: a.title, text: a.text, author_choice: "pending" },
      });
    }),
  );

  server.registerTool(
    "record_evaluation",
    {
      title: "Record an assessment",
      description:
        "An assessment of a subject (a review version, a session, a contribution): operational (did it work, with measured evidence) or creator_experience (did it help the author create, understand, relate, continue). The two are never merged.",
      inputSchema: {
        subject_ref: z.string().min(1),
        assessment: z.enum(["operational", "creator_experience"]),
        verdict: z.string().min(1).max(200),
        notes: z.string().max(10000).optional(),
        evidence_refs: refs,
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      return append("observation", person, auth, {
        circle: "evaluation",
        claim_category: a.assessment === "operational" && a.evidence_refs.length ? "verified_implementation" : "observed",
        refs: [a.subject_ref],
        evidence_refs: a.evidence_refs,
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key,
        body: { assessment: a.assessment, verdict: a.verdict, notes: a.notes },
      });
    }),
  );

  server.registerTool(
    "register_source_intent",
    {
      title: "Register a pending source",
      description:
        "Register a screenwalk or video as a pending source with its intention and readiness, without generating any review. One per video and purpose: registering again returns the first. Its title, description and boundaries go to generation when a review is approved. Withhold only when a person is on the record without a release: filmed, or their own voice, words or screens shown. A person mentioned, by name or as a kind of user, holds nothing back, so a spoken name is never a reason to withhold.",
      inputSchema: {
        video: z.string().min(1).describe("YouTube URL or video id."),
        intention: z.string().min(1).max(4000),
        readiness: z.enum(["uploading", "released_for_review", "withheld"]).describe("withheld only for a person on the record without a release, never because a name is mentioned."),
        purpose: z.string().max(120).default("screenwalk_review"),
        title: z.string().max(200).optional().describe("What a viewer reads: the review takes this title."),
        description: z.string().max(8000).optional().describe("What the person wrote under the video, including what has not happened."),
        boundaries: z.string().max(3000).optional().describe("What the review may not conclude from the video."),
        refs,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const video = videoIdOf(a.video);
      if (!video) throw new ToolRefusal("invalid_ref", "Give a YouTube URL or an 11-character video id.");
      if (a.readiness === "released_for_review") {
        // A person named in this video decides its release, so a request to them is not stepped around (jgwill/Miadi#925).
        const asked = all().find(r => r.kind === "participant_consent_request" && r.body.video_id === video && (r.approval_state === "awaiting_approval" || r.approval_state === "declined"));
        if (asked) throw new ToolRefusal("consent_required", `${String(asked.body.decider_name)} decides this release (${asked.id}): ${asked.approval_state === "declined" ? "they said not yet" : "they have not answered"}.`);
      }
      const prior = all().find(r => r.kind === "source_intent" && r.actor.person_id === person.id && r.idempotency_key === `${video}:${a.purpose}`);
      if (prior && prior.body.readiness !== a.readiness) {
        // Release/withdrawal is an explicit source-owner contribution, not processing authority.
        const transition: ConnectorRecord = {
          id: newRecordId("source_intent"), kind: "source_intent", created_at: new Date().toISOString(), actor: actorOf(person, auth), supersedes: prior.id,
          refs: prior.refs, evidence_refs: [], state: a.readiness === "released_for_review" ? "ready" : a.readiness === "withheld" ? "blocked" : "pending",
          body: { ...prior.body, readiness: a.readiness, source_readiness_transition: true },
        };
        ledger.appendDurable(transition);
        return all().find(r => r.id === prior.id);
      }
      return append("source_intent", person, auth, {
        circle: "continuity",
        refs: [...a.refs, `https://youtu.be/${video}`],
        intention: a.intention,
        idempotency_key: `${video}:${a.purpose}`,
        state: a.readiness === "released_for_review" ? "ready" : a.readiness === "withheld" ? "blocked" : "pending",
        body: { video_id: video, supplied: a.video, readiness: a.readiness, purpose: a.purpose, ...(a.title ? { title: a.title } : {}), ...(a.description ? { description: a.description } : {}), ...(a.boundaries ? { boundaries: a.boundaries } : {}) },
      });
    }),
  );

  server.registerTool(
    "record_handoff",
    {
      title: "Hand work to a circle",
      description:
        "Record a durable handoff: which circle hands what to which circle, the contribution wanted, the evidence, and the next action. One accountable circle per handoff; no terminal is opened by it.",
      inputSchema: {
        source_ref: z.string().min(1),
        from_circle: circle,
        to_circle: circle,
        desired_contribution: z.string().min(1).max(4000),
        next_action: z.string().min(1).max(1000),
        evidence_refs: refs,
        refs,
        state: z.enum(HANDOFF_STATES).default("pending"),
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      return append("handoff", person, auth, {
        from_circle: a.from_circle,
        to_circle: a.to_circle,
        circle: a.to_circle,
        refs: [a.source_ref, ...a.refs],
        evidence_refs: a.evidence_refs,
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key,
        state: a.state,
        next_action: a.next_action,
        body: { desired_contribution: a.desired_contribution },
      });
    }),
  );

  server.registerTool(
    "update_handoff",
    {
      title: "Move a handoff or inquiry on",
      description:
        "Change the state of a handoff, inquiry, source intent or beat (accepted → in_progress → completed, or blocked, withdrawn), with a note and, on completion, the receipt: what was delivered and where.",
      inputSchema: {
        record_id: z.string().min(1),
        state: z.enum(HANDOFF_STATES),
        note: z.string().max(4000).optional(),
        next_action: z.string().max(1000).optional(),
        completion_receipt: z.record(z.string(), z.unknown()).optional(),
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const target = all().find((r) => r.id === a.record_id);
      if (!target) return { state: "not_found", record_id: a.record_id };
      if (!["handoff", "inquiry", "source_intent", "observation", "work_proposal"].includes(target.kind)) {
        throw new ToolRefusal("not_updatable", `A ${target.kind} changes through its approval, not here.`);
      }
      if (target.actor.person_id !== person.id && person.api_tier !== "write") {
        throw new ToolRefusal("forbidden", "Only the person who made this record, or someone with Miadi's write tier, moves it on.");
      }
      if (isApprovable(target) && a.completion_receipt) {
        throw new ToolRefusal("not_updatable", "A request's receipt comes from its decision, not from update_handoff.");
      }
      append(target.kind, person, auth, {
        supersedes: target.id,
        refs: target.refs,
        state: a.state,
        next_action: a.next_action,
        completion_receipt: a.completion_receipt,
        body: { update: true, note: a.note },
      });
      return records().find((r) => r.id === target.id);
    }),
  );

  server.registerTool(
    "propose_work",
    {
      title: "Propose work to a circle",
      description: "Propose a bounded piece of work: what should exist when it is done, the circle accountable, the sources. Nothing starts until a person decides. Approving it starts the work as a factory run, with any changes the person writes; the person may instead send it back for revision with instructions (approval_state revision_requested, instructions in completion_receipt): then revise it in place with revise_pending_request (same id). To change a proposal still awaiting a decision, revise it the same way rather than proposing again.",
      inputSchema: {
        title: z.string().min(1).max(200),
        desired_outcome: z.string().min(1).max(6000),
        circle,
        refs,
        primary_issue: primaryIssue,
        repo: z.string().max(120).optional(),
        delivery: deliveryField,
        person_words: personWordsField,
        capabilities: capabilitiesInput.optional(),
        account: accountField,
        intention_id: intentionField,
        ...launchModelFields,
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const intentionId = intentionForMission(a.intention_id, "work_proposal", person, a.idempotency_key);
      // A proposal starts as a run does: on its requester's default, else Claude Code, and nothing stands in (jgwill/Miadi#943).
      const resolution = resolveProvider(undefined, discoverProviders(ctx.providersProbe), policyOf(person.id).default_provider);
      if (resolution.state !== "ok") return { state: resolution.state, message: resolution.message, available: resolution.available, note: "Nothing was recorded; the proposal is unstarted." };
      const plan = modelPlan(resolution.provider.id, a.model, modelConfig().permitted, a.model_floor);
      if ("refusal" in plan) throw new ToolRefusal(plan.refusal.code, plan.refusal.message, { permitted: plan.refusal.permitted });
      const capabilities = a.capabilities?.length ? declareCapabilities(a.capabilities) : undefined;
      const place = await missionAccount(person, a.account, undefined);
      const r = append("work_proposal", person, auth, {
        circle: a.circle,
        refs: withPrimary(a.refs, a.primary_issue),
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key,
        state: "pending",
        approval_state: "awaiting_approval",
        body: {
          title: a.title,
          desired_outcome: a.desired_outcome,
          repo: a.repo,
          ...place.fields,
          resolved_provider: resolution.provider.id,
          ...(intentionId ? { intention_id: intentionId } : {}),
          ...plan.fields,
          ...(a.task_type ? { task_type: a.task_type } : {}),
          ...(a.criticality ? { criticality: a.criticality } : {}),
          ...(a.primary_issue ? { primary_issue: a.primary_issue } : {}),
          ...(a.delivery ? { delivery: a.delivery } : {}),
          ...(a.person_words ? { person_words: a.person_words } : {}),
          ...(capabilities ? { capabilities } : {}),
        },
      });
      return { ...r, runs_in: place.runs_in, approval_url: approvalUrl(r.id), draft_review: await draftReviewOf(r) };
    }),
  );

  server.registerTool(
    "prepare_calendar_event",
    {
      title: "Draft a calendar event",
      description: "Draft a meeting (title, time, attendees, agenda) and return it with an .ics text. Nothing is put on anyone's calendar: a person adds it.",
      inputSchema: {
        title: z.string().min(1).max(200),
        start: z.string().describe("ISO 8601 date-time with offset."),
        end: z.string().optional(),
        attendees: z.array(z.string()).max(30).default([]),
        agenda: z.string().max(6000).optional(),
        refs,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const start = new Date(a.start);
      if (Number.isNaN(start.getTime())) throw new ToolRefusal("invalid_time", "start must be an ISO 8601 date-time.");
      const end = a.end ? new Date(a.end) : new Date(start.getTime() + 3600_000);
      const r = append("calendar_event_draft", person, auth, {
        refs: a.refs,
        approval_state: "not_required",
        body: { title: a.title, start: start.toISOString(), end: end.toISOString(), attendees: a.attendees, agenda: a.agenda },
      });
      return { ...r, ics: ics(r.id, a.title, start, end, a.agenda ?? "", a.attendees) };
    }),
  );

  server.registerTool(
    "propose_session_completion",
    {
      title: "Propose how a session ends",
      description:
        "Propose an ending for an agent session (exit, complete_then_exit, record_only) with the reason and evidence. A person decides it on the approval page; the decision is recorded, and no pane is closed by the connector.",
      inputSchema: {
        session_id: z.string().min(8),
        ending: z.enum(["exit", "complete_then_exit", "record_only"]),
        reason: z.string().min(1).max(4000),
        mission: z
          .string()
          .regex(/^(run_request|work_proposal):[\w-]+$/)
          .optional()
          .describe("The mission this ending closes, by record id. Only an approved exit or complete_then_exit that names the mission here closes it in mission_status (jgwill/Miadi#913)."),
        evidence_refs: refs,
        result: z
          .object({
            summary: z.string().max(4000).optional().describe("What was achieved, in the agent's words. Default: the reason."),
            outputs: z
              .array(
                z.object({
                  ref: z.string().min(1).max(500).describe("A commit or file URL on GitHub, owner/repo#n, miadi-review:<uuid>, miadi-chronicle://<n>/<path>, a record id or a URL."),
                  label: z.string().max(200).optional(),
                  git_sha: z.string().regex(/^[0-9a-f]{7,40}$/).optional().describe("The commit sha, or the file's git blob sha, as submitted: a later change shows as changed_since_submission."),
                }),
              )
              .max(30)
              .optional(),
            tests: z
              .object({
                command: z.string().max(300).optional(),
                passed: z.number().int().min(0).optional(),
                failed: z.number().int().min(0).optional(),
                skipped: z.number().int().min(0).optional(),
                note: z.string().max(1000).optional(),
              })
              .optional(),
            blockers: z.array(z.string().min(1).max(500)).max(20).optional(),
          })
          .optional()
          .describe("The mission's result as its agent returns it (jgwill/Miadi#921): mission_status and get_run_result read it back by the mission id. It is the agent's claim; outputs are checked when read."),
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const id = a.session_id.replace(/^session:/, "");
      const startedAt = new Date().toISOString();
      // The capabilities its commits changed, read from the commits themselves and set against what the mission declared (jgwill/Miadi#993).
      // A submission already waiting is handed back unchanged by append, so it is not read a second time.
      const idempotencyKey = a.mission ? `${id}:${a.ending}:${a.mission}` : `${id}:${a.ending}`;
      const waiting = all().some((x) => x.kind === "session_completion_proposal" && x.idempotency_key === idempotencyKey && x.actor.person_id === person.id && (x.approval_state === undefined || x.approval_state === "awaiting_approval" || x.approval_state === "not_required"));
      const named = [...(a.result?.outputs ?? []), ...(a.evidence_refs ?? []).map((ref: string) => ({ ref }))];
      let changedCapabilities: Awaited<ReturnType<typeof readChangedCapabilities>>;
      if (!waiting && named.length) {
        try {
          const mission = a.mission ? all().find((x) => x.id === a.mission) : undefined;
          // Holdings are filed only for a result read as verified by the rule a mission's result is read by: an approved
          // mission, a submission that names it from a session it is bound to, made with the write tier (#922 R3, R4).
          const bound = new Set<string>(mission ? receiptsForRecord(receipts(), mission.id).flatMap((x) => (x.session_id ? [x.session_id] : [])) : []);
          if (mission && !bound.size) for (const ref of mission.refs) if (/^session:[0-9a-f-]{36}$/.test(ref)) bound.add(ref.slice(8));
          const association = associationOf({ names: Boolean(mission), sessionId: id, boundSessions: bound, writeTier: person.id === "system:writer" || person.api_tier === "write" });
          const REASON: Record<string, string> = {
            no_binding: "the mission has no bound session to compare this one with",
            not_bound_session: "this session is not one the mission is bound to",
            submitter_below_write_tier: "the submission was made below Miadi's write tier",
          };
          const filing = !mission
            ? { allowed: false, reason: a.mission ? "the mission this completion names is not in the ledger" : "the completion names no mission" }
            : mission.approval_state !== "approved"
              ? { allowed: false, reason: `the mission is ${(mission.approval_state ?? "undecided").replace(/_/g, " ")}, not approved` }
              : association.association !== "verified"
                ? { allowed: false, reason: REASON[association.code ?? ""] ?? "the submission is not verified as the mission's result" }
                : { allowed: true };
          changedCapabilities = await readChangedCapabilities({ outputs: named, sessionId: id, ...(mission ? { mission } : {}), ...(a.mission ? { missionId: a.mission } : {}), filing, clones: ctx.clones ?? clonesFromEnv() });
        } catch {
          // A registry or a clone that cannot answer never refuses the ending: it is stored without the reading.
          changedCapabilities = undefined;
        }
      }
      const r = append("session_completion_proposal", person, auth, {
        circle: "continuity",
        refs: a.mission ? [`session:${id}`, a.mission] : [`session:${id}`],
        evidence_refs: a.evidence_refs,
        approval_state: "awaiting_approval",
        idempotency_key: idempotencyKey,
        body: {
          session_id: id,
          ending: a.ending,
          reason: a.reason,
          ...(a.mission ? { mission: a.mission } : {}),
          ...(a.result ? { result: a.result } : {}),
          ...(changedCapabilities ? { changed_capabilities: changedCapabilities } : {}),
          // Set by the connector, never by the caller: a result is verified only when the write tier submits it (#922 R3).
          submitted_with_tier: person.api_tier ?? null,
        },
      });
      // The same session, ending and mission already awaiting a decision: it is handed back unchanged.
      const replayed = r.created_at < startedAt;
      const prior = r.body as Record<string, unknown>;
      const dropped = replayed
        ? [
            ...(prior.reason !== a.reason ? ["reason"] : []),
            ...(JSON.stringify(prior.result ?? null) !== JSON.stringify(a.result ?? null) ? ["result"] : []),
            ...(JSON.stringify(r.evidence_refs) !== JSON.stringify(a.evidence_refs ?? []) ? ["evidence_refs"] : []),
          ]
        : [];
      return {
        ...r,
        approval_url: approvalUrl(r.id),
        ...(replayed
          ? {
              replayed: true,
              ...(dropped.length ? { not_recorded: dropped } : {}),
              note: dropped.length
                ? `An ending for this session, ending and mission already awaits a decision; it stands as first submitted, and this call's ${dropped.join(", ")} were not recorded. Ask the person to decline it, then submit again.`
                : "An ending for this session, ending and mission already awaits a decision; it is returned unchanged and nothing new was recorded.",
            }
          : {}),
        ...(a.mission ? { read_back: `mission_status with ${a.mission}` } : {}),
      };
    }),
  );

  // ── requests: recorded, approved by a person on the approval page, then run ──

  server.registerTool(
    "request_screenwalk_reading",
    {
      title: "Release a source for a bounded research reading",
      description: "One approved run archives the released source transcript before generating V1, an academic survey and a labelled reflective reading. It stops at the exact candidate's editorial gate. No paid fallback, public release, Deep Diver or Chronicle is included. A host runtime adapter must be configured; unavailable providers are reported as blockers.",
      inputSchema: { scope: readingScope, companion: suppliedDialogue.optional(), ...base },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const scope = readingScope.parse(a.scope);
      const source = all().find(r => r.id === scope.source_intent);
      if (!source || source.kind !== "source_intent" || source.actor.person_id !== person.id || source.state !== "ready" || source.body.readiness !== "released_for_review") throw new ToolRefusal("source_not_released", "The source owner must explicitly register this source as released_for_review before requesting processing.");
      const video = canonicalVideo(String(source.body.video_id));
      const id = workflowId(person.id, video, scope.revision_of);
      if (scope.revision_of) {
        const prior = ledger.all().find(r => r.kind === "observation" && (r.body.reading as any)?.workflow_id === scope.revision_of && (r.body.reading as any)?.stage === "registration");
        const priorRequest = all().find(r => r.kind === "run_request" && r.body.workflow_id === scope.revision_of && r.actor.person_id === person.id && r.approval_state === "approved" && (r.body.reading as any)?.source_intent === scope.source_intent);
        if ((!prior && !priorRequest) || (prior && (prior.actor.person_id !== person.id || (prior.body.reading as any)?.video_id !== video))) throw new ToolRefusal("invalid_revision", "A revision must name your prior workflow for the same video.");
      }
      const existing = all().find(r => r.kind === "run_request" && r.actor.person_id === person.id && r.body.workflow_id === id);
      if (existing) return { ...redact(existing), workflow_id: id, approval_url: approvalUrl(existing.id), replayed: true, note: "This video's bounded request already exists; read or resume it. The new scope was not substituted." };
      const resolution = resolveProvider(undefined, discoverProviders(ctx.providersProbe), policyOf(person.id).default_provider);
      if (resolution.state !== "ok") return { state: resolution.state, note: "No runtime provider was verified; nothing was queued." };
      const r = append("run_request", person, auth, {
        circle: "engineering", refs: [source.id, `https://youtu.be/${video}`], intention: a.intention,
        idempotency_key: id, approval_state: "awaiting_approval", state: "pending",
        body: { task: readingTask(scope), reading: scope, ...(a.companion ? { reading_companion: a.companion } : {}), session: `reading-${id.slice(8)}`, workflow_id: id, resolved_provider: resolution.provider.id, ...routedOn(resolution.provider.id) },
      });
      return { ...r, workflow_id: id, approval_url: approvalUrl(r.id), gates: ["editorial_public_import", "deep_diver", "chronicle", "cultural_reuse"] };
    }),
  );

  server.registerTool(
    "request_reading_import",
    {
      title: "Approve the exact staged reading for public import",
      description: "Request a separate editorial decision for one candidate hash and its exact base. Import is a public release; it refuses legacy unconditional writes. Does not authorize Deep Diver, Chronicle or further reuse.",
      inputSchema: { workflow_id: z.string().regex(/^reading:[a-f\d]{32}$/), sha256: z.string().regex(/^[a-f\d]{64}$/), expected_version: z.number().int().min(0), expected_sha256: z.string().regex(/^[a-f\d]{64}$/), public_release: z.literal(true), ...base },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      // Read from the existing ledger, without constructing a second workflow store.
      const candidates = ledger.all().filter(r => r.kind === "observation" && (r.body.reading as any)?.workflow_id === a.workflow_id && (r.body.reading as any)?.stage === "v3" && (r.body.reading as any)?.status === "completed");
      const candidate = (candidates[0]?.body.reading as any)?.artifact;
      if (!candidate || candidates[0].actor.person_id !== person.id || candidate.sha256 !== a.sha256 || candidate.expected_version !== a.expected_version || candidate.expected_sha256 !== a.expected_sha256) throw new ToolRefusal("candidate_mismatch", "Read this person's staged candidate and request its exact hash and base.");
      const resolution = resolveProvider(undefined, discoverProviders(ctx.providersProbe), policyOf(person.id).default_provider);
      if (resolution.state !== "ok") return { state: resolution.state, note: "No runtime provider was verified; nothing was queued." };
      const r = append("run_request", person, auth, { circle: "story", refs: [a.workflow_id], intention: a.intention, idempotency_key: `${a.workflow_id}:import:${a.sha256}`, state: "pending", approval_state: "awaiting_approval", body: { resolved_provider: resolution.provider.id, ...routedOn(resolution.provider.id), task: "Run node packages/connector/scripts/reading.mjs import <this-run-request-id>. Only import the exact typed reading_import candidate after the service proves atomic CAS and durable idempotency; read it back exactly. Stop on any mismatch. No Deep Diver or Chronicle.", reading_import: { workflow_id: a.workflow_id, sha256: a.sha256, expected_version: a.expected_version, expected_sha256: a.expected_sha256, public_release: true }, reading_preview: { markdown: candidate.markdown, diffs: candidate.diffs, manifest: candidate.manifest } } });
      return { ...r, approval_url: approvalUrl(r.id), candidate: { sha256: candidate.sha256, bytes: candidate.bytes, diff: candidate.diffs, manifest: candidate.manifest } };
    }),
  );

  server.registerTool(
    "request_authorized_run",
    {
      title: "Request a bounded agent run",
      description:
        "Ask for an agent session to do one bounded task. The request waits for a person with Miadi's write tier to approve it on the returned approval_url; once approved, a brief is queued for the factory intake, which opens or reaches the session within minutes. Read it back with get_run_result. This is for a new mission only: to change a request that still awaits a decision, call revise_pending_request with its id, so the person keeps one card to decide.",
      inputSchema: {
        task: z.string().min(1).max(12000).describe("What the session does and what it returns. State the result that will exist rather than the mechanism, unless the person asked for the mechanism."),
        circle,
        refs,
        primary_issue: primaryIssue,
        delivery: deliveryField,
        person_words: personWordsField,
        capabilities: capabilitiesInput.optional(),
        session: z.string().regex(/^[A-Za-z0-9._-]{3,80}$/).optional().describe("An existing tmux session to hand it to, or a name for a new one."),
        account: accountField,
        cwd: z.string().max(300).optional().describe("Working folder for a new session (default: the factory runner's defaultCwd on the host)."),
        provider: z
          .enum(["codex", "pi", "copilot", "claude"])
          .optional()
          .describe(
            "The provider the run should launch with, verified installed on the connector host. Leave it out for Claude Code, the default. Name another only when the person asked for that provider for this mission. Codex runs only when the person also chooses Codex for this mission on the approval page (or their own policy allows it): naming it here does not choose it for them (jgwill/Miadi#926). Unknown or unavailable leaves the mission unstarted, and nothing falls back to another provider.",
          ),
        ...launchModelFields,
        steering: z
          .object({
            max_attempts: z.number().int().min(1).max(20).describe("How many authorized follow-up steers this approval covers."),
            expires_at: z.string().optional().describe("ISO time after which no steer runs under this grant."),
            pane: z.string().regex(/^\d+\.\d+$/).optional().describe("The pane the seat lives in (window.pane); default the session's first pane."),
          })
          .optional()
          .describe("The steering grant the approver covers with this run: bounded follow-ups to the same session through request_session_steer."),
        intention_id: intentionField,
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const intentionId = intentionForMission(a.intention_id, "run_request", person, a.idempotency_key);
      const found = discoverProviders(ctx.providersProbe);
      const policy = policyOf(person.id);
      const resolution = resolveProvider(a.provider, found, policy.default_provider);
      if (resolution.state === "provider_unknown") throw new ToolRefusal("invalid_request", resolution.message, { available: resolution.available });
      if (resolution.state !== "ok") {
        return { state: resolution.state, message: resolution.message, available: resolution.available, note: "Nothing was recorded or queued; the mission is unstarted." };
      }
      const plan = modelPlan(resolution.provider.id, a.model, modelConfig().permitted, a.model_floor);
      if ("refusal" in plan) throw new ToolRefusal(plan.refusal.code, plan.refusal.message, { permitted: plan.refusal.permitted });
      const capabilities = a.capabilities?.length ? declareCapabilities(a.capabilities) : undefined;
      const place = await missionAccount(person, a.account, a.session);
      const r = append("run_request", person, auth, {
        circle: a.circle,
        refs: withPrimary(a.refs, a.primary_issue),
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key,
        approval_state: "awaiting_approval",
        state: "pending",
        body: {
          task: a.task,
          session: a.session,
          ...place.fields,
          cwd: a.cwd,
          provider: a.provider,
          resolved_provider: resolution.provider.id,
          ...(intentionId ? { intention_id: intentionId } : {}),
          ...plan.fields,
          ...(a.task_type ? { task_type: a.task_type } : {}),
          ...(a.criticality ? { criticality: a.criticality } : {}),
          ...(a.primary_issue ? { primary_issue: a.primary_issue } : {}),
          ...(a.delivery ? { delivery: a.delivery } : {}),
          ...(a.person_words ? { person_words: a.person_words } : {}),
          ...(capabilities ? { capabilities } : {}),
          ...(a.steering ? { steering: a.steering } : {}),
        },
      });
      const authorization = providerAuthorizationOf(all().find((x) => x.id === r.id) ?? r)!;
      return {
        ...r,
        draft_review: await draftReviewOf(r),
        runs_in: place.runs_in,
        provider: {
          requested: a.provider ?? null,
          resolved: resolution.provider.id,
          explicit: resolution.explicit,
          ...(!a.provider && policy.default_provider ? { default_source: policy.default_provider_source } : {}),
          version: resolution.provider.version,
          authorization: authorizationOut(authorization),
          // Known before anyone depends on it: whether a person can steer this run once it works (jgwill/Miadi#942).
          steering: steeringOf(resolution.provider.id, resolution.provider.version),
        },
        ...(resolution.provider.id === "claude"
          ? { model: { requested: a.model ?? null, chosen_by: a.model ? "request" : "jev_when_approved", permitted: modelConfig().permitted, ...(a.model_floor ? { floor: a.model_floor, met_by: modelsMeetingFloor(modelConfig(), a.model_floor) } : {}) } }
          : {}),
        approval_url: approvalUrl(r.id),
        ...(authorization.authorized
          ? {}
          : {
              // #926 review R4, RR5: a provider is revised to another one, never cleared; a service token cannot choose at all.
              next_action: isPersonId(person.id)
                ? `Tell ${person.name} that a Codex run needs their own choice on the approval page (${approvalUrl(r.id)}); approving alone, on the page or a card, will not run it. Do not choose for them. If they did not ask for Codex for this mission, revise the request with another provider (pi, copilot or claude).`
                : `A request made with a service token cannot run Codex: only a person chooses it, for a request of their own. Revise it with another provider (pi, copilot or claude).`,
            }),
      };
    }),
  );

  // ── one mission, many versions, one decision (jgwill/Miadi#919) ────────────

  const revisionOut = (r: ConnectorRecord) => {
    const live = all().find((x) => x.id === r.id) ?? r;
    return {
      request_id: live.id,
      version: versionOf(live),
      approval_url: approvalUrl(live.id),
      projection: requestProjection(live, { reviewBase: ctx.approval?.config.reviewUrl, factoryDir: ctx.factoryDir }),
    };
  };

  server.registerTool(
    "revise_pending_request",
    {
      title: "Revise a request that still awaits a decision",
      description:
        "Change an agent run or a work proposal that waits for a decision, or that its approver sent back for revision, without making a new request. The request keeps its id, its approval page and its one card; the new content becomes the next version and every earlier version stays readable with get_request_history. Pass the version you are revising as expected_version: a request revised or decided since then is refused. Give only the fields that change. A request already approved, queued or declined is not revised: a change after a decision is a new request or a steer. Call show_decisions afterwards so the person sees the one current card.",
      inputSchema: {
        request_id: z.string().min(1).describe("The request's id, run_request:<uuid> or work_proposal:<uuid>."),
        expected_version: z.number().int().min(1).describe("The version you read and are revising (projection.version, 1 for a request never revised)."),
        reason: z.string().min(1).max(2000).describe("Why it changes, in the person's words when they gave them."),
        changes: z
          .object({
            task: z.string().min(1).max(12000).optional().describe("Agent run: what the session does and returns."),
            title: z.string().min(1).max(200).optional().describe("Work proposal: its title."),
            desired_outcome: z.string().min(1).max(6000).optional().describe("Work proposal: what should exist when it is done."),
            repo: z.string().max(120).optional(),
            intention: z.string().max(2000).optional(),
            circle: circle.optional(),
            refs: z.array(z.string()).max(50).optional().describe("The whole new list of refs, replacing the old one."),
            primary_issue: primaryIssue,
            delivery: deliveryField,
            person_words: personWordsField,
            capabilities: capabilitiesInput.optional().describe("The whole new list of capabilities the mission reaches, replacing the old one; an empty list names none. Each address is checked as request_authorized_run checks it."),
            session: z.string().regex(/^[A-Za-z0-9._-]{3,80}$/).optional(),
            account: accountField.nullable().describe("The local account the mission runs in, as request_authorized_run takes it. null removes it, so the mission opens in its requester's own account."),
            cwd: z.string().max(300).optional(),
            provider: z.enum(["codex", "pi", "copilot", "claude"]).optional().describe("Verified installed on the connector host again, as request_authorized_run does."),
            model: z.string().regex(MODEL_NAME).nullable().optional().describe("The Claude Code model, as request_authorized_run takes it. null removes a model named earlier, so Jev chooses."),
            model_floor: z.string().regex(MODEL_NAME).nullable().optional().describe("The weakest Claude Code model the mission may run on, as request_authorized_run takes it. null removes it."),
            task_type: z.enum(TASK_TYPES).optional(),
            criticality: z.enum(CRITICALITIES).optional(),
            steering: z
              .object({ max_attempts: z.number().int().min(1).max(20), expires_at: z.string().optional(), pane: z.string().regex(/^\d+\.\d+$/).optional() })
              .optional(),
          })
          .describe("Only the fields that change."),
        idempotency_key: z.string().max(200).optional().describe("Repeat the same key to get the same revision back instead of a second one."),
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const raw = ledger.all();
      if (a.idempotency_key) {
        const prior = raw.find((r) => r.supersedes === a.request_id && r.revision && r.idempotency_key === a.idempotency_key && r.actor.person_id === person.id);
        if (prior) return { ...revisionOut({ ...prior, id: a.request_id }), revised: prior.revision, repeated: true };
      }
      const live = all().find((r) => r.id === a.request_id);
      const c = (a.changes ?? {}) as Record<string, any>;
      const body = { ...((live?.body ?? {}) as Record<string, unknown>) };
      let provider: Record<string, unknown> | undefined;
      if (live?.kind === "run_request") {
        for (const k of ["task", "session", "cwd"]) if (c[k] !== undefined) body[k] = c[k];
        if (c.steering !== undefined) body.steering = c.steering;
        if (c.provider !== undefined) {
          const resolution = resolveProvider(c.provider, discoverProviders(ctx.providersProbe));
          if (resolution.state === "provider_unknown") throw new ToolRefusal("invalid_request", resolution.message, { available: resolution.available });
          if (resolution.state !== "ok") return { state: resolution.state, message: resolution.message, available: resolution.available, note: "Nothing was recorded; the request stays at its version." };
          body.provider = c.provider;
          body.resolved_provider = resolution.provider.id;
          provider = { requested: c.provider, resolved: resolution.provider.id, explicit: resolution.explicit, version: resolution.provider.version, steering: steeringOf(resolution.provider.id, resolution.provider.version) };
        }
      } else if (live?.kind === "work_proposal") {
        if (c.provider !== undefined) throw new ToolRefusal("invalid_request", "A work proposal names no provider: it runs on its requester's default, else Claude Code. To run on another provider, make a run request. Nothing was recorded.");
        for (const k of ["title", "desired_outcome", "repo"]) if (c[k] !== undefined) body[k] = c[k];
      }
      let runsIn: Record<string, unknown> | undefined;
      if (live && c.account !== undefined) {
        if (!choosesAccount(live)) throw new ToolRefusal("invalid_request", "No account is chosen for this request: this job runs on the factory's own. Nothing was revised.");
        if (c.account === null) delete body.account;
        else {
          runsIn = (await missionAccount(person, c.account, live.kind === "run_request" ? (body.session as string | undefined) : undefined)).runs_in;
          body.account = c.account;
        }
      }
      if (live?.kind === "run_request" || live?.kind === "work_proposal") {
        for (const k of ["task_type", "criticality"]) if (c[k] !== undefined) body[k] = c[k];
        if (c.model !== undefined || c.provider !== undefined || c.model_floor !== undefined) {
          const floor = c.model_floor === undefined ? (body.model_floor as string | undefined) : c.model_floor;
          const plan = modelPlan((body.resolved_provider ?? body.provider ?? null) as string | null, c.model === undefined ? (body.model as string | undefined) : c.model, modelConfig().permitted, floor);
          if ("refusal" in plan) throw new ToolRefusal(plan.refusal.code, plan.refusal.message, { permitted: plan.refusal.permitted, ...(live ? revisionOut(live) : {}) });
          delete body.model;
          delete body.model_routing;
          delete body.model_floor;
          Object.assign(body, plan.fields);
        }
      }
      if (c.primary_issue !== undefined) body.primary_issue = c.primary_issue;
      for (const k of ["delivery", "person_words"]) if (c[k] !== undefined) body[k] = c[k];
      if (c.capabilities !== undefined && (live?.kind === "run_request" || live?.kind === "work_proposal")) {
        const declared = c.capabilities.length ? declareCapabilities(c.capabilities) : [];
        if (declared.length) body.capabilities = declared;
        else delete body.capabilities;
      }
      const nextRefs = withPrimary(c.refs ?? live?.refs ?? [], c.primary_issue ?? (body.primary_issue as string | undefined));
      let record: ConnectorRecord;
      try {
        record = revisionRecord(
          live,
          { intention: c.intention ?? live?.intention, circle: c.circle ?? live?.circle, refs: nextRefs, body },
          {
            id: newRecordId(live?.kind ?? "run_request"),
            person: { id: person.id, name: person.name, writer: person.api_tier === "write" },
            actor: actorOf(person, auth),
            expectedVersion: a.expected_version,
            reason: a.reason,
            beingDecided: isBeingDecided(a.request_id),
            idempotency_key: a.idempotency_key,
          },
        );
      } catch (error) {
        if (error instanceof RevisionRefused) {
          throw new ToolRefusal(error.code, error.message, { ...(error.detail ?? {}), ...(live ? revisionOut(live) : {}) });
        }
        throw error;
      }
      ledger.append(record);
      // A revision moves the version: a provider choice made for an earlier version no longer binds (jgwill/Miadi#926).
      const revisedAuthorization = providerAuthorizationOf(all().find((x) => x.id === (record.supersedes ?? record.id)));
      return {
        ...revisionOut(record.supersedes ? { ...record, id: record.supersedes } : record),
        draft_review: await draftReviewOf(all().find((x) => x.id === (record.supersedes ?? record.id)) ?? record),
        revised: record.revision,
        ...(provider ? { provider } : {}),
        ...(runsIn ? { runs_in: runsIn } : {}),
        ...(revisedAuthorization ? { provider_authorization: authorizationOut(revisedAuthorization) } : {}),
        note: `One request, one approval: its page and card now show version ${record.revision!.version}. Earlier versions stay readable with get_request_history.`,
      };
    }),
  );

  server.registerTool(
    "get_request_history",
    {
      title: "Every version of a request",
      description:
        "Every version of an agent run or work proposal, oldest first, with who changed it, when, why, which fields changed and each version's content hash, and the decisions taken on it. Earlier requests joined to it as its earlier versions (supersede_pending_requests) are included. A request retired that way names the request that stands.",
      inputSchema: { request_id: z.string().min(1) },
      annotations: READ,
    },
    wrap(async ({ request_id }: { request_id: string }, extra) => {
      const { person } = who(extra);
      const live = all().find((r) => r.id === request_id);
      if (!live || !isApprovable(live)) return { state: "not_found", request_id };
      if (person.api_tier !== "write" && live.actor.person_id !== person.id) {
        throw new ToolRefusal("forbidden", "A request's history is read by whoever asked and by people with Miadi's write tier.");
      }
      const raw = ledger.all();
      const versions = requestHistory(request_id, raw, all()).map((v) => {
        const content = v.content as { body?: Record<string, unknown>; refs?: string[]; intention?: string; circle?: string };
        const shownBody = redact({ ...live, body: (content.body ?? {}) as Record<string, unknown> }).body;
        return { ...v, content: { ...content, body: shownBody } };
      });
      const decisions = raw
        .filter((r) => r.supersedes && versions.some((v) => v.request_id === r.supersedes) && !r.revision && !r.lineage && r.completion_receipt)
        .map((r) => {
          const rc = r.completion_receipt as Record<string, any>;
          return { request_id: r.supersedes, at: rc.decided_at ?? r.created_at, decision: rc.decision, by: rc.decided_by?.name, version: rc.version, superseded_by: rc.superseded_by, instructions: rc.instructions, reason: rc.reason };
        });
      const receipt = (live.completion_receipt ?? {}) as Record<string, any>;
      return {
        request_id,
        version: versionOf(live),
        versions,
        decisions,
        ...(receipt.decision === "superseded" ? { superseded_by: receipt.superseded_by, note: `This request was retired as an earlier version of ${receipt.superseded_by}; read that one's history for every version.` } : {}),
        projection: requestProjection(live, { reviewBase: ctx.approval?.config.reviewUrl, factoryDir: ctx.factoryDir }),
      };
    }),
  );

  server.registerTool(
    "supersede_pending_requests",
    {
      title: "Join earlier requests to the one that stands",
      description:
        "For requests made before revise_pending_request existed, one new request per revision: name the request that stands and, by exact id, the earlier requests that are its earlier versions. Each named request must still await a decision and be asked by the same person; each is retired (it can no longer be approved, and its card and page say which request to decide instead) and becomes an earlier version of the standing request, readable with get_request_history. All are checked before anything is written. Never infer which requests are duplicates: retire only ids the person named or confirmed. A request already approved or queued is refused, never cancelled.",
      inputSchema: {
        request_id: z.string().min(1).describe("The request that stands, the one the person will decide."),
        supersede: z.array(z.string().min(1)).min(1).max(10).describe("The exact ids of the earlier requests it replaces."),
        reason: z.string().min(1).max(2000).describe("Why they are one mission, in the person's words when they gave them."),
      },
      annotations: WRITE,
    },
    wrap(async (a: { request_id: string; supersede: string[]; reason: string }, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      let out: ConnectorRecord[];
      try {
        out = supersedeRecords(all(), a.request_id, a.supersede, {
          person: { id: person.id, name: person.name, writer: person.api_tier === "write" },
          actor: actorOf(person, auth),
          reason: a.reason,
          beingDecided: isBeingDecided,
          newId: newRecordId,
        });
      } catch (error) {
        if (error instanceof RevisionRefused) throw new ToolRefusal(error.code, error.message, error.detail);
        throw error;
      }
      for (const r of out) ledger.append(r);
      return {
        ...revisionOut({ ...out[out.length - 1], id: a.request_id }),
        retired: a.supersede,
        note: "The standing request is now the one card to decide; the retired requests are its earlier versions (get_request_history).",
      };
    }),
  );

  // ── steering a running agent (jgwill/Miadi#893, #930, #942, #1306) ─────────

  const steeringPage = `${config.publicUrl}/steering`;
  const steerDeliveryOf = (rec: ConnectorRecord) => (ctx.steeringRuntime ? readSteerDelivery(ctx.steeringRuntime, rec) ?? undefined : undefined);
  const steerWasSent = (rec: ConnectorRecord) => {
    const receipt = rec.completion_receipt as Record<string, unknown> | undefined;
    return receipt?.typed === true || receipt?.forwarded === true;
  };

  /** Send one steer and write on its own record what came of it: an approved run's grant and a standing permission share this. */
  const sendSteer = async (o: {
    record: ConnectorRecord;
    person: MiadiPerson;
    grantRecord: ConnectorRecord;
    priorAttempts: number;
    binding?: { session: string; pane_id?: string; session_id?: string; provider?: string };
    /** The other local account its session runs in: it is reached through the host's door, typed at its prompt, because its inbox is not on this account (jgwill/Miadi#1282). */
    account: string | null;
    sameWords?: ConnectorRecord;
    standing?: boolean;
  }): Promise<{ stored: ConnectorRecord; delivered: boolean }> => {
    const r = o.record;
    let finishSend: () => void = () => {};
    steersInFlight.set(r.id, new Promise((resolve) => (finishSend = resolve)));
    try {
      const result = await steerSession(
        o.account
          ? { tmux: (ctx.accountTmux ?? accountTmux)(o.account), stateDir: config.stateDir, ...(ctx.steerSettleMs !== undefined ? { settleMs: ctx.steerSettleMs } : {}) }
          : { tmux: ctx.tmux!, stateDir: config.stateDir, ...(ctx.steeringRuntime ? { runtime: ctx.steeringRuntime } : {}), ...(ctx.steerSettleMs !== undefined ? { settleMs: ctx.steerSettleMs } : {}), ...(ctx.wakeRunner ? { wakeRunner: ctx.wakeRunner } : {}) },
        { record: r, grantRecord: o.grantRecord, priorAttempts: o.priorAttempts, ...(o.binding ? { binding: o.binding } : {}), ...(o.sameWords ? { sameInstructionSent: o.sameWords.id } : {}), ...(o.standing ? { standing: true } : {}) },
      );
      // A typed or forwarded steer is never "failed": failed is re-runnable, and that would send it twice (#922 R8).
      const delivered = result.typed || result.forwarded === true;
      ledger.append({
        id: newRecordId(r.kind),
        kind: r.kind,
        created_at: new Date().toISOString(),
        actor: r.actor,
        refs: r.refs,
        evidence_refs: [],
        supersedes: r.id,
        approval_state: "not_required",
        // Forwarded is under way: the runtime has not presented it yet, and delivery reads where it stands.
        state: result.forwarded ? "in_progress" : delivered ? "completed" : "blocked",
        completion_receipt: {
          decision: o.standing ? "covered_by_standing_permission" : "covered_by_grant",
          decided_by: { person_id: o.person.id, name: o.person.name },
          decided_at: new Date().toISOString(),
          outcome: delivered ? result.status : "failed",
          steer_status: result.status,
          typed: result.typed,
          ...(result.forwarded ? { forwarded: true } : {}),
          ...(result.route ? { route: result.route } : {}),
          ...(result.runtime_session_id ? { runtime_session_id: result.runtime_session_id } : {}),
          ...(result.transcript_offset !== undefined ? { transcript_offset: result.transcript_offset } : {}),
          message: result.message,
          ...(result.target ? { target: result.target } : {}),
          ...(result.artifact ? { artifact: result.artifact } : {}),
        },
        body: r.body,
      });
      return { stored: all().find((x) => x.id === r.id) ?? r, delivered };
    } finally {
      finishSend();
      steersInFlight.delete(r.id);
    }
  };

  /** Close a steer still waiting for a person's decision, so that approving it later cannot send it. */
  const withdrawWaitingSteer = (waiting: ConnectorRecord | undefined, person: MiadiPerson, message: string) => {
    if (waiting?.kind !== "session_steer_request" || waiting.approval_state !== "awaiting_approval") return;
    ledger.append({
      id: newRecordId(waiting.kind),
      kind: waiting.kind,
      created_at: new Date().toISOString(),
      actor: waiting.actor,
      refs: waiting.refs,
      evidence_refs: [],
      supersedes: waiting.id,
      approval_state: "declined",
      state: "withdrawn",
      completion_receipt: { decision: "revoked", decided_by: { person_id: person.id, name: person.name }, decided_at: new Date().toISOString(), outcome: "revoked", steer_status: "blocked", typed: false, message },
      body: waiting.body,
    });
  };

  type SteerArgs = { run_request?: string; session?: string; account?: string; pane?: string; instruction: string; expect_next_action?: string; refs: string[]; intention?: string; role?: string; idempotency_key?: string };

  /**
   * One correction under the person's standing permission (jgwill/Miadi#1306): the session is found, Miadi says
   * whether they may type there now, and it is sent and recorded. `run`: the approved run it belongs to, when the
   * call named one whose own grant does not cover it.
   */
  const steerStanding = async (a: SteerArgs, named: string, person: MiadiPerson, auth: AuthInfo, permission: ConnectorRecord, run?: ConnectorRecord) => {
    const own = ctx.ownAccount ?? ownAccount();
    const answer = (rec: ConnectorRecord) => ({
      ...(records().find((x) => x.id === rec.id) ?? rec),
      delivery: steerDeliveryOf(rec),
      standing_permission: { id: permission.id, steers: steersUnder(all(), permission.id).length, page: steeringPage },
    });
    const sentWithKey = () => (a.idempotency_key ? all().find((x) => x.kind === "session_steer_request" && x.idempotency_key === a.idempotency_key && x.actor.person_id === person.id && (x.body as Record<string, unknown>).standing_permission && steerWasSent(x)) : undefined);
    // The same key after a client's retry or a dropped connection gets the first answer, even while that one is still being sent.
    const lock = a.idempotency_key ? `standing|${person.id}|${a.idempotency_key}` : null;
    while (lock && steersInFlight.has(lock)) await steersInFlight.get(lock);
    const before = sentWithKey();
    if (before) return answer(before);
    let release: () => void = () => {};
    if (lock) steersInFlight.set(lock, new Promise((resolve) => (release = resolve)));
    try {
      const address = parseSessionAddress(named);
      if (!address) throw new ToolRefusal("invalid_ref", `"${named.slice(0, 120)}" names no session. Give its tmux session name, miadi-tmux://<account>@<host>:<name>, or its agent session id.`);
      let account = a.account ?? address.account;
      let session = address.name;
      let pane_id = a.pane?.startsWith("%") ? a.pane : undefined;
      let session_id: string | undefined;
      if (looksLikeSessionId(address.name)) {
        // An agent session id: this account's own registry first, then what Miadi knows of that session.
        const seats = ctx.steeringRuntime ? claudeSeatsById(ctx.steeringRuntime, address.name) : [];
        if (seats.length > 1) throw new ToolRefusal("ambiguous_session", `${seats.length} running sessions have an id starting with ${address.name}. Give the whole id.`, { sessions: seats });
        if (seats.length === 1) ({ session, pane_id, session_id } = seats[0]!);
        else {
          const live = await miadi.get(person.token, `/api/session/${encodeURIComponent(address.name)}`).then((x: any) => x?.session?.live, () => null);
          if (typeof live?.tmux_session === "string") {
            session = live.tmux_session;
            if (typeof live.pane_id === "string") pane_id = live.pane_id;
          }
        }
        if (seats.length === 1) account ??= own;
      }
      if (a.pane && !a.pane.startsWith("%")) {
        const [w, p] = a.pane.split(".").map(Number);
        const found = (() => { try { return ctx.tmux!.listPanes(session).find((x) => x.window === w && x.pane === p); } catch { return undefined; } })();
        if (!found || (account && account !== own)) throw new ToolRefusal("invalid_ref", `Pane ${a.pane} of ${session} is not found on this account. Give its tmux pane id, such as %15.`);
        pane_id = found.id;
      }
      const reach = await reachSession(miadi, person.token, { session, ...(account ? { account } : {}), ...(pane_id ? { pane_id } : {}) });
      if (!reach.ok) throw new ToolRefusal(reach.code, `${reach.why} Nothing was sent.`, reach.detail);
      const other = reach.account === own ? null : reach.account;
      const transport = steeringTransport(other ? (ctx.accountTmux ?? accountTmux)(other) : ctx.tmux);
      if (transport.transport !== "operational") throw new ToolRefusal("unavailable", `${transport.reason} Nothing was sent.`);
      const seat = !other && ctx.steeringRuntime ? seatInPane(ctx.steeringRuntime, { session: reach.session, pane_id: reach.pane_id, socket: ctx.tmux?.socketPath?.() ?? null }) : null;
      session_id ??= seat?.session_id;
      const provider = seat?.provider ?? (reach.command in ADAPTERS ? reach.command : undefined);
      const stopped = stoppedMission(all(), receipts(), { session: reach.session, account: reach.account, ...(session_id ? { session_id } : {}) }, own);
      if (stopped) {
        throw new ToolRefusal("steering_stopped", `A person stopped steering for the mission this session carries, ${stopped}, and a standing permission does not go around that. Name that run_request to ask for one decision on exactly this instruction. Nothing was sent.`, { run_request: stopped });
      }
      // Ended while the session was being looked for: the permission is read again before anything is written.
      if (standingPermissionOf(all(), person.id)?.id !== permission.id) throw new ToolRefusal("no_standing_permission", `The standing permission was ended while this steer was being prepared. Nothing was sent. It is given again at ${steeringPage}.`);
      const binding = { session: reach.session, pane_id: reach.pane_id, ...(session_id ? { session_id } : {}), ...(provider ? { provider } : {}) };
      const record = ledger.append({
        id: newRecordId("session_steer_request"),
        kind: "session_steer_request",
        created_at: new Date().toISOString(),
        actor: actorOf(person, auth),
        ...(run?.circle ? { circle: run.circle } : {}),
        refs: [permission.id, ...(session_id ? [`session:${session_id}`] : []), ...(run ? [run.id] : []), ...a.refs],
        evidence_refs: [],
        ...(a.intention ? { intention: a.intention } : {}),
        ...(a.role ? { role: a.role } : {}),
        ...(a.idempotency_key ? { idempotency_key: a.idempotency_key } : {}),
        approval_state: "not_required",
        body: {
          instruction: a.instruction,
          session: reach.session,
          account: reach.account,
          ...(a.expect_next_action ? { expect_next_action: a.expect_next_action } : {}),
          standing_permission: permission.id,
          binding: { ...binding, by: "standing_permission" },
          reach: { asked: "miadi", at: new Date().toISOString(), ...(reach.owner ? { owner: reach.owner } : {}), ...(reach.holds ? { holds: reach.holds } : {}) },
        },
      });
      const since = Date.now() - SAME_WORDS_MS;
      const sameWords = steersUnder(all(), permission.id).find((x) => {
        const b = x.body as Record<string, any>;
        return x.id !== record.id && b.instruction === a.instruction && b.session === reach.session && b.account === reach.account && Date.parse(x.created_at) > since && steerWasSent(x);
      });
      const { stored, delivered } = await sendSteer({ record, person, grantRecord: permission, priorAttempts: 0, binding, account: other, standing: true, ...(sameWords ? { sameWords } : {}) });
      // The same correction asked for earlier with a card, before the permission was given: its card is closed, so a later click cannot send it again.
      if (delivered) {
        for (const x of all()) {
          const same = x.kind === "session_steer_request" && x.approval_state === "awaiting_approval" && x.actor.person_id === person.id && (x.body as Record<string, unknown>).instruction === a.instruction && (x.body as Record<string, unknown>).session === reach.session;
          if (same) withdrawWaitingSteer(x, person, `Sent under the standing permission as ${record.id}.`);
        }
      }
      return answer(stored);
    } finally {
      release();
      if (lock) steersInFlight.delete(lock);
    }
  };

  server.registerTool(
    "request_session_steer",
    {
      title: "Send one correction to a running agent",
      description:
        "Send one correction to an agent that is already running (jgwill/Miadi#893, #930, #1306). Name it in one of two ways. (1) session: any running session the signed-in person may type into in Miadi, on their own account or on one that trusts them, with no run_request. It needs the person's standing permission (get_capabilities.steering.standing_permission says whether it is on). With it nothing waits for a decision: no card, no approval. (2) run_request: an approved run, within its own steering grant. When that grant does not cover the steer, the standing permission does if it is on, and otherwise it waits for one explicit human decision on the returned approval_url. Busy is normal: send it while the agent works, once, and do not watch its tools, wait for idle or retry. The connector hands it to the session's own inbox, and the agent's runtime presents it to its model at its next continuation in the same turn. The answer's delivery says which state it reached, each with its source and time: forwarded_to_runtime and queued_at_runtime do not show the model read it; delivered_to_agent_context, acknowledged and behavior_adjusted are read from the session's transcript. A session on another account than the factory's is typed at its prompt through the host's door, so it must be idle there. A provider with no adapter, or a session started before the adapter, answers unsupported with the reason. Every steer is recorded with its words, its target and who sent it. Send only what the person asked you to say to that session. Read it later with get_run_result on the steer's id.",
      inputSchema: {
        session: z
          .string()
          .min(3)
          .max(200)
          .optional()
          .describe("The running session to correct: its tmux session name (episode-587-mia-companion), its address (miadi-tmux://mia@gaia:episode-587-mia-companion), or its agent session id, whole or its first 8 characters or more. With run_request it must be the session that run is bound to."),
        run_request: z
          .string()
          .min(1)
          .optional()
          .describe("The approved run_request or work_proposal whose steering grant covers this steer. Leave it out to steer a session by name. A client whose older tool list requires this field may put the session here, as session:<name or id>."),
        instruction: z.string().min(1).max(4000).describe("The exact words for the agent. They are material within its current work, not new authority."),
        expect_next_action: z.string().min(1).max(200).optional().describe("Words to look for in the agent's next tool inputs. When they appear after delivery, the state becomes behavior_adjusted; without this, whether the next actions follow the correction is a person's judgment."),
        account: z.string().regex(/^[a-z_][a-z0-9_-]{0,31}$/).optional().describe("The local account the session runs in, when two accounts have a session of that name."),
        pane: z.string().regex(/^(\d+\.\d+|%\d+)$/).optional().describe("The pane, as window.pane or a tmux pane id (%15), when the session holds several agents. The active pane is never used."),
        refs,
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: SteerArgs, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      requireTier(person, "write");
      const permission = standingPermissionOf(all(), person.id);
      // A session named by itself, with no run: only the person's standing permission covers it (jgwill/Miadi#1306).
      const namedInRun = a.run_request && /^(session|miadi-tmux):/.test(a.run_request) ? a.run_request : undefined;
      if (!a.run_request || namedInRun) {
        const named = a.session ?? namedInRun;
        if (!named) throw new ToolRefusal("invalid_ref", "Name the running session to correct (session), or the approved run it belongs to (run_request).");
        if (!permission) {
          throw new ToolRefusal("no_standing_permission", `${person.name} has no standing permission to steer, so a session with no approved run cannot be corrected from here. ${person.name} gives it once at ${steeringPage}, signed in there; after that no steer waits for a decision. Nothing was sent.`, { steering_page: steeringPage });
        }
        return steerStanding(a, named, person, auth, permission);
      }
      const grantRecord = all().find((r) => r.id === a.run_request);
      if (!grantRecord || (grantRecord.kind !== "run_request" && grantRecord.kind !== "work_proposal")) {
        throw new ToolRefusal("invalid_ref", "Give the id of the approved run_request or work_proposal this steer belongs to, or leave run_request out and name the session.");
      }
      // No transport, no record: a steer that cannot reach a pane uses none of the grant (jgwill/Miadi#909).
      // A run in another account is reached through the host's door to it (jgwill/Miadi#1282).
      const grantAccount = missionAccountOf(grantRecord, receiptsForRecord(receipts(), grantRecord.id)[0], ctx.ownAccount ?? ownAccount());
      const transport = steeringTransport(grantAccount ? (ctx.accountTmux ?? accountTmux)(grantAccount) : ctx.tmux);
      if (transport.transport !== "operational") throw new ToolRefusal("unavailable", `${transport.reason} The steer is unstarted; no attempt was used.`);
      if (grantRecord.approval_state !== "approved") {
        throw new ToolRefusal("not_approved", `${grantRecord.id} is ${grantRecord.approval_state ?? "not approved"}; a steer needs an approved run's grant or its own human decision. ${permission ? "To correct a session that already runs, leave run_request out and name the session: your standing permission covers it." : `A session that already runs can be corrected without a run once ${person.name} gives a standing permission at ${steeringPage}.`}`);
      }
      const grant = steeringGrantOf(grantRecord);
      const priorAttempts = steerAttempts(all(), grantRecord.id);
      const attemptsNow = (counted: boolean) => ({ used: steerAttempts(all(), grantRecord.id), ...(grant?.max_attempts !== undefined ? { max: grant.max_attempts } : {}), counted });
      // The same key after a client's retry or a dropped connection gets the first answer, whatever the grant says by now.
      if (a.idempotency_key) {
        const sameKey = all().find((x) => x.kind === "session_steer_request" && x.idempotency_key === a.idempotency_key && x.actor.person_id === person.id && x.refs.includes(grantRecord.id));
        if (sameKey && steerWasSent(sameKey)) return { ...sameKey, delivery: steerDeliveryOf(sameKey), attempts: attemptsNow(false) };
        if (sameKey && steersInFlight.has(sameKey.id)) {
          await steersInFlight.get(sameKey.id);
          const settled = all().find((x) => x.id === sameKey.id) ?? sameKey;
          return { ...settled, delivery: steerDeliveryOf(settled), attempts: attemptsNow(false) };
        }
      }
      const revoked = steeringRevoked(all(), grantRecord.id);
      // A grant covers the person who asked for the run and the one who approved it, and the host's own service token.
      // Anyone else with the write tier asks: a person decides that one steer (jgwill/Miadi#942).
      const approver = ((grantRecord.completion_receipt ?? {}) as { decided_by?: { person_id?: string } }).decided_by?.person_id;
      const theirs = person.id === grantRecord.actor.person_id || person.id === approver || !isPersonId(person.id);
      const covered = theirs && checkGrant(grant, priorAttempts, new Date(), revoked) === "ok";
      // The pane the factory delivered this mission to: the steer goes there and nowhere else (jgwill/Miadi#909).
      const bound = receiptsForRecord(receipts(), grantRecord.id)[0];
      const runSession = bound?.tmux_session ?? (grantRecord.body as Record<string, unknown>).session;
      // The grant does not cover it, and the person's standing permission may: a card only when Miadi does not let them type there (jgwill/Miadi#1306).
      let standingRefused: string | undefined;
      if (!covered && !revoked && permission && typeof runSession === "string" && (!a.session || a.session === runSession)) {
        try {
          return await steerStanding({ ...a, account: grantAccount ?? ctx.ownAccount ?? ownAccount(), pane: a.pane ?? bound?.pane_id }, runSession, person, auth, permission, grantRecord);
        } catch (error) {
          if (!(error instanceof ToolRefusal) || error.code === "unavailable") throw error;
          standingRefused = error.message;
        }
      }
      const binding = bound
        ? { session: bound.tmux_session, ...(bound.pane_id ? { pane_id: bound.pane_id } : {}), ...(bound.session_id ? { session_id: bound.session_id } : {}), ...(bound.provider ? { provider: bound.provider } : {}) }
        : undefined;
      const body: Record<string, unknown> = {
        instruction: a.instruction,
        session: a.session ?? runSession,
        pane: a.pane ?? grant?.pane,
        ...(a.expect_next_action ? { expect_next_action: a.expect_next_action } : {}),
        ...(binding ? { binding: { ...binding, by: "factory_receipt", delivered_at: bound!.at } } : {}),
      };
      const fields = {
        circle: grantRecord.circle,
        refs: [grantRecord.id, ...a.refs],
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key,
        body,
      };
      if (!covered) {
        // One explicit scoped human decision (jgwill/Miadi#893): the record waits
        // on the approval page; approving it runs exactly this instruction once.
        const r = append("session_steer_request", person, auth, { ...fields, approval_state: "awaiting_approval", state: "pending" });
        return {
          ...r,
          approval_url: approvalUrl(r.id),
          state: "awaiting_approval",
          reason: !grant ? "no_grant" : !theirs ? "another_persons_mission" : checkGrant(grant, priorAttempts, new Date(), revoked),
          message: `${!theirs ? "This mission belongs to someone else, so its steering grant does not cover you" : "The approved run's steering grant does not cover this steer"}; a person's decision is requested, once, for exactly this instruction.`,
          ...(standingRefused ? { standing_permission: { state: "does_not_reach", why: standingRefused } } : !permission ? { standing_permission: { state: "off", page: steeringPage } } : {}),
        };
      }
      const r = append("session_steer_request", person, auth, { ...fields, approval_state: "not_required" });
      const sameWords = all().find((x) => x.kind === "session_steer_request" && x.id !== r.id && x.refs.includes(grantRecord.id) && (x.body as Record<string, unknown>).instruction === a.instruction && steerWasSent(x));
      const { stored, delivered } = await sendSteer({ record: r, person, grantRecord, priorAttempts, ...(binding ? { binding } : {}), account: grantAccount, ...(sameWords ? { sameWords } : {}) });
      return {
        ...(records().find((x) => x.id === r.id) ?? r),
        delivery: steerDeliveryOf(stored),
        attempts: attemptsNow(delivered),
      };
    }),
  );

  server.registerTool(
    "revoke_session_steering",
    {
      title: "Stop steering: the standing permission, a run's grant, or one steer still waiting",
      description:
        "A person stops corrections before an agent reads them (jgwill/Miadi#930, #1306). Name nothing to end the signed-in person's own standing permission: no session is steered without a decision any more, and everything still waiting under it is withdrawn. Name a run_request to stop all further steers under that run's grant and everything still waiting in its session's inbox. Name a steer to stop only that one. The agent's runtime checks again when it would consume it. The answer says exactly what was revoked and what the agent already consumed: a correction already read cannot be taken back. A standing permission is given again only by the person, on the connector's /steering page.",
      inputSchema: {
        run_request: z.string().min(1).optional().describe("The run_request or work_proposal the steering belongs to, or the id of a steering_permission. Left out with no steer: your own standing permission."),
        steer: z.string().min(1).optional().describe("One session_steer_request to stop; without it, the whole grant or permission is revoked."),
        reason: z.string().min(1).max(1000),
        refs,
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      requireTier(person, "write");
      const steer = a.steer ? all().find((r) => r.id === a.steer && r.kind === "session_steer_request") : undefined;
      const steerGrant = steer ? ((steer.body as Record<string, unknown>).standing_permission ?? steer.refs.find((x) => /^(run_request|work_proposal):/.test(x))) : undefined;
      const grantId = a.run_request ?? (a.steer ? steerGrant : standingPermissionOf(all(), person.id)?.id);
      if (!grantId && !a.steer) throw new ToolRefusal("invalid_ref", "You have no standing permission to end. Give the id of the run_request or work_proposal whose steering this stops.");
      const grantRecord = all().find((r) => r.id === grantId);
      if (!a.steer || grantRecord) {
        if (!grantRecord || !["run_request", "work_proposal", "steering_permission"].includes(grantRecord.kind)) {
          throw new ToolRefusal("invalid_ref", "Give the id of the run_request, work_proposal or steering_permission whose steering this stops.");
        }
      }
      if (a.steer && (!steer || !grantRecord || !steer.refs.includes(grantRecord.id))) throw new ToolRefusal("invalid_ref", `${a.steer} is not a steer of ${grantId ?? "any run or permission"}.`);
      const grant = grantRecord!;
      if (grant.kind === "steering_permission" && !a.steer) {
        const { record, inboxes } = endStanding(ledger, all(), ctx.steeringRuntime, grant.id, { actor: actorOf(person, auth), reason: a.reason, role: a.role, intention: a.intention, refs: a.refs });
        return { ...record, inboxes, note: `${grant.actor.name}'s standing permission is ended. A steer with no approved run is refused until ${grant.actor.name} gives it again at ${steeringPage}.` };
      }
      const r = append("steering_revocation", person, auth, {
        circle: grant.circle,
        refs: [grant.id, ...(a.steer ? [a.steer] : []), ...a.refs],
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key,
        body: { reason: a.reason, ...(a.steer ? { steer: a.steer } : {}) },
      });
      // A steer still waiting for a person's decision is closed too, so approving it later cannot run it.
      if (a.steer) withdrawWaitingSteer(all().find((x) => x.id === a.steer), person, a.reason);
      // A session the runner could name only by its pane is known from the steers that reached it.
      const reached = all()
        .filter((x) => x.kind === "session_steer_request" && x.refs.includes(grant.id) && (!a.steer || grant.kind !== "steering_permission" || x.id === a.steer))
        .map((x) => (x.completion_receipt as Record<string, unknown> | undefined)?.runtime_session_id);
      const sessions = [...new Set([...receiptsForRecord(receipts(), grant.id).map((x) => x.session_id), ...reached].filter((x): x is string => typeof x === "string" && x.length > 0))];
      const inboxes = ctx.steeringRuntime
        ? sessions.map((session_id) => ({ session_id, ...revokeInInbox(ctx.steeringRuntime!, session_id, { grant: grant.id, ...(a.steer ? { steer: a.steer } : {}) }, a.reason) }))
        : [];
      return { ...r, inboxes, note: a.steer ? "This steer was stopped where it had not been consumed." : "No further steer runs under this grant without a person's decision on that exact steer." };
    }),
  );

  server.registerTool(
    "request_review_operation",
    {
      title: "Request a review operation",
      description:
        "Ask for one review-service operation: create (a review from a YouTube URL; once approved it also stores the video's YouTube captions as the review's transcript, with no model call), import_markdown (a hand-written version), new_version (regenerate), store_transcript (exact text you supply, which a person approves; a review's own transcript is acquired by ensure_review_transcript with no decision). It waits for a person's approval; check review_lookup first so nothing is duplicated.",
      inputSchema: {
        operation: z.enum(["create", "import_markdown", "new_version", "store_transcript"]),
        review_id: z.string().optional(),
        video: z.string().optional().describe("YouTube URL, for create and import_markdown."),
        markdown: z.string().max(400000).optional(),
        transcript: z.string().max(800000).optional(),
        refs,
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const reviewId = a.review_id ? reviewIdOf(a.review_id) : null;
      const video = a.video ? videoIdOf(a.video) : null;
      if ((a.operation === "new_version" || a.operation === "store_transcript") && !reviewId) throw new ToolRefusal("invalid_request", `${a.operation} needs review_id.`);
      if ((a.operation === "create" || a.operation === "import_markdown") && !video) throw new ToolRefusal("invalid_request", `${a.operation} needs a YouTube video.`);
      if (a.operation === "import_markdown" && !a.markdown) throw new ToolRefusal("invalid_request", "import_markdown needs markdown.");
      if (a.operation === "store_transcript" && !a.transcript) throw new ToolRefusal("invalid_request", "store_transcript needs transcript.");
      if (a.operation === "create" && video && reviews.canSearch) {
        const existing = await lookupByVideo(video);
        if (Array.isArray(existing) && existing.length) {
          return { state: "review_exists", message: "A review of this video exists; use new_version or import_markdown on it.", reviews: existing };
        }
      }
      const r = append("review_operation_request", person, auth, {
        circle: "continuity",
        refs: [...a.refs, ...(reviewId ? [`miadi-review:${reviewId}`] : []), ...(video ? [`https://youtu.be/${video}`] : [])],
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key,
        approval_state: "awaiting_approval",
        body: { operation: a.operation, review_id: reviewId, video_id: video, markdown: a.markdown, transcript: a.transcript },
      });
      return { ...r, body: { ...r.body, markdown: a.markdown ? `${a.markdown.length} chars` : undefined, transcript: a.transcript ? `${a.transcript.length} chars` : undefined }, approval_url: approvalUrl(r.id) };
    }),
  );

  server.registerTool(
    "request_screenwalk_review",
    {
      title: "Relate a registered screenwalk to its review, or ask for one",
      description:
        "One step from a registered screenwalk to its Miadi Review, safe to repeat. It reads the registration as you, takes its canonical YouTube video id and looks that video up in the Miadi Review Service. When one review exists it creates nothing: it records the relation between the registration and that review, in the connector's records and on the registration (the second when you may steward registrations), and returns the review. When none exists it prepares one create request for the canonical video, carrying the registry reference and the revision read; it waits for a person's approval like every review operation, and asking again returns the same request. When several reviews exist, or the Review Service cannot be searched, it writes nothing and says so. It never copies the registration's inventory into a review, never treats its answers as a transcript, and starts no Deep Diver and no episode link.",
      inputSchema: {
        screenwalk: z.string().min(1).max(500).describe("The registry id, miadi-screenwalk:<id>, or the screenwalk's page URL on this factory's registry."),
        refs,
        ...base,
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    wrap(async (a: { screenwalk: string; refs: string[]; intention?: string; role?: string; idempotency_key?: string }, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const w = await walkRead(person, a.screenwalk);
      if (w.registration.test === true) throw new ToolRefusal("test_record", "This registration is a test record: no review is related to it or asked for it.");
      const video = videoOf(w.registration);
      if (!video.video_id) throw new ToolRefusal("no_video_id", "The registration's video URL names no YouTube video id, so no review can be matched or asked for.", { screenwalk: w.named.reference });
      const links = walkLinks(w.named.id);
      const source = {
        kind: "screenwalk_registration",
        reference: w.named.reference,
        revision: w.registration.revision as number,
        page_url: links.page_url,
        video_id: video.video_id,
        video_url: video.canonical_url,
        matched_by: "youtube_video_id",
        read_at: w.read_at,
      };
      const found = await reviewsOfVideo(video.video_id);
      const head = {
        screenwalk: { id: w.named.id, reference: w.named.reference, page_url: links.page_url, revision: w.registration.revision as number },
        video: { video_id: video.video_id, canonical_url: video.canonical_url },
        lookup: { service: config.reviewUrl, matched_by: "youtube_video_id", state: found.state },
        review_created: false,
      };
      if (found.state === "lookup_unavailable") {
        return { ...head, state: "lookup_unavailable", message: `${found.message} Nothing was recorded and no request was made: a create request is prepared only after the lookup has answered.` };
      }
      if (found.state === "ambiguous") {
        return { ...head, state: "ambiguous", message: "Several reviews of this video exist in the Miadi Review Service. Nothing was related and no request was made: a person names the review this registration belongs with.", reviews: found.reviews };
      }
      if (found.state === "found") {
        const review = found.reviews[0]!;
        const relation = await relateWalkReview(person, auth, w, review, source, a);
        const both = relation.from_registration.state === "recorded" || relation.from_registration.state === "held";
        return {
          ...head,
          state: "review_exists",
          message: both
            ? "A review of this video exists. No review was created. The registration and the review are related in both directions."
            : "A review of this video exists. No review was created. The relation is in the connector's records; it is not on the registration yet.",
          review,
          relation,
        };
      }
      // No review: one create request for this video stands at a time, whoever asked for it.
      const standing = all().find(
        (r) =>
          r.kind === "review_operation_request" &&
          r.body.operation === "create" &&
          r.body.video_id === video.video_id &&
          (r.approval_state === "awaiting_approval" || (r.approval_state === "approved" && r.state !== "completed" && (r.completion_receipt as { outcome?: unknown } | undefined)?.outcome !== "failed")),
      );
      if (standing) {
        return {
          ...head,
          state: standing.approval_state === "approved" ? "create_running" : "create_waiting",
          message:
            standing.approval_state === "approved"
              ? "A create request for this video was approved and has not finished. No second request was made."
              : "A create request for this video already waits for a person's approval. No second request was made.",
          request: redact(standing),
          names_this_registration: namesScreenwalk(standing, w.named.id),
          approval_url: approvalUrl(standing.id),
        };
      }
      const r = append("review_operation_request", person, auth, {
        circle: "continuity",
        refs: [...new Set([w.named.reference, ...a.refs, `https://youtu.be/${video.video_id}`])],
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key ?? `screenwalk:${w.named.id}:review:create`,
        approval_state: "awaiting_approval",
        body: { operation: "create", review_id: null, video_id: video.video_id, source },
      });
      return {
        ...head,
        state: "create_prepared",
        message: "No review of this video exists. One create request waits for a person's approval; nothing runs until then. Once the review exists, asking again records the relation.",
        request: r,
        approval_url: approvalUrl(r.id),
      };
    }),
  );

  server.registerTool(
    "request_participant_consent",
    {
      title: "Ask a person in a video whether its words may be published",
      description:
        "For a person on the record in a withheld video: filmed, or their own voice, words or screens shown. A person only mentioned, by name or as a kind of user, needs no question, so never ask because a name is spoken. A person's release from the start of a production will replace this door (jgwill/Miadi#962). This records one question to them, with the video's YouTube captions for them to read, and answers with a link only they decide on, no Miadi sign-in needed. Their yes releases the source and stores the words on the review; their not yet keeps them private, and the source's owner cannot release it around them. It sends nothing: pass consent_url to whoever speaks with that person, or an admin reads the email on approval_url and presses Send.",
      inputSchema: {
        video: z.string().min(1).describe("YouTube URL or video id of a source you registered."),
        person_name: z.string().min(1).max(80).describe("The name they know themselves by; the page greets them with it."),
        person_id: z.string().max(120).optional().describe("Their Miadi person id, when they have one."),
        question: z.string().min(10).max(600).optional().describe("One plain question, in words they follow. It says who recorded the video and what publishing means."),
        asked_by: z.string().min(1).max(80).optional().describe("The name this person knows the asker by, when it differs from your Miadi name."),
        refs,
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const video = videoIdOf(a.video);
      if (!video) throw new ToolRefusal("invalid_ref", "Give a YouTube URL or an 11-character video id.");
      const source = all().find(r => r.kind === "source_intent" && r.body.video_id === video && r.actor.person_id === person.id);
      if (!source) throw new ToolRefusal("not_found", "Register this video with register_source_intent first, as withheld.");
      if (source.body.readiness === "released_for_review") throw new ToolRefusal("already_released", "This source is already released, so there is nothing to ask.");
      if (!ctx.approval?.captions || !ctx.approval.consentLink) throw new ToolRefusal("unavailable", "Consent requests are not configured on this connector.");
      // The words are read here so the person decides on exact text, and that text is what a yes publishes.
      const answer = await ctx.approval.captions(video);
      if (answer.state !== "found") throw new ToolRefusal("unavailable", `There are no words to show yet. ${answer.message ?? "YouTube has no captions for this video yet."}`);
      const found = reviews.canSearch ? await lookupByVideo(video) : [];
      const review = Array.isArray(found) ? (found[0] as { review_id?: string; url?: string } | undefined) : undefined;
      const r = append("participant_consent_request", person, auth, {
        circle: "continuity",
        refs: [...a.refs, source.id, `https://youtu.be/${video}`, ...(review?.review_id ? [`miadi-review:${review.review_id}`] : [])],
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key ?? `consent:${video}:${a.person_name}`,
        approval_state: "awaiting_approval",
        body: {
          title: `Ask ${a.person_name} whether the words of ${video} may be published`,
          video_id: video,
          source_intent: source.id,
          decider_name: a.person_name,
          ...(a.person_id ? { decider_person_id: a.person_id } : {}),
          ...(a.asked_by ? { asked_by: a.asked_by } : {}),
          question: a.question ?? `${a.asked_by ?? person.name} recorded this video, and you appear in it. May its words be published beside its review?`,
          ...(review?.review_id ? { review_id: review.review_id, review_url: review.url } : {}),
          transcript: answer.text,
          transcript_words: answer.words,
          transcript_covers: coverage(answer),
        },
      });
      return { ...r, body: { ...r.body, transcript: `${answer.text.length} chars` }, consent_url: ctx.approval.consentLink(r.id), approval_url: approvalUrl(r.id), next_action: "Nothing has been sent. Pass consent_url to whoever speaks with this person, or send the email from approval_url." };
    }),
  );

  server.registerTool(
    "request_deep_diver",
    {
      title: "Request Deep Diver for a review version",
      description:
        "Ask that one accepted review version be marked ready for Deep Diver. It waits for a person's approval; then the review service records it and its signed webhook queues /deepdive for the Deep Diver owner.",
      inputSchema: { review_id: z.string().min(8), version: z.number().int().min(1), episode: z.string().optional(), ...base },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const id = reviewIdOf(a.review_id);
      if (!id) throw new ToolRefusal("invalid_ref", "Give a review UUID.");
      const r0 = await reviews.get(id, a.version);
      if (!r0) return { state: "not_found", review_id: id, version: a.version };
      const r = append("deep_diver_request", person, auth, {
        circle: "continuity",
        refs: [`miadi-review:${id}`, ...(a.episode ? [`miadi-chronicle://${String(a.episode).replace(/^miadi-chronicle:(\/\/)?/, "")}`] : [])],
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key ?? `${id}:v${a.version}`,
        approval_state: "awaiting_approval",
        body: { review_id: id, version: a.version, episode: a.episode },
      });
      return { ...r, approval_url: approvalUrl(r.id) };
    }),
  );

  server.registerTool(
    "link_review_to_episode",
    {
      title: "Request that an episode hold a review",
      description:
        "Ask that a Chronicle episode hold a review version, through Miadi's episode door (which also relates them on the wheel). An unknown episode stays unassigned: name it. Waits for a person's approval.",
      inputSchema: {
        review_id: z.string().min(8),
        version: z.number().int().min(1),
        episode: z.string().min(1),
        relation: z.string().max(80).optional(),
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const id = reviewIdOf(a.review_id);
      if (!id) throw new ToolRefusal("invalid_ref", "Give a review UUID.");
      const episode = String(a.episode).replace(/^miadi-chronicle:(\/\/)?/, "");
      const r = append("review_episode_link_request", person, auth, {
        circle: "continuity",
        refs: [`miadi-review:${id}`, `miadi-chronicle://${episode}`],
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key ?? `${id}:v${a.version}:${episode}`,
        approval_state: "awaiting_approval",
        body: { review_id: id, version: a.version, episode, relation: a.relation },
      });
      return { ...r, approval_url: approvalUrl(r.id) };
    }),
  );

  // ── research on the inquiry shelf (jgwill/Miadi#879) ───────────────────

  server.registerTool("get_research_report_template", {
    title: "Get the academic research report delivery template",
    description: "Get the Markdown authoring template and bibliography schema for APA 7 or APA 6. Call it before delivering academic research through save_research.",
    inputSchema: { style: citationStyleSchema.default(DEFAULT_CITATION_STYLE) },
    annotations: READ,
  }, wrap(async (a: { style: "apa7" | "apa6" }, extra) => {
    who(extra, "none");
    return researchReportTemplate(a.style);
  }));

  server.registerTool(
    "save_research",
    {
      title: "Save a research report on the inquiry shelf",
      description:
        "Deliver finished research to Miadi in your name. For academic reports, call get_research_report_template first and supply a verified bibliography in the requested APA edition. Use source keys in Markdown. The shelf and GitHub receive the rendered report. Clean plain Markdown is saved byte-for-byte. Unresolved ChatGPT citation and image markers fail before the shelf or GitHub sees them. A report longer than about 60,000 characters is sent in parts: call with part 1 and parts N, then with the upload_id returned and parts 2..N, each part the next slice of the text cut at a line end; the report is saved when the last part arrives. The answer gives bytes, sha256 and the delivered document's first and last lines so you can confirm what arrived. Private to you unless you name an audience: audience.circles (talking circles you sit in, by id) and audience.people (by node id) are shared with through Miadi's share door once the report is saved, and delivery says, for each, whether the share was made, committed and read back. Refs link related records and sources. Bibliography holds academic references. To share with the people in an episode’s Root Circle, name that circle by ID in audience.circles. Never published from here. The answer gives each step of the delivery in steps (saved, issue, committed, pushed, woven) and complete. When a step fails part way (GitHub refusing the issue, a push refused), the report stays saved, what could be done is done, and the record says what is owed. Saving the same report again finishes it: the same folder, the one issue found on GitHub or opened once, committed and pushed. A delivery already complete returns its record, and its audience is shared with again without a second copy. Sharing to a circle tied to an episode lists the inquiry in that episode for circle members, and the delivery receipt names the episode. To request a full weave into the episode, use request_inquiry_episode.",
      inputSchema: {
        title: z.string().min(1).max(200),
        markdown: z.string().min(1).max(1_000_000).describe("The whole report or this part. With bibliography, cite verified sources as [@source-id]."),
        bibliography: researchBibliographySchema.optional().describe("APA citation manifest. Supply it with the first part. Get the reusable template with get_research_report_template."),
        part: z.number().int().min(1).max(200).optional().describe("Which part this is, from 1, when the report is sent in parts."),
        parts: z.number().int().min(1).max(200).optional().describe("How many parts the report is sent in."),
        upload_id: z.string().max(80).optional().describe("Returned by part 1; give it with every later part."),
        refs: refs.describe("Records and sources the report answers: a connector inquiry id, a DOI or URL, owner/repo#n."),
        visibility: z.enum(["private", "circle"]).default("private").describe("Legacy: circle with circle names one of the five accountable circles and admits no reader. Use audience to deliver it."),
        circle: circle.optional().describe("Legacy: the accountable circle recorded when visibility is circle. It admits no reader."),
        audience: z
          .object({
            circles: audienceIds.describe("Talking circles you sit in, by id (circle:… or miadi-circle://circle:…). Every member reads the report while they sit in the circle."),
            people: audienceIds.describe("People, by their node id (node:human:… or node:agent:…). Each reads it until the share is withdrawn."),
          })
          .optional()
          .describe("Who receives it, chosen explicitly. Leave it out to keep the report private to you."),
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      if (!config.inquiryRoot || !config.inquiryRepo) throw new ToolRefusal("unavailable", "This connector host has no inquiry shelf configured.");
      if (a.visibility === "circle" && !a.circle) throw new ToolRefusal("invalid_input", "Name the circle the report is shared with.");
      // The audience is checked before anything is saved: an episode named as one is held, and nothing changes.
      const asked = audienceOf(a.audience);

      let markdown: string = a.markdown;
      let meta = { title: a.title as string, refs: a.refs as string[], visibility: a.visibility as string, circle: a.circle as string | undefined, audience: asked, bibliography: a.bibliography as z.infer<typeof researchBibliographySchema> | undefined };
      const parts = a.parts ?? 1;
      if (parts > 1 || a.upload_id) {
        const got = uploads.receive(person.id, { upload_id: a.upload_id, part: a.part ?? 1, parts, text: a.markdown, meta });
        if (!got.complete) {
          return { upload_id: got.upload_id, received: got.received, missing: got.missing, bytes_so_far: got.bytes, next: `Send part ${got.missing[0]} of ${got.parts} with upload_id ${got.upload_id}.` };
        }
        markdown = got.text;
        meta = got.meta as typeof meta;
      }

      const key = a.idempotency_key ?? undefined;
      let saved: Awaited<ReturnType<typeof saveResearchArtefact>>;
      try {
        saved = await saveResearchArtefact({
          inquiryRoot: config.inquiryRoot,
          repo: config.inquiryRepo,
          title: meta.title,
          markdown,
          bibliography: meta.bibliography,
          owner: { person_id: person.id, name: person.name },
          visibility: meta.visibility as "private" | "circle",
          circle: meta.circle,
          via: "miadi-connector",
          refs: meta.refs,
        });
      } catch (error) {
        // The report was written but its record was not: the receipt says where it is before the refusal (jgwill/Miadi#1260).
        if (error instanceof ResearchReportValidationError) {
          throw new ToolRefusal("invalid_report", error.message, { diagnostics: error.diagnostics, template_tool: "get_research_report_template" });
        }
        if (!(error instanceof ResearchDeliveryError)) throw error;
        const r = append("research_artifact", person, auth, {
          circle: (meta.circle as any) ?? "stewardship",
          refs: [`inquiry-artefact:${error.partial.artefact}`, ...meta.refs],
          intention: a.intention,
          role: a.role,
          claim_category: "observed",
          state: "blocked",
          next_action: "The report was written but its record was not; nothing was committed. A write-tier person restores the record.",
          completion_receipt: { outcome: "partial", steps: { saved: { state: "written_without_record", path: error.partial.artefactDir, sha256: error.partial.sha256, bytes: error.partial.bytes } } },
          body: { title: meta.title, artefact: error.partial.artefact, sha256: error.partial.sha256, bytes: error.partial.bytes, error: error.message },
        });
        throw new ToolRefusal("save_incomplete", error.message, { record: r.id, artefact: error.partial.artefact });
      }

      // Each step of the delivery, as it stands now (jgwill/Miadi#1260). An issue that failed re-reads who gh is.
      const github = saved.steps.issue.state === "failed" ? await checkShelfIdentity(config.inquiryRepo).catch(() => undefined) : undefined;
      const weaveRequest = all()
        .filter((x) => x.kind === "inquiry_episode_request" && (x.body as any)?.artefact === saved.artefact)
        .at(-1);
      const steps = {
        ...saved.steps,
        woven: {
          ...saved.steps.woven,
          ...(weaveRequest ? { request: { id: weaveRequest.id, approval_state: weaveRequest.approval_state, state: weaveRequest.state } } : {}),
        },
      };
      const receipt = {
        outcome: saved.complete ? "delivered" : "partial",
        steps,
        ...(saved.issue ? { issue: saved.issue, issue_url: saved.issue_url } : {}),
        ...(github ? { github: { state: github.state, credential: github.credential, observed: github.observed } } : {}),
        ...(saved.next ? { next: saved.next } : {}),
      };
      const nextAction = saved.complete ? "request_inquiry_episode to weave it into an episode or start one" : saved.next!;
      const fields = {
        circle: (meta.circle as any) ?? "stewardship",
        refs: [`inquiry-artefact:${saved.artefact}`, ...(saved.issue ? [saved.issue] : []), ...meta.refs],
        intention: a.intention,
        role: a.role,
        claim_category: "observed" as const,
        state: saved.complete ? ("completed" as const) : ("blocked" as const),
        next_action: nextAction,
        completion_receipt: receipt,
        body: {
          title: meta.title,
          artefact: saved.artefact,
          issue: saved.issue,
          issue_url: saved.issue_url,
          sha256: saved.sha256,
          bytes: saved.bytes,
          visibility: saved.visibility,
          circle: meta.circle,
          shelf: { state: saved.shelf.state, observed: saved.shelf.observed },
        },
      };
      // The same report again: a delivery already complete hands back its record; one left
      // partial gets this attempt's steps on the same record (jgwill/Miadi#1260).
      const sameKey = key ?? `research:${saved.sha256}`;
      const prior = priorOf("research_artifact", person, sameKey);
      let r: ConnectorRecord;
      if (!prior) {
        r = append("research_artifact", person, auth, { ...fields, idempotency_key: sameKey });
      } else if (prior.state === "completed") {
        r = prior;
      } else {
        append("research_artifact", person, auth, { ...fields, supersedes: prior.id });
        r = all().find((x) => x.id === prior.id) ?? prior;
      }
      const audience = (meta.audience ?? []) as AudienceTarget[];
      return {
        ...r,
        saved: saved.status,
        complete: saved.complete,
        steps,
        ...(saved.next ? { next: saved.next } : {}),
        received: { bytes: saved.bytes, sha256: saved.sha256, parts, ...saved.report },
        delivery: audience.length
          ? await deliveryOf(person, saved.artefact, audience, false)
          : { state: "saved_only", audience: [], note: "Private to you: no audience was named. share_research_artifact delivers it later." },
        research_url: `${config.miadiPublicUrl}/research?report=${encodeURIComponent(saved.artefact)}#shared`,
      };
    }),
  );

  /** The talking circles this person sits in now, through Miadi as them, read only when a folder is shared with a circle (jgwill/Miadi#1005). */
  const circlesOf = (token: string) => async (): Promise<string[]> => {
    const b: any = await miadi.get(token, "/api/circles").catch((e: unknown) => {
      throw new ToolRefusal("unavailable", `Your circles could not be read from Miadi (${e instanceof MiadiError ? `HTTP ${e.status}` : "unreachable"}), so what reaches you through a circle cannot be decided now.`);
    });
    return (b?.circles ?? []).filter((c: any) => c?.member === true && typeof c.id === "string").map((c: any) => c.id);
  };

  /** A shelf folder's name from any of the forms the shelf tools take. */
  const shelfNameOf = (raw: string): string => {
    const ref = raw.trim();
    if (!ref.startsWith("research_artifact:")) return ref.replace(/^inquiry-artefact:/, "");
    const held = all().find((r) => r.id === ref && r.kind === "research_artifact");
    const artefact = (held?.body as { artefact?: unknown } | undefined)?.artefact;
    if (typeof artefact !== "string") throw new ToolRefusal("not_found", `No research_artifact ${ref}.`);
    return artefact;
  };

  /** An audience as the tools take it, checked before anything changes (jgwill/Miadi#1237). */
  const audienceOf = (input: { circles?: string[]; people?: string[] } | undefined): AudienceTarget[] => {
    try {
      return parseAudience(input);
    } catch (error) {
      if (error instanceof AudienceRefusal) throw new ToolRefusal(error.code, error.message);
      throw error;
    }
  };

  /**
   * Share with, or withdraw from, an audience through Miadi's share door as this person, then read the
   * shares back through the same door (jgwill/Miadi#1237, reusing jgwill/Miadi#1005).
   */
  const deliveryOf = async (person: MiadiPerson, artefact: string, targets: AudienceTarget[], withdraw: boolean) => {
    const report = await reportOf(config.inquiryRoot!, artefact);
    try {
      // The door's own owner check, before any change: 404 when the folder is not readable by them, 403 when it is not theirs.
      await sharesOf(miadi, person.token, artefact);
    } catch (error) {
      if (error instanceof AudienceRefusal) {
        return { state: "not_delivered", actor: { person_id: person.id, name: person.name }, report, audience: targets, deliveries: [], refused: { code: error.code, message: error.message } };
      }
      throw error;
    }
    const deliveries = await deliver(miadi, person.token, artefact, targets, withdraw);
    const after = await sharesOf(miadi, person.token, artefact).catch((e: unknown) => ({ error: e instanceof Error ? e.message : String(e) }));
    const told = outcome(targets, deliveries, after, withdraw);
    return {
      state: told.state,
      actor: { person_id: person.id, name: person.name },
      report,
      audience: targets,
      deliveries,
      read_back: told.read_back,
      ...(Array.isArray(after) ? { shares_now: activeShares({ shares: after }) } : {}),
      participant_access: told.participant_access,
    };
  };

  server.registerTool(
    "list_research_artifacts",
    {
      title: "List what is on the inquiry shelf",
      description:
        "Reports and folders on Miadi's private inquiry shelf, as you may read them: each one's title, opening, words, sections, sources, files, date, owner, visibility, issue, episodes and, for a saved report, its sha256. All of it is computed from the files, never summarised. Each says in access how it reaches you: as its owner, shared with you directly by a named person, through a talking circle you sit in (named), or as Miadi's write tier. scope mine lists what you own; scope shared lists what other people shared with you or with your circles; scope all, for Miadi's write tier, lists every folder. Search with query, narrow with kind, order with sort, and page with offset and next_offset. Read one with read_research_artifact. Read only: nothing is changed.",
      inputSchema: {
        scope: z.enum(["mine", "shared", "all"]).default("mine"),
        query: z.string().max(200).optional().describe("Words to find in a title, an opening, a heading or a folder's name."),
        kind: z.enum(["report", "folder", "notes"]).optional().describe("report: saved through a door. folder: holds a document. notes: agent instructions or unreadable files only."),
        sort: z.enum(["newest", "oldest", "longest", "title"]).default("newest"),
        limit: z.number().int().min(1).max(200).default(50),
        offset: z.number().int().min(0).default(0).describe("0, or next_offset from the previous page."),
      },
      annotations: READ,
    },
    wrap(async (a: { scope?: "mine" | "shared" | "all"; query?: string; kind?: "report" | "folder" | "notes"; sort?: "newest" | "oldest" | "longest" | "title"; limit?: number; offset?: number }, extra) => {
      // No API tier needed: the shelf's own rule (shelfAccess) decides who reads what, and scope all stays the write tier's (jgwill/Miadi#1005).
      const { person } = who(extra, "none");
      if (!config.inquiryRoot) throw new ToolRefusal("unavailable", "This connector host has no inquiry shelf configured.");
      try {
        const { scope, query, kind, sort, limit, offset } = a;
        return await listShelfArtefacts(config.inquiryRoot, person, {
          circles: circlesOf(person.token),
          ...(scope ? { scope } : {}),
          ...(query ? { query } : {}),
          ...(kind ? { kind } : {}),
          ...(sort ? { sort } : {}),
          ...(limit !== undefined ? { limit } : {}),
          ...(offset !== undefined ? { offset } : {}),
        });
      } catch (error) {
        if (error instanceof ShelfRefusal) throw new ToolRefusal(error.code, error.message);
        throw error;
      }
    }),
  );

  server.registerTool(
    "read_research_artifact",
    {
      title: "Read a document on the inquiry shelf",
      description:
        "Read back what is on Miadi's private inquiry shelf, as you: a folder's owner, visibility, its issue, its episodes, the commit that holds it, whether anything on disk differs from that commit, and every file with its bytes and sha256. With the folder's report, or the file you name, you also get its text, in pages when long: pass page.next back; joined, the pages hash to sha256. integrity says whether a saved report's bytes are still the bytes saved. Its owner reads it, and so does a person it is shared with, a member of a talking circle it is shared with (while they sit in it), and a person with Miadi's write tier; access says which of these you read it as, and through which circle or from whom. Text files only; hidden files and links are never served. Read only: nothing is changed.",
      inputSchema: {
        artefact: z.string().min(1).max(300).describe("The shelf folder's name, inquiry-artefact:<name> or the research_artifact record id save_research returned."),
        file: z.string().min(1).max(500).optional().describe("A path in the folder, as files lists it. Default: its saved report, if it has one."),
        offset: z.number().int().min(0).optional().describe("0, or page.next.offset from the previous page."),
        revision: z.string().regex(/^[0-9a-f]{64}$/).optional().describe("page.next.revision from the previous page: refuses with changed if the file moved since."),
        max_bytes: z.number().int().min(MIN_PAGE_BYTES).max(MAX_TEXT_BYTES).optional().describe(`Page size in bytes (default ${DEFAULT_PAGE_BYTES}).`),
      },
      annotations: READ,
    },
    wrap(async (a: { artefact: string; file?: string; offset?: number; revision?: string; max_bytes?: number }, extra) => {
      // No API tier needed: a participant reads what is shared with them; shelfAccess decides (jgwill/Miadi#1005).
      const { person } = who(extra, "none");
      if (!config.inquiryRoot) throw new ToolRefusal("unavailable", "This connector host has no inquiry shelf configured.");
      const name = shelfNameOf(a.artefact);
      try {
        const { file, offset, revision, max_bytes: maxBytes } = a;
        return await readShelfArtefact(config.inquiryRoot, name, person, {
          circles: circlesOf(person.token),
          ...(file !== undefined ? { file } : {}),
          ...(offset !== undefined ? { offset } : {}),
          ...(revision !== undefined ? { revision } : {}),
          ...(maxBytes !== undefined ? { maxBytes } : {}),
        });
      } catch (error) {
        if (error instanceof ShelfRefusal) throw new ToolRefusal(error.code, error.message);
        throw error;
      }
    }),
  );

  const audienceInput = {
    artefact: z.string().min(1).max(300).describe("The shelf folder's name, inquiry-artefact:<name> or the research_artifact record id save_research returned."),
    circles: audienceIds.describe("Talking circles, by id (circle:… or miadi-circle://circle:…)."),
    people: audienceIds.describe("People, by their node id (node:human:… or node:agent:…)."),
  };

  const shareOrWithdraw = (withdraw: boolean) =>
    wrap(async (a: { artefact: string; circles?: string[]; people?: string[] }, extra) => {
      // No API tier needed: Miadi's share door decides, and only a folder's owner shares it (jgwill/Miadi#1005).
      const { person, auth } = who(extra, "none");
      requireContribute(auth);
      if (!config.inquiryRoot) throw new ToolRefusal("unavailable", "This connector host has no inquiry shelf configured.");
      const targets = audienceOf({ circles: a.circles ?? [], people: a.people ?? [] });
      if (!targets.length) throw new ToolRefusal("invalid_input", "Name at least one circle (circles) or one person (people).");
      const name = shelfNameOf(a.artefact);
      if (!/^[\w.-]+$/.test(name) || name.startsWith(".")) throw new ToolRefusal("invalid_ref", "Give the shelf folder's name, inquiry-artefact:<name> or the research_artifact record id.");
      const done = await deliveryOf(person, name, targets, withdraw);
      if ("refused" in done && done.refused) throw new ToolRefusal(done.refused.code, done.refused.message, done);
      return done;
    });

  server.registerTool(
    "share_research_artifact",
    {
      title: "Share a report on the inquiry shelf with circles or people",
      description:
        "Deliver a report you own on Miadi's inquiry shelf to the people who should read it, without copying or publishing it: each talking circle you name (one you sit in) is read by its members for as long as they sit in it, and each person you name reads it until you withdraw the share. It goes through Miadi's own share door, so the app, its API and this connector keep one record: the folder's .weave.yaml, committed and pushed in the shelf's repository. A person is told by email, a circle's members on the circle's page. Sharing again with whom it already reaches changes nothing and tells no one twice. The answer keeps the states apart: deliveries (for each circle or person: shared, already_shared, refused or failed, the commit's state and the notice), read_back (whether Miadi's door now holds each share), and participant_access, which only a reader's own read verifies. Only the folder's owner shares it. An episode, a ceremony or a session is not an audience: which circles an episode admits is held on jgwill/Miadi#1237, so name the circle (an episode's Root Circle by its id, from list_circles) or the people.",
      inputSchema: audienceInput,
      annotations: WRITE,
    },
    shareOrWithdraw(false),
  );

  server.registerTool(
    "withdraw_research_share",
    {
      title: "Withdraw a share of a report on the inquiry shelf",
      description:
        "End a share you made with share_research_artifact or in Miadi's /research: the circles and people you name stop reading the report on their next read, unless another share still reaches them (a member of a circle it is also shared with, a direct share). The share stays in the folder's record, marked withdrawn, committed and pushed. Withdrawing what is not shared changes nothing (not_shared). The answer keeps the same states as share_research_artifact. Only the folder's owner withdraws.",
      inputSchema: audienceInput,
      annotations: WRITE,
    },
    shareOrWithdraw(true),
  );

  server.registerTool(
    "request_inquiry_episode",
    {
      title: "Request that an inquiry be woven into an episode, or start one",
      description:
        "Ask that a folder on the inquiry shelf (from save_research) be woven into a Chronicle episode, or that a new episode be started from it. Weaving copies the folder into the episode, so the approval page shows its visibility. Waits for a person's approval; on approval it runs once through Miadi's episode doors.",
      inputSchema: {
        artefact: z.string().min(1).max(300).describe("The shelf folder name save_research returned."),
        episode: z.string().min(1).optional().describe("An existing episode: miadi-chronicle://<n>, a number or a folder."),
        new_episode_title: z.string().min(1).max(200).optional().describe("Start a new episode with this title instead."),
        goal: z.string().max(2000).optional().describe("The new episode's goal."),
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      if (Boolean(a.episode) === Boolean(a.new_episode_title)) {
        throw new ToolRefusal("invalid_input", "Name either an existing episode or a new episode title, not both.");
      }
      if (!config.inquiryRoot) throw new ToolRefusal("unavailable", "This connector host has no inquiry shelf configured.");
      const name = String(a.artefact).trim();
      if (!/^[\w.-]+$/.test(name)) throw new ToolRefusal("invalid_ref", "Give the bare shelf folder name.");
      const weave = await readArtefactWeave(join(config.inquiryRoot, name)).catch(() => undefined);
      if (!weave) throw new ToolRefusal("not_found", `No folder ${name} on the inquiry shelf.`);
      if (weave.owner && weave.owner.person_id !== person.id && person.api_tier !== "write") {
        throw new ToolRefusal("forbidden", "That folder belongs to another person.");
      }
      const episode = a.episode ? String(a.episode).replace(/^miadi-chronicle:(\/\/)?/, "").trim() : undefined;
      const r = append("inquiry_episode_request", person, auth, {
        circle: "continuity",
        refs: [`inquiry-artefact:${name}`, ...(weave.issue ? [weave.issue] : []), ...(episode ? [`miadi-chronicle://${episode}`] : [])],
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key ?? `${name}:${episode ?? `new:${a.new_episode_title}`}`,
        approval_state: "awaiting_approval",
        body: {
          artefact: name,
          issue: weave.issue,
          visibility: artefactVisibility(weave),
          owner: weave.owner?.name ?? weave.owner?.person_id ?? "no owner recorded",
          ...(episode ? { episode } : { new_episode: { title: a.new_episode_title, ...(a.goal ? { goal: a.goal } : {}) } }),
        },
      });
      return { ...r, approval_url: approvalUrl(r.id) };
    }),
  );

  // ── an episode, asked for from a seat with no host (jgwill/Miadi#1267) ─

  server.registerTool(
    "request_episode_mint",
    {
      title: "Request a new Chronicle episode",
      description:
        "Ask that a new Chronicle episode be started, through Miadi's episode door, which writes its folder, its manifest and its card on the wheel. Look first for an episode that already holds this work: a next step of it is a chapter there, asked for with propose_work. To start one from a folder on the inquiry shelf, use request_inquiry_episode. Waits for a person's approval, and runs once as them.",
      inputSchema: {
        title: z.string().trim().min(1).max(200),
        goal: z.string().trim().min(1).max(2000).describe("What will exist when the episode is done, in one or two sentences."),
        references: z.array(z.string().trim().min(1).max(500)).min(1).max(20).describe("What the episode starts from: owner/repo#n, a URL, or a Miadi address. The first owner/repo#n becomes its source issue."),
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const r = append("episode_request", person, auth, {
        circle: "continuity",
        refs: a.references,
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key ?? `mint:${a.title}`,
        approval_state: "awaiting_approval",
        body: { operation: "mint", title: a.title, goal: a.goal },
      });
      return { ...r, approval_url: approvalUrl(r.id) };
    }),
  );

  server.registerTool(
    "request_episode_lineage",
    {
      title: "Request that two episodes be related",
      description:
        "Ask that one Chronicle episode be related to another, with the sentence that says why, through Miadi's episode door, which writes both the manifest and the wheel. The sentence is read from either episode, so it must be true from both. Waits for a person's approval, and runs once as them. link_records relates records in the connector's own ledger, not episodes.",
      inputSchema: {
        from: z.string().min(1).describe("The episode whose manifest receives the relation: miadi-chronicle://<n>, a number or a folder."),
        to: z.string().min(1).describe("The other episode, written the same ways."),
        relation: z.string().trim().min(1).max(1000).describe("The sentence saying why they are related."),
        kind: z.enum(["relates_to", "continues_from"]).default("relates_to").describe("continues_from when `from` carries on what `to` began."),
        both_ways: z.boolean().default(true).describe("Write the relation in the other episode's manifest too."),
        ...base,
      },
      annotations: WRITE,
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const [from, to] = [a.from, a.to].map((e) => decodeURIComponent(checkedEpisodeRef(e)));
      if (from === to) throw new ToolRefusal("invalid_input", "Name two different episodes.");
      const r = append("episode_request", person, auth, {
        circle: "continuity",
        refs: [`miadi-chronicle://${from}`, `miadi-chronicle://${to}`],
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key ?? `lineage:${from}:${a.kind}:${to}`,
        approval_state: "awaiting_approval",
        body: { operation: "lineage", episode: from, to, field: a.kind, relation: a.relation, both_ways: a.both_ways },
      });
      return { ...r, approval_url: approvalUrl(r.id) };
    }),
  );

  // ── a finished piece into an episode, from a person's client (jgwill/Miadi#1390) ──

  const fileField = z
    .object({ download_url: z.string().min(1).max(8192), file_id: z.string().min(1).max(500), mime_type: z.string().max(200).optional(), file_name: z.string().max(300).optional() })
    .optional()
    .describe("The file, when your client hands files to tools. Leave it out when you hold the file on a machine: state sha256, bytes and mime_type instead.");
  const deliveriesOf = () => {
    if (!ctx.approval?.deliveries) throw new ToolRefusal("not_implemented", "This connector delivers no media.");
    return ctx.approval.deliveries;
  };

  server.registerTool(
    "request_media_delivery",
    {
      title: "Ask that a finished piece be delivered to an episode",
      description:
        "Ask that one finished piece (a film's version, a song, an image, a PDF) be stored for one Chronicle episode and named in its record. Nothing is stored now: the request keeps the title, type, size and SHA-256, and a person decides on its card. Give the file, or on a machine state its sha256, bytes and mime_type. After the approval the file is read again; when that fails, or when you stated a digest, bring it with deliver_media or with PUT, as get_run_result says (bring_the_file). A film's version must already be listed in its film.json. A recording of a person, a take, a capture or a file of a ceremony is not delivered here. At most 100 MiB.",
      inputSchema: {
        episode: z.string().min(1).describe("miadi-chronicle://<n>, an episode number or its folder."),
        title: z.string().trim().min(1).max(200).describe("The piece's title, on one line, as the episode shows it."),
        nature: z.literal("rendering").describe("rendering: a finished piece. Nothing else is delivered here."),
        file: fileField,
        sha256: z.string().regex(/^[0-9a-fA-F]{64}$/).optional().describe("The file's SHA-256, when no file is given."),
        bytes: z.number().int().positive().optional().describe("The file's size in bytes, when no file is given."),
        mime_type: z.string().max(200).optional().describe("audio/mpeg, video/mp4, image/png and so on. Needed when no file is given."),
        file_name: z.string().max(300).optional().describe("The file's name, when no file is given."),
        name: z.string().regex(/^[a-z0-9][a-z0-9-]{0,79}$/).optional().describe("A short name the piece opens by: lowercase letters, digits and hyphens. Not with film."),
        film: z.string().min(1).max(200).optional().describe("The film's name, when the piece is a version of a film this episode made (list_episode_media lists them)."),
        version: z.string().regex(/^v\d{1,3}$/).optional().describe("The film's version, v3. Needed with film."),
        seconds: z.number().positive().max(86400).optional().describe("How long it plays."),
        made_with: z.string().max(200).optional().describe("What made it."),
        ...base,
      },
      annotations: WRITE,
      _meta: { "openai/fileParams": ["file"] },
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      const deliveries = deliveriesOf();
      if (Boolean(a.film) !== Boolean(a.version)) throw new ToolRefusal("invalid_input", "A film's version is named by both film and version.");
      if (a.film && a.name) throw new ToolRefusal("invalid_input", "A film's version opens by the film's own name. Leave name out.");
      const target: DeliveryTarget = a.film ? { kind: "film_version", film: a.film, version: a.version } : { kind: "piece", ...(a.name ? { name: a.name } : {}) };
      const file = a.file as ClientFile | undefined;
      if (!file && !(a.sha256 && a.bytes && a.mime_type)) throw new ToolRefusal("invalid_input", "Give the file, or its sha256, bytes and mime_type.");
      // The episode is found first, as the person: nothing is read for one they may not see.
      const listing: any = await miadi.get(person.token, `/api/chronicle/episodes/${checkedEpisodeRef(a.episode)}/files`);
      const folder = typeof listing?.episode?.path === "string" ? (listing.episode.path as string) : null;
      if (!folder) throw new ToolRefusal("not_found", `No episode answers to ${a.episode}.`);
      const number: number | null = typeof listing.episode.number === "number" ? listing.episode.number : episodeNumberOf(folder);
      const read = file ? await deliveries.describe(file) : undefined;
      if (read && a.sha256 && a.sha256.toLowerCase() !== read.sha256) throw new ToolRefusal("digest_mismatch", "The file given does not have the sha256 stated.");
      const file_name = file?.file_name ?? a.file_name;
      const piece = {
        target,
        title: a.title,
        sha256: read?.sha256 ?? a.sha256.toLowerCase(),
        bytes: read?.bytes ?? a.bytes,
        mime_type: String(file?.mime_type ?? a.mime_type ?? read?.mime ?? "").split(";")[0].trim().toLowerCase(),
        nature: "rendering",
        ...(file_name ? { file_name } : {}),
      };
      let plan: any;
      try {
        plan = await miadi.post(person.token, `/api/chronicle/episodes/${encodeURIComponent(folder)}/media`, { ...piece, dry_run: true });
      } catch (error) {
        const said = error instanceof MiadiError ? (error.body as { error?: unknown; message?: unknown } | null) : null;
        if (error instanceof MiadiError && error.status > 0 && typeof said?.message === "string") throw new ToolRefusal(String(said.error ?? "miadi_error"), said.message);
        throw error;
      }
      const ref = number === null ? `chronicle:${folder}` : `miadi-chronicle://${number}`;
      if (plan.already) return { state: "already_in_the_episode", episode: ref, address: plan.address, open: plan.open, note: "The episode already holds this very file there. Nothing was asked." };
      const r = append("media_delivery_request", person, auth, {
        circle: "continuity",
        refs: [ref],
        intention: a.intention,
        role: a.role,
        idempotency_key: a.idempotency_key ?? `media:${folder}:${JSON.stringify(target)}:${piece.sha256}`,
        approval_state: "awaiting_approval",
        body: {
          episode: String(number ?? folder),
          ...piece,
          record: plan.record,
          opens_at: plan.open,
          visitors: plan.visitors === true,
          ...(a.seconds ? { seconds: a.seconds } : {}),
          ...(a.made_with ? { made_with: a.made_with } : {}),
          // Where the file was read and when it answered, never its address.
          ...(read ? { file_read: { host: read.host, answered_at: read.answered_at } } : {}),
        },
      });
      if (file) deliveries.remember(r.id, file.download_url);
      return {
        ...r,
        approval_url: approvalUrl(r.id),
        next_action: file ? "Call show_decisions. After the approval, get_run_result says whether the file was read or whether deliver_media must bring it again." : "Call show_decisions. After the approval, get_run_result says how to send the file (bring_the_file).",
      };
    }),
  );

  server.registerTool(
    "deliver_media",
    {
      title: "Bring the file of an approved delivery",
      description:
        "Bring the file of a delivery you asked for with request_media_delivery, once a person approved it and get_run_result says it waits for the file. Give the same file. It is stored only when its size and SHA-256 are the approved ones, then the episode's record names it and you get the address the person opens. Bringing it twice changes nothing. Without a file it answers how to send one from a machine.",
      inputSchema: { request_id: z.string().min(1).max(200).describe("media_delivery_request:<id>"), file: fileField },
      annotations: WRITE,
      _meta: { "openai/fileParams": ["file"] },
    },
    wrap(async (a: any, extra) => {
      const { person, auth } = who(extra);
      requireContribute(auth);
      return deliveriesOf().fromAddress(a.request_id, person, (a.file as ClientFile | undefined)?.download_url);
    }),
  );

  // ── decisions inside the conversation ─────────────────────────────────

  const titleOf = (r: ConnectorRecord): string => {
    const b = r.body as Record<string, any>;
    const t = b.title ?? b.task ?? b.desired_outcome ?? b.reason ?? b.operation ?? b.artefact ?? r.intention ?? r.kind;
    const line = String(t).split("\n")[0].trim();
    return line.length > 120 ? `${line.slice(0, 117)}…` : line;
  };

  const detailOf = (r: ConnectorRecord): string => {
    const shown = { ...r.body } as Record<string, unknown>;
    for (const k of ["markdown", "transcript"]) if (typeof shown[k] === "string") shown[k] = `${(shown[k] as string).length} chars`;
    return JSON.stringify({ ...shown, refs: r.refs.length ? r.refs : undefined }, null, 2);
  };

  const CARD_META = { ui: { prefersBorder: true, csp: { connectDomains: [], resourceDomains: [] } }, "openai/widgetDescription": "Cards for the requests awaiting the person's decision." };
  for (const uri of [DECISIONS_CARD_URI, ...DECISIONS_CARD_EARLIER_URIS]) {
    server.registerResource(
      uri === DECISIONS_CARD_URI ? "miadi-decisions-card" : `miadi-decisions-card-${uri.replace(/\W+/g, "-")}`,
      uri,
      // The same template metadata on the listing and on the read: a host that takes the listing's entry would otherwise see none (jgwill/Miadi#995).
      { title: "Miadi decisions", description: "Requests awaiting a person's decision, decided by the person's own click.", mimeType: "text/html;profile=mcp-app", _meta: CARD_META },
      async () => ({
        contents: [
          {
            uri,
            mimeType: "text/html;profile=mcp-app",
            text: DECISIONS_CARD_HTML,
            _meta: CARD_META,
          },
        ],
      }),
    );
  }

  server.registerTool(
    "show_decisions",
    {
      title: "Show the requests awaiting a decision",
      description:
        "Show the requests that await a person's decision (runs, work proposals, review operations, Deep Diver, episode links, session endings) as cards in the conversation. The person approves, approves with changes, sends back or declines each one with their own click; you cannot decide for them. Call it after making a request, or when the person asks what waits for them. Optionally pass record_id to show one request.",
      inputSchema: { record_id: z.string().optional() },
      annotations: READ,
      _meta: { ui: { resourceUri: DECISIONS_CARD_URI }, "openai/outputTemplate": DECISIONS_CARD_URI, "openai/toolInvocation/invoking": "Gathering requests", "openai/toolInvocation/invoked": "Requests shown" },
    },
    async ({ record_id }: { record_id?: string }, extra: Extra) => {
      try {
        const { person, auth } = who(extra);
        const writer = person.api_tier === "write";
        const waiting = all()
          .filter((r) => isApprovable(r))
          .filter((r) => writer || r.actor.person_id === person.id)
          .filter((r) => record_id ? r.id === record_id : r.approval_state === "awaiting_approval")
          .slice(-20)
          .reverse();
        const canDecide = writer && auth.scopes.includes(SCOPE_APPROVE) && Boolean(ctx.decisionTokens);
        const reason = canDecide
          ? undefined
          : !writer
            ? `Deciding needs Miadi's write tier; ${person.name} has ${person.api_tier ?? "no API tier"}. The requests are listed with their approval pages.`
            : "This sign-in does not allow approving inside this client. Reconnect and tick \"Let me approve requests on cards inside this client\", or use each request's approval page.";
        // Read once for every card of this answer, as the person who would decide (jgwill/Miadi#1301).
        const starts = writer && waiting.some((r) => choosesAccount(r) && r.approval_state === "awaiting_approval") ? await startsOf(person) : undefined;
        const accountOf = (r: ConnectorRecord) => (starts && r.approval_state === "awaiting_approval" ? accountChoiceOf(r, person, starts, planOf(person.id)) : null);
        const decisions = waiting.map((r) => ({
          id: r.id,
          kind: r.kind,
          kind_label: KIND_LABELS[r.kind] ?? r.kind,
          title: versionOf(r) > 1 ? `${titleOf(r)} · version ${versionOf(r)}` : titleOf(r),
          version: versionOf(r),
          by: r.actor.name,
          via: r.actor.client_name,
          created_at: r.created_at,
          circle: r.circle,
          intention: r.intention,
          consequence: consequenceOf(r, providerAuthorizationOf(r), records(), runProvider(r) ? steeringOfCard(runProvider(r)!) : undefined, Boolean(floorRefusal(r, undefined, modelConfig())), accountOf(r)),
          detail: detailOf(r),
          ...(r.kind === "run_request" || r.kind === "work_proposal"
            ? {
                delivery: (r.body as { delivery?: string }).delivery,
                person_words: (r.body as { person_words?: string }).person_words,
                draft_review: ctx.draftReview?.stored(r) ?? null,
              }
            : {}),
          ...(accountOf(r) ? { account_choice: accountOf(r) } : {}),
          ...(isClaudeRouted(r) ? { model_choice: modelChoiceOf(r) } : {}),
          ...(r.kind === "run_request" ? { provider_authorization: authorizationOut(providerAuthorizationOf(r)!) } : {}),
          approval_url: approvalUrl(r.id),
          projection: requestProjection(r, { reviewBase: ctx.approval?.config.reviewUrl, factoryDir: ctx.factoryDir }),
        }));
        const actionable = decisions.filter((d) => d.projection?.stage === "awaiting_decision");
        // Each token is bound to the version its card shows: a card left open while the request is revised cannot approve it (#919).
        const tokens = canDecide ? Object.fromEntries(actionable.filter((r) => r.kind !== "participant_consent_request").map((r) => [r.id, ctx.decisionTokens!.issue(r.id, person.id, auth.clientId, undefined, r.version)])) : {};
        const structured = {
          decisions,
          count: decisions.length,
          awaiting_count: actionable.length,
          can_decide_here: canDecide,
          ...(reason ? { reason } : {}),
          ...(decisions.length ? {} : { message: record_id ? "That request is not awaiting a decision." : "No request is waiting for a decision." }),
        };
        // A client may draw no card, and a card shows nothing to the model: each request is also a line with its own link (jgwill/Miadi#995).
        const lines = decisions.slice(0, 10).map((d) => `- ${d.id} · ${d.kind_label} · ${d.title} · ${d.projection?.label ?? d.projection?.stage ?? "waiting"} · ${d.approval_url}`);
        const text = decisions.length
          ? `${decisions.length} request(s) shown as cards; ${actionable.length} await a decision. ${canDecide ? "The person decides an awaiting request on its card, or on its link if no card appears; do not decide or claim a decision for them." : reason}\n${lines.join("\n")}${decisions.length > lines.length ? `\n… and ${decisions.length - lines.length} more in structuredContent.` : ""}`
          : structured.message!;
        return { structuredContent: structured, content: [{ type: "text" as const, text }], _meta: { [DECISION_TOKENS_META]: tokens } };
      } catch (error) {
        if (error instanceof ToolRefusal) return fail({ error: error.code, message: error.message });
        return fail({ error: "failed", message: error instanceof Error ? error.message : String(error) });
      }
    },
  );

  server.registerTool(
    "decide_request",
    {
      title: "Record the person's decision from a card",
      description:
        "Called by the decisions card when the person clicks Approve, Approve with my changes, Send back, Decline or, for a Mission, Done outside this request (instructions say where the work was done; nothing runs). Requires the card's decision token, which the assistant does not receive.",
      inputSchema: {
        record_id: z.string().min(1),
        decision: z.enum(DECISIONS),
        instructions: z.string().max(20000).optional(),
        account: z.string().max(32).optional().describe("Approve with my changes: the local account the session opens in, from those this person may start in. It wins over the request's."),
        model: z.string().max(80).optional().describe("Approve with my changes: the Claude Code model this mission runs on, from the permitted list. It wins over the request's model and over Jev."),
        task_type: z.enum(TASK_TYPES).optional().describe("Approve with my changes: the task type Jev chooses the model from, in place of the request's."),
        criticality: z.enum(CRITICALITIES).optional().describe("Approve with my changes: the criticality Jev chooses the model from, in place of the request's."),
        decision_token: z.string().min(10).max(200),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
      // A card-only tool renders nothing itself: ChatGPT refuses a widget on a private tool.
      _meta: { ui: { visibility: ["app"] }, "openai/widgetAccessible": true },
    },
    async (a: { record_id: string; decision: Decision; instructions?: string; account?: string; model?: string; task_type?: string; criticality?: string; decision_token: string }, extra: Extra) => {
      try {
        const { person, auth } = who(extra);
        if (!auth.scopes.includes(SCOPE_APPROVE)) throw new ToolRefusal("insufficient_scope", "This sign-in does not allow approving inside this client.");
        requireTier(person, "write");
        if (!ctx.decisionTokens || !ctx.approval) throw new ToolRefusal("unavailable", "In-chat decisions are not configured on this connector.");
        const r = all().find((x) => x.id === a.record_id);
        if (!isApprovable(r)) throw new ToolRefusal("not_found", "No request with that id.");
        if (r.kind === "participant_consent_request") throw new ToolRefusal("forbidden", `Only ${String(r.body.decider_name)} decides this, on the link made for them.`);
        // A stale card or a second client gets where the request stands, not a bare refusal (jgwill/Miadi#889).
        const projectionNow = () => requestProjection(all().find((x) => x.id === r.id) ?? r, { reviewBase: ctx.approval?.config.reviewUrl, factoryDir: ctx.factoryDir });
        const check = ctx.decisionTokens.verify(a.decision_token, r.id, person.id, auth.clientId, undefined, versionOf(r));
        if (check === "stale") {
          throw new ToolRefusal("stale_version", `This card showed an earlier version; the request is now at version ${versionOf(r)}. Show the requests again and decide version ${versionOf(r)}.`, { projection: projectionNow(), approval_url: approvalUrl(r.id) });
        }
        if (check === "expired") {
          // The request does not expire: the card's token did. Its approval page still decides it, and a fresh card does too (#924).
          throw new ToolRefusal("token_expired", "This card's decision token has expired; the request has not. Show the requests again for a fresh card, or decide on its approval page.", {
            projection: projectionNow(),
            approval_url: approvalUrl(r.id),
          });
        }
        if (check !== "ok") throw new ToolRefusal("invalid_token", "This decision did not come from the person's card.");
        const instructions = a.instructions?.trim() || undefined;
        // The account and the model fields take part in the choice, checked as the approval page checks them (jgwill/Miadi#1029, #1301).
        const approving = approvalStateOf(a.decision) === "approved" && r.approval_state === "awaiting_approval" && !isBeingDecided(r.id);
        const starts = choosesAccount(r) && (approving || a.account) ? await startsOf(person) : undefined;
        const fields = approverRoutingOf(r, { account: a.account, model: a.model, task_type: a.task_type, criticality: a.criticality }, modelConfig().permitted, starts ? { person, accounts: starts, own: planOf(person.id).own } : undefined);
        if ("refusal" in fields) throw new ToolRefusal(fields.refusal.code, fields.refusal.message, fields.refusal.permitted ? { permitted: fields.refusal.permitted } : undefined);
        if (fields.routing && a.decision !== "approve_with_changes") throw new ToolRefusal("fields_need_changes", "A field the person set changes the request: decide it with approve_with_changes.");
        const routing = fields.routing;
        if (r.approval_state === "awaiting_approval" && !isBeingDecided(r.id) && ((a.decision === "approve_with_changes" && !routing) || noteRequired(a.decision)) && !instructions) {
          throw new ToolRefusal("instructions_required", noteRequired(a.decision) ?? "Write the changes to apply, or set one of the fields.");
        }
        if (approving && starts && !routing?.account) {
          const why = accountRefusedNow(r, person, starts, planOf(person.id));
          if (why) throw new ToolRefusal("account_not_permitted", why, { approval_url: approvalUrl(r.id) });
        }
        const client = ctx.oauthState.read().clients[auth.clientId];
        const via = `card:${String(client?.client_name ?? auth.clientId).slice(0, 50)}`;
        let decided: Decided;
        try {
          const running = decide(r, person, a.decision, ctx.approval, { instructions, ...(routing ? { routing } : {}), via, expectedVersion: versionOf(r) });
          // A host gives up on a call after about a minute and may send it again; a review create can take longer.
          // Past the bound the answer is the decision, recorded and running, and the card follows it to its outcome (#924).
          const settled = await settleWithin(running, decisionWaitOf(ctx.approval));
          if (settled === STILL_RUNNING) {
            logDecision(ctx.approval, { phase: "answered_running", record: r.id, via, choice: a.decision });
            const decision = approvalStateOf(a.decision);
            const out = {
              record_id: r.id,
              version: versionOf(r),
              decision,
              state: "in_progress",
              recording: true,
              summary: `${decision === "approved" ? "Approved" : "Decided"} by ${person.name}, and still running. The card shows the outcome when it finishes; get_run_result reads it.`,
              projection: projectionNow(),
            };
            return { structuredContent: out, content: [{ type: "text" as const, text: JSON.stringify(out, null, 2) }] };
          }
          decided = settled;
        } catch (error) {
          // No projection here: the card shows this message, and the request still awaits a decision (jgwill/Miadi#926).
          if (error instanceof ProviderChoiceRequired) {
            throw new ToolRefusal("provider_choice_required", `${error.message} Open its approval page: ${approvalUrl(r.id)}`, {
              approval_url: approvalUrl(r.id),
              provider_authorization: authorizationOut(error.authorization),
            });
          }
          if (error instanceof StaleVersion) throw new ToolRefusal("stale_version", error.message, { projection: projectionNow(), approval_url: approvalUrl(r.id) });
          if (error instanceof ModelFloorUnmet) throw new ToolRefusal("model_floor_unmet", error.message, { approval_url: approvalUrl(r.id) });
          // A different decision recorded a moment earlier, by another click or client, is reported with where it stands.
          if (error instanceof DecisionConflict) throw new ToolRefusal("decision_conflict", error.message, { projection: projectionNow() });
          if (error instanceof AlreadyDecided) throw new ToolRefusal("already_decided", error.message, { projection: projectionNow() });
          throw error;
        }
        const { decision, state, receipt, replayed } = decided;
        const projection = projectionNow();
        const summary =
          (replayed ? "Already recorded; nothing ran again. " : "") +
          (decision === "approved"
            ? `Approved by ${(receipt.decided_by as { name?: string } | undefined)?.name ?? person.name}. ${receipt.outcome === "failed" ? "Running it failed; see the receipt." : `Outcome: ${String(receipt.outcome ?? "recorded").replace(/_/g, " ")}.`}`
            : decision === "revision_requested"
              ? `Sent back for revision by ${(receipt.decided_by as { name?: string } | undefined)?.name ?? person.name}.`
              : receipt.decision === "done_elsewhere"
                ? `Done outside this request, as ${(receipt.decided_by as { name?: string } | undefined)?.name ?? person.name} decided. Nothing ran.`
                : `Declined by ${(receipt.decided_by as { name?: string } | undefined)?.name ?? person.name}.`);
        const out = { record_id: r.id, version: versionOf(r), decision, state, summary, receipt, projection, ...(replayed ? { replayed: true } : {}) };
        return { structuredContent: out, content: [{ type: "text" as const, text: JSON.stringify(out, null, 2) }] };
      } catch (error) {
        if (error instanceof ToolRefusal || error instanceof AlreadyDecided) {
          const detail = error instanceof ToolRefusal ? (error.detail as Record<string, unknown> | undefined) : undefined;
          const out = error instanceof AlreadyDecided ? { error: "already_decided", message: error.message } : { error: error.code, message: error.message, ...detail };
          return { isError: true, structuredContent: out, content: [{ type: "text" as const, text: JSON.stringify(out, null, 2) }] };
        }
        return fail({ error: "failed", message: error instanceof Error ? error.message : String(error) });
      }
    },
  );

  return { tools: offered };
}

function asState(e: unknown) {
  if (e instanceof MiadiError) return { state: e.status === 0 ? "unavailable" : e.status === 404 ? "not_found" : `miadi_${e.status}`, body: e.body };
  return { state: "failed", message: e instanceof Error ? e.message : String(e) };
}

function collectBeats(project: any): unknown[] {
  if (!project || typeof project !== "object") return [];
  const out: unknown[] = [];
  const walk = (v: any, depth: number) => {
    if (!v || typeof v !== "object" || depth > 8) return;
    for (const [k, val] of Object.entries(v)) {
      if (/^story_?beats$/i.test(k) && Array.isArray(val)) out.push(...val);
      else walk(val, depth + 1);
    }
  };
  walk(project, 0);
  return out;
}

function icsDate(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

function ics(uid: string, title: string, start: Date, end: Date, agenda: string, attendees: string[]): string {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Miadi//connector//EN",
    "BEGIN:VEVENT",
    `UID:${uid.replace(/[^\w-]/g, "")}@miadi`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(title)}`,
    ...(agenda ? [`DESCRIPTION:${icsText(agenda)}`] : []),
    ...attendees.filter((x) => x.includes("@")).map((x) => `ATTENDEE:mailto:${x}`),
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

/** What get_capabilities reports for each tool. */
export const TOOL_STATUS: Record<string, string> = {
  get_capabilities: "live",
  get_context: "live",
  list_circles: "live",
  get_circle: "live",
  list_sessions: "live, Miadi write tier",
  get_session: "live, Miadi write tier",
  search_sessions: "live, Miadi write tier (searched on Miadi's host; the read stops at 20 s and names what it left)",
  get_evidence: "live",
  read_episode_file: "live (Miadi read tier: an episode's text files; chronicle_foundations_read alone: foundations/<topic>/*.md; up to 512 KiB, paged; read as you, nothing changed)",
  list_episode_media: "live (an episode's films with their versions and which is in force, and the other finished pieces it lists, each with the address a signed-in person opens; read as you; recordings of people, captures and ceremony files are never listed)",
  request_media_delivery: "live, contribute, needs_approval (one finished piece for one episode: keeps its digest, never its bytes; a person decides, then the file is stored and named in the episode; no recording of a person, capture or ceremony file; at most 100 MiB)",
  deliver_media: "live, contribute (the file of an approved delivery, from whoever asked; stored only when it is the approved one)",
  get_evaluations: "live (tracing records and recorded assessments; no provider scores)",
  get_narrative_beats: "live (NCP project beats and candidate beats)",
  review_lookup: "live (video search needs the review token on the connector host)",
  review_versions: "live (carries the transcript's state)",
  get_screenwalk: "live (the Screenwalk Registry read as you: one registration by registry id, miadi-screenwalk:<id> or its page URL, in the registry's schema, or its brief or its moments; paged when large; says whether a review of its video exists)",
  list_screenwalks: "live (the registrations you may see, by the day they were registered, status, coverage, a name or a video)",
  review_transcript_status: "live (read-only: unknown, absent, acquiring, stored, held or failed, with stages, digest, readback, retry schedule, remedy and plain links)",
  ensure_review_transcript: "live, contribute (acquires and stores an existing review's transcript under the authority that covers processing it: write tier or the source's registrant; no decision, no model call, never overwrites)",
  handoff_status: "live",
  list_records: "live",
  get_run_result: "live",
  mission_status: "live (operator details need the Miadi write tier; returns the agent's submitted result)",
  mission_model_preflight: "live, Miadi write tier (static policy; Jev only with consult_jev and a Jev key on the host, otherwise router_unconfigured)",
  provider_capabilities: "live, Miadi write tier",
  search: "live",
  fetch: "live",
  append_observation: "live, contribute",
  list_episode_comments: "live (the comments published on one episode, by media file and position; any written form of the episode's address)",
  comment_on_episode: "live, contribute (publishes a comment in your name on an episode, at a position of a media file when given; when you sit in the episode's Root Circle it is also said there as a turn)",
  list_episode_circles: "live (an episode's talking circles you may see: Root Circle first, your seat, the ceremonies you read, where you may hold one; paged)",
  list_circle_ceremonies: "live (a talking circle's ceremonies you may read, newest first, open or closed, with its members; paged; a private circle you do not sit in is refused)",
  get_ceremony: "live (one ceremony: intentions, circle, episode, what it holds and what you may do there: speak, reply, write its diary)",
  read_ceremony: "live (a ceremony's turns, replies and diary entries, oldest first, full text and authors; a cursor returns only what came after)",
  contribute_to_ceremony: "live, contribute (a turn, a reply under a turn or a diary entry in the one ceremony you name, under Miadi's seat rule; read back, attributed to you, your client and the agent you name; one key writes once; a refusal writes nothing anywhere)",
  open_inquiry: "live, contribute",
  link_records: "live, contribute",
  propose_narrative_beat: "live, contribute",
  record_evaluation: "live, contribute",
  register_source_intent: "live, contribute",
  record_handoff: "live, contribute",
  update_handoff: "live, contribute",
  propose_work: "live, contribute, needs_approval (approving starts the work as a factory run; answers with draft_review)",
  record_intention: "live, contribute, write tier (an intention as a structural tension chart, in your name as steward)",
  read_intention: "live, write tier (one intention with its chart, Mission and revisions, or the list)",
  revise_intention: "live, contribute, write tier, steward only (a new version in your name; a parent cycle is refused)",
  prepare_calendar_event: "live, contribute (draft and .ics only)",
  propose_session_completion: "live, contribute, needs_approval (decision recorded, nothing closed)",
  request_authorized_run: "live, contribute, needs_approval (queues a factory brief once approved; may name a verified provider and a bounded steering grant; answers with draft_review)",
  revise_pending_request: "live, contribute (a waiting or sent-back run or proposal gets its next version; same id, same card; answers with draft_review)",
  get_request_history: "live (every version of a request, oldest first; whoever asked, or the write tier)",
  supersede_pending_requests: "live, contribute (retires named earlier requests still waiting and joins them as earlier versions of the one that stands)",
  request_session_steer: "live, contribute, write tier (one correction to a running agent, forwarded to its runtime: any session you may type into under your standing permission, with no card, or an approved run within its steering grant, else one scoped human decision; get_capabilities.steering says whether the permission is on and whether the transport works now)",
  revoke_session_steering: "live, contribute, write tier (ends your standing permission, stops a run's steering, or stops one steer not yet consumed)",
  request_review_operation: "live, contribute, needs_approval (create also stores the video's YouTube captions as the review's transcript, no model call)",
  request_screenwalk_review: "live, contribute, needs_approval for a create (relates a registered screenwalk to the existing review of its video, or prepares one create request a person approves; never a second review of one video)",
  request_participant_consent: "live, contribute (one question to a person on the record in a withheld video, never for a name only mentioned, answered on a link only they decide on; sends nothing)",
  request_screenwalk_reading: "live, contribute, needs_approval (host provider adapter required; stops at editorial decision)",
  request_reading_import: "live, contribute, needs_approval (exact public import; atomic service contract required)",
  request_deep_diver: "live, contribute, needs_approval",
  link_review_to_episode: "live, contribute, needs_approval",
  save_research: "live, contribute (the whole report, in parts when long; saved on the inquiry shelf with its issue, pushed; private unless an explicit audience of circles and people is named; a delivery that fails part way says each step and the same report again finishes it)",
  get_research_report_template: "live, read (the reusable APA 7 or APA 6 Markdown template and bibliography schema)",
  list_research_artifacts: "live, no API tier needed (the shelf as you may read it: yours, what is shared with you or your circles, or every folder for the write tier; searched, sorted, paged)",
  read_research_artifact: "live, no API tier needed (a shelf folder's manifest and its text files, paged, with sha256 and the commit that holds them; its owner, whom it is shared with, the members of a circle it is shared with, or Miadi's write tier)",
  share_research_artifact: "live, contribute, no API tier needed (the owner shares a shelf report with talking circles and people through Miadi's share door; per-target state, commit and read-back; an episode is not an audience, held on jgwill/Miadi#1237)",
  withdraw_research_share: "live, contribute, no API tier needed (the owner ends a share; it stays in the folder's record, withdrawn)",
  request_inquiry_episode: "live, contribute, needs_approval (weaves a shelf folder into an episode or starts one)",
  request_episode_mint: "live, contribute, needs_approval (a new episode through Miadi's episode door, run once as the approver)",
  request_episode_lineage: "live, contribute, needs_approval (relates two episodes, with the sentence saying why, in the manifest and on the wheel)",
  show_decisions: "live (cards in the conversation; deciding on them needs the write tier and the miadi:approve sign-in)",
  decide_request: "card only: the person's click on a decisions card; not offered to the assistant",
};
