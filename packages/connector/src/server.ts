/**
 * The connector's HTTP surface:
 *
 *   /.well-known/oauth-*        OAuth discovery (MCP authorization spec)
 *   /authorize /token /register /revoke, /authorize/confirm   sign-in
 *   /mcp                        the MCP endpoint (streamable HTTP, stateless; a client with no
 *                               client id is given a session id, kept only to name its tool list)
 *   /health                     liveness, no data
 *
 * Every MCP request carries the signed-in person, and each tool call runs
 * as that person (see tools.ts).
 */
import type { RuntimeDeps } from "./runtime-steer.js";
import { randomUUID } from "node:crypto";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { mcpAuthRouter, createOAuthMetadata, getOAuthProtectedResourceMetadataUrl } from "@modelcontextprotocol/sdk/server/auth/router.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import { requireBearerAuth } from "@modelcontextprotocol/sdk/server/auth/middleware/bearerAuth.js";
import { MiadiOAuthProvider, SCOPES, SCOPE_CONTRIBUTE, SCOPE_READ, emptyOAuthState, type OAuthState } from "./oauth.js";
import type { MiadiPerson } from "./people.js";
import { registerStandingRoutes } from "./standing-page.js";
import { registerTranscriptRoutes } from "./transcript-routes.js";
import { Deliveries, DeliveryRefusal, emptyDeliveryState, type DeliveryState } from "./delivery.js";
import { logDecision, reconcileInterrupted, registerApprovalRoutes, registerConsentRoutes, registerProviderPolicyRoutes, startTranscriptSettling, type ApprovalDeps, page } from "./approve.js";
import { intentionsStorePath, startIntentionsStore } from "./intentions-store.js";
import type { FetchCaptions } from "./captions.js";
import { DecisionTokens } from "./decisions.js";
import { JsonFile, Ledger, ensureStateDir, statePaths } from "./store.js";
import type { ConnectorRecord } from "./records.js";
import { registerTools, type ToolContext } from "./tools.js";
import { ClientLists, clientKeyOf, emptyClientTools, needsSession, type ClientToolsState } from "./client-tools.js";
import { MiadiClient } from "./miadi.js";
import { ReviewClient } from "./reviews.js";
import type { ConnectorConfig } from "./config.js";
import type { TmuxLike } from "./steer.js";
import { readFactoryConfig, runSteering } from "./steering-adapters.js";
import { discoverProviders, type DiscoveryProbe, type ProviderId } from "./providers.js";
import { factoryDir } from "./queue-state.js";
import type { JevAdapter } from "./model-preflight.js";
import { draftReviewService } from "./draft-review.js";
import type { StandardSource } from "./mission-standard.js";
import { VERSION } from "./version.js";
import { shelfIdentity } from "./shelf-identity.js";

export interface ConnectorDeps {
  identify: (token: string) => Promise<MiadiPerson | null>;
  fetchImpl?: typeof fetch;
  /** The factory directory holding queue/ (default /srv/miadi/factory). */
  factoryDir?: string;
  tmuxSessions?: () => string[];
  /** The steering surface (jgwill/Miadi#893); tests inject a fake, production uses tmux. */
  tmux?: TmuxLike;
  /** The account this connector runs in, and the host's door to another account's tmux (jgwill/Miadi#1282); tests inject theirs. */
  ownAccount?: string;
  accountTmux?: (account: string) => TmuxLike;
  /** Provider discovery probes (jgwill/Miadi#893); tests inject fakes. */
  providersProbe?: DiscoveryProbe;
  /** A provider's configured default model and a Jev decider (jgwill/Miadi#913); tests inject fakes. */
  modelOf?: (provider: ProviderId) => string | null;
  jevAdapter?: JevAdapter;
  /** The environment the draft review and the model routing read their keys from (default process.env); tests pass their own (jgwill/Miadi#939, #943). */
  draftReviewEnv?: NodeJS.ProcessEnv;
  /** Where the mission standard comes from (default the prompt store, then the built-in copy); tests pass their own. */
  standardSource?: StandardSource;
  /** Re-peek delay after a steer is typed (default 4000ms; tests pass 0). */
  steerSettleMs?: number;
  /** Where sessions and their steering inboxes live (jgwill/Miadi#930). */
  steeringRuntime?: RuntimeDeps;
  /** Asks the factory runner for a pass now. Its timer is the net (jgwill/Miadi#942). */
  wakeRunner?: () => void;
  /** Where a repository's clone lives on this host, for reading a completion's commits (jgwill/Miadi#993). Default: MIADI_CONNECTOR_CLONES, then the service's own checkout for jgwill/Miadi; tests pass their own. */
  clones?: (repository: string) => string | undefined;
  /** Reads a video's captions for an approved create; the service passes youtubeCaptions, tests their own. */
  captions?: FetchCaptions;
  /** A transcription made on this host from the video's audio, tried when the video has no captions (jgwill/Miadi#995). */
  localTranscription?: FetchCaptions;
  /** The event folder: the review.created facts this connector takes, and the ledger it announces outcomes in (jgwill/Miadi#995). */
  eventsDir?: string;
  /** How long a client's file may send nothing before it is let go (default 30 s; tests pass less). */
  deliveryIdleMs?: number;
  /** Person-token attempts allowed per address in 15 minutes on each sign-in form (default 30). */
  tokenAttemptsPerWindow?: number;
  /** Where decision events go (default: one JSON line on stdout, the service journal); tests collect them (jgwill/Miadi#924). */
  log?: (event: Record<string, unknown>) => void;
}

export function createConnectorApp(config: ConnectorConfig, deps: ConnectorDeps) {
  ensureStateDir(config.stateDir);
  const paths = statePaths(config.stateDir);
  const oauthState = new JsonFile<OAuthState>(paths.oauth, emptyOAuthState);
  const ledger = new Ledger<ConnectorRecord>(paths.ledger);
  // The tool list each client last fetched, so get_capabilities can say when it is older than this version (jgwill/Miadi#1180).
  const clientLists = new ClientLists(new JsonFile<ClientToolsState>(paths.clientTools, emptyClientTools));
  // The issuer string exactly as the metadata states it (URL.href, so with its trailing slash).
  const issuer = new URL(config.publicUrl).href;
  const provider = new MiadiOAuthProvider(oauthState, deps.identify, issuer);
  const miadi = new MiadiClient(config.miadiUrl, deps.fetchImpl);
  const reviews = new ReviewClient(config.reviewUrl, config.reviewToken, deps.fetchImpl);

  const publicUrl = new URL(config.publicUrl);
  const mcpUrl = new URL("/mcp", publicUrl);

  const app = express();
  app.disable("x-powered-by");
  // cloudflared reaches the connector over loopback; only that hop is trusted for the client address.
  app.set("trust proxy", "loopback");

  app.get("/health", (_req, res) => {
    const shelf = shelfIdentity();
    // Only the state and when it was read: the account and the repository stay in the journal.
    res.json({ ok: true, service: "@miadi/connector", version: VERSION, ...(shelf ? { inquiry_github: { state: shelf.state, checked_at: shelf.checked_at } } : {}) });
  });

  // The SDK's metadata, plus RFC 9207: authorization responses carry `iss`.
  // Served before the SDK router so this document is the one clients read.
  const asMetadata = {
    ...createOAuthMetadata({
      provider,
      issuerUrl: publicUrl,
      baseUrl: publicUrl,
      scopesSupported: SCOPES,
      serviceDocumentationUrl: new URL("https://github.com/jgwill/Miadi/tree/main/packages/connector"),
    }),
    authorization_response_iss_parameter_supported: true,
  };
  app.get("/.well-known/oauth-authorization-server", (_req, res) => {
    res.set("cache-control", "no-store").json(asMetadata);
  });

  app.use(
    mcpAuthRouter({
      provider,
      issuerUrl: publicUrl,
      baseUrl: publicUrl,
      resourceServerUrl: mcpUrl,
      scopesSupported: SCOPES,
      resourceName: "Miadi",
      serviceDocumentationUrl: new URL("https://github.com/jgwill/Miadi/tree/main/packages/connector"),
    }),
  );
  // The forms that take a person token are limited per address, and so are
  // failed /mcp authentications (a person token may be sent there directly).
  const attempts = deps.tokenAttemptsPerWindow ?? 30;
  const limitTokens = () => rateLimit({ windowMs: 15 * 60 * 1000, limit: attempts, standardHeaders: "draft-7", legacyHeaders: false });
  const confirmLimit = limitTokens();
  // Only a failed sign-in counts: a person reading a correction again, or deciding, spends nothing (jgwill/Miadi#942).
  const formLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: attempts,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (_req, res) => void res.status(429).type("html").send(page("Too many tries", `<h1>Too many failed tries</h1><p>Too many requests from this address failed, usually with a token Miadi did not recognise. Try again in 15 minutes. Nothing was approved or changed by a try that failed.</p>`)),
  });
  app.use(["/approve", "/records", "/steering"], (req, res, next) => (req.method === "POST" ? formLimit(req, res, next) : next()));
  app.use("/mcp", rateLimit({ windowMs: 15 * 60 * 1000, limit: attempts, skipSuccessfulRequests: true, standardHeaders: "draft-7", legacyHeaders: false }));
  app.post("/authorize/confirm", confirmLimit, express.urlencoded({ extended: false, limit: "16kb" }), (req, res, next) => {
    provider.confirm(req, res).catch(next);
  });
  const draftReview = draftReviewService({ stateDir: config.stateDir, fetchImpl: deps.fetchImpl, adapter: deps.jevAdapter, env: deps.draftReviewEnv, source: deps.standardSource });
  const approvalDeps: ApprovalDeps = {
    config,
    draftReview,
    ledger,
    miadi,
    identify: deps.identify,
    fetchImpl: deps.fetchImpl,
    factoryDir: deps.factoryDir,
    steeringOf: runSteering(() => discoverProviders(deps.providersProbe), () => ({ factory: readFactoryConfig(deps.factoryDir ?? factoryDir()) })),
    tmuxSessions: deps.tmuxSessions,
    tmux: deps.tmux,
    steerSettleMs: deps.steerSettleMs,
    ...(deps.ownAccount ? { ownAccount: deps.ownAccount } : {}),
    ...(deps.accountTmux ? { accountTmux: deps.accountTmux } : {}),
    ...(deps.steeringRuntime ? { steeringRuntime: deps.steeringRuntime } : {}),
    ...(deps.wakeRunner ? { wakeRunner: deps.wakeRunner } : {}),
    ...(deps.captions ? { captions: deps.captions } : {}),
    ...(deps.localTranscription ? { localTranscription: deps.localTranscription } : {}),
    ...(deps.eventsDir ? { eventsDir: deps.eventsDir } : {}),
    log: deps.log,
    modelRouting: { adapter: deps.jevAdapter, env: deps.draftReviewEnv, fetchImpl: deps.fetchImpl, providersProbe: deps.providersProbe, modelOf: deps.modelOf },
  };
  // A run the connector was recording when it last stopped is failed now, so a person may run it again (#924).
  reconcileInterrupted(approvalDeps);
  startTranscriptSettling(approvalDeps);
  // Every intention's chart, with its steward and Missions, as one store Asterion projects privately (rispecs/factory-charts step 4).
  startIntentionsStore(ledger, intentionsStorePath(paths.ledger), (event) => logDecision(approvalDeps, { phase: "intentions_store", ...event }));
  const deliveries = new Deliveries({
    ledger,
    state: new JsonFile<DeliveryState>(paths.deliveries, emptyDeliveryState),
    miadiUrl: config.miadiUrl,
    publicUrl: config.publicUrl,
    ...(config.deliveryFileHosts ? { hosts: config.deliveryFileHosts } : {}),
    ...(config.deliveryMaxBytes ? { maxBytes: config.deliveryMaxBytes } : {}),
    ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
    ...(deps.deliveryIdleMs ? { idleMs: deps.deliveryIdleMs } : {}),
    log: (event) => logDecision(approvalDeps, event),
  });
  approvalDeps.deliveries = deliveries;
  registerApprovalRoutes(app, approvalDeps);
  registerTranscriptRoutes(app, approvalDeps, config.publicUrl);
  registerProviderPolicyRoutes(app, approvalDeps);
  registerStandingRoutes(app, approvalDeps);
  const decisionTokens = new DecisionTokens(config.stateDir, config.decisionTokenTtl);
  approvalDeps.consentLink = (id) => `${config.publicUrl}/consent/${encodeURIComponent(id)}?k=${decisionTokens.consentKey(id)}`;
  registerConsentRoutes(app, approvalDeps, (id, key) => decisionTokens.consentKeyOk(id, key));

  const bearer = requireBearerAuth({
    verifier: provider,
    requiredScopes: [SCOPE_READ],
    resourceMetadataUrl: getOAuthProtectedResourceMetadataUrl(mcpUrl),
  });
  // A 401's scope is the list a client asks for at sign-in (MCP scope selection,
  // step 1). Claude asks for exactly that list, so naming only miadi:read gave
  // every Claude sign-in read alone. /mcp still requires only miadi:read; the
  // sign-in page lets the person leave contributions off.
  const asked = `scope="${[SCOPE_READ, SCOPE_CONTRIBUTE].join(" ")}"`;
  const auth: express.RequestHandler = (req, res, next) => {
    const set = res.set.bind(res) as (field: string, value?: unknown) => express.Response;
    res.set = ((field: unknown, value?: unknown) =>
      field === "WWW-Authenticate" && typeof value === "string"
        ? set(field, value.replace(/scope="[^"]*"/, asked))
        : set(field as string, value)) as typeof res.set;
    bearer(req, res, next);
  };

  const handle = async (req: express.Request, res: express.Response) => {
    // What a host asks for to draw the card, for the journal: a blank card is otherwise invisible from here (jgwill/Miadi#939).
    const rpc = (req.body ?? {}) as { method?: unknown; params?: { uri?: unknown; name?: unknown } };
    if (rpc.method === "resources/read") logDecision(approvalDeps, { phase: "card_template_read", uri: String(rpc.params?.uri ?? "").slice(0, 120) });
    if (rpc.method === "tools/call" && rpc.params?.name === "show_decisions") logDecision(approvalDeps, { phase: "show_decisions" });
    // Whose tool list this request concerns: its OAuth client, else the session id given at initialize. A client
    // with no client id (a person token used directly) is given one there and sends it back on what follows; the
    // endpoint keeps no session for it.
    const methods = (Array.isArray(req.body) ? req.body : [req.body]).map((m: { method?: unknown } | null) => String(m?.method ?? ""));
    const clientId = (req as express.Request & { auth?: { clientId?: string } }).auth?.clientId;
    const sent = req.headers["mcp-session-id"];
    let sessionId = typeof sent === "string" ? sent : undefined;
    if (needsSession(clientId) && methods.includes("initialize")) {
      sessionId = randomUUID();
      res.setHeader("Mcp-Session-Id", sessionId);
    }
    const listKey = clientKeyOf(clientId, sessionId);
    const ctx: ToolContext = {
      config,
      miadi,
      reviews,
      ledger,
      oauthState,
      factoryDir: deps.factoryDir,
      approval: approvalDeps,
      decisionTokens,
      tmux: deps.tmux,
      tmuxSessions: deps.tmuxSessions,
      providersProbe: deps.providersProbe,
      modelOf: deps.modelOf,
      jevAdapter: deps.jevAdapter,
      draftReview,
      steerSettleMs: deps.steerSettleMs,
      ...(deps.ownAccount ? { ownAccount: deps.ownAccount } : {}),
      ...(deps.accountTmux ? { accountTmux: deps.accountTmux } : {}),
      ...(deps.steeringRuntime ? { steeringRuntime: deps.steeringRuntime } : {}),
      ...(deps.wakeRunner ? { wakeRunner: deps.wakeRunner } : {}),
      ...(deps.clones ? { clones: deps.clones } : {}),
      clientTools: { lists: clientLists, key: listKey },
    };
    const server = new McpServer({ name: "miadi", version: VERSION }, { instructions: INSTRUCTIONS });
    const { tools: offered } = registerTools(server, ctx);
    if (methods.includes("tools/list")) clientLists.listed(listKey, VERSION, offered);
    else if (methods.includes("tools/call")) clientLists.called(listKey, VERSION);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on("close", () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (error) {
      if (!res.headersSent) {
        res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal error" }, id: null });
      }
      console.error("[connector] /mcp", error);
    }
  };

  app.post("/mcp", auth, express.json({ limit: "4mb" }), handle);
  // The file of an approved delivery, from an agent on a machine (jgwill/Miadi#1390). Who sends it and what it answers
  // are settled before a byte is read; Miadi compares the bytes with what was approved.
  app.use("/deliveries", rateLimit({ windowMs: 15 * 60 * 1000, limit: attempts, skipSuccessfulRequests: true, standardHeaders: "draft-7", legacyHeaders: false }));
  app.put("/deliveries/:id", auth, async (req, res) => {
    const signed = (req as express.Request & { auth?: AuthInfo }).auth;
    res.set("cache-control", "no-store");
    try {
      if (!signed?.scopes.includes(SCOPE_CONTRIBUTE)) throw new DeliveryRefusal("insufficient_scope", `This sign-in may read and not contribute (${SCOPE_CONTRIBUTE}).`, 403);
      const length = Number(req.headers["content-length"] ?? NaN);
      const done = await deliveries.fromBody(String(req.params.id), signed.extra?.person as MiadiPerson, req, Number.isFinite(length) ? length : undefined);
      res.status(done.already ? 200 : 201).json(done);
    } catch (error) {
      if (res.headersSent) return;
      if (error instanceof DeliveryRefusal) return void res.status(error.status).json({ error: error.code, message: error.message, ...(error.detail ? { detail: error.detail } : {}) });
      console.error("[connector] /deliveries", error instanceof Error ? error.message : "failed");
      res.status(500).json({ error: "failed", message: "The delivery failed here. Nothing was kept; send the file again." });
    }
  });
  app.get("/mcp", auth, (_req, res) => {
    res.status(405).set("Allow", "POST").json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed" }, id: null });
  });
  app.delete("/mcp", auth, (_req, res) => {
    res.status(405).set("Allow", "POST").json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed" }, id: null });
  });

  return { app, provider, ledger };
}

export const INSTRUCTIONS = `Miadi is a relational software factory: agent sessions, Miadi reviews of screenwalks, Chronicle episodes, talking circles and the five accountable circles (Story, Stewardship, Engineering, Evaluation, Continuity) across three domains (Creative, Ceremonial, Engineering).

Start with get_capabilities: it says who you are signed in as, which tools are live, and which return not_implemented. When its answer carries client_tools, the tool list your client holds is older than this server or not recorded: a tool named there is offered by the server and cannot be called from your client until a person makes it fetch the list again. Tell the person the sentence it gives, and use what until_refresh names meanwhile.

Every tool is offered on every connection. A client that loads tools on demand shows only those its last tool search matched: a tool you do not see is not missing. Search for it by its exact name, get_capabilities first, before telling the person a tool is absent. The main reads are get_capabilities, get_context, search, fetch, list_records, list_sessions, search_sessions, get_session, review_lookup, get_screenwalk, list_screenwalks, read_episode_file, list_episode_media and show_decisions.

Rules every tool keeps:
- Every record names the person who made it, with a claim category: observed, hypothesis, desired_future, fiction or verified_implementation. Keep fiction and desired futures apart from what was observed.
- To correct a session that already runs, call request_session_steer with session and the person's words. Under the person's standing permission (get_capabilities.steering.standing_permission) it is sent at once, with no card and no approval. When your tool list still requires run_request, put the session there: \`session:<name>\`.
- Requests (runs, work proposals, review operations, Deep Diver, review-to-episode links, inquiry-to-episode weaves, session completion) are recorded as awaiting_approval. Nothing runs, publishes or closes until a person decides. After making a request, call show_decisions: it shows the request as a card in the conversation, where the person decides with their own click (or follows its approval page). Never claim a decision the card has not reported. The person may approve, approve with changes (their instructions are carried into what runs), send it back for revision with instructions (approval_state revision_requested; read the instructions with get_run_result and revise it in place with revise_pending_request), or decline.
- A new or revised run or work proposal answers with draft_review: the aspects of the mission standard to revise, each with why, the question to settle and who can settle it. Read it before show_decisions. It carries no verdict, it advises and blocks nothing, and next_action says what to do. Answer what your conversation holds, ask the person the rest, then revise. preferences lists the person's standing preferences for you to apply. Fill delivery with the one exact place the result lands, and person_words with the person's own words, verbatim, for anything credited to them.
- A mission is revised, never re-requested: to change a run or work proposal that still awaits a decision, call revise_pending_request with its id and the version you read (expected_version). It keeps one id, one approval page and one card; get_request_history shows every version. A new request_authorized_run or propose_work is for a new mission only. Requests made earlier as separate versions are joined with supersede_pending_requests, naming their exact ids, only when the person names or confirms them.
- For academic research, call get_research_report_template first. Verify the sources and use the APA edition and bibliography the report requires. Deliver with save_research, in parts when long, and verify the saved document against its receipt. Replace any ChatGPT citation or media markers with portable citations and links before delivery.
- A review's transcript is acquired by ensure_review_transcript, for a review made anywhere. It needs no decision and no pasted text, takes the video's own captions, or transcribes its audio on the Miadi host when the video has none, never overwrites and calls no model service. review_lookup and review_versions carry the transcript's state (unknown, absent, acquiring, stored, held or failed). review_transcript_status follows a job, and every answer carries plain links that work when no card is shown.
- A registered screenwalk is read with get_screenwalk, by its registry id, miadi-screenwalk:<id> or its page URL, and the registrations are listed with list_screenwalks. What it returns is the Screenwalk Registry's own record, read as the signed-in person: the canonical video, the names and where they stand, and the inventory already prepared (question sets, segments, purpose lists, relations). That inventory is not a review and not a transcript, and nothing copies it into a review. request_screenwalk_review is the one step from a registration to its review: it relates the registration to the review that already exists for its video, or prepares one create request that a person approves. Never ask the person to copy a YouTube URL that a registration already holds.
- An episode's films and other finished media are found with list_episode_media. Give the person the open address it returns, never a storage address. Recordings of people, captures and ceremony files are not offered by any tool.
- A finished piece the person wants in an episode is delivered with request_media_delivery: it stores nothing, a person decides on the card, and deliver_media brings the file afterwards when the approval did not find it. Only a finished piece: never a recording of a person, a take, a capture or a ceremony's file.
- An unknown id is answered as not found, never invented. A missing backing service is answered as unavailable.
- Use the miadi-review:<uuid>, miadi-chronicle://<n>, miadi-screenwalk:<id>, owner/repo#n and session:<uuid> reference forms.`;
