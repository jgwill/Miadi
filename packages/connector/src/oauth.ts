/**
 * OAuth 2.1 for the connector, so ChatGPT (and any MCP client that speaks
 * the MCP authorization spec) can sign a person in.
 *
 * There is no password: a person proves who they are with the Miadi person
 * token they already hold. The sign-in page asks for it once, Miadi says
 * whose it is, and from then on the client holds connector tokens only. A
 * Miadi person token sent directly as a Bearer token is also accepted, so a
 * terminal client (Claude Code, curl) needs no OAuth dance.
 */
import type { Request, Response } from "express";
import type { OAuthServerProvider, AuthorizationParams } from "@modelcontextprotocol/sdk/server/auth/provider.js";
import type { OAuthRegisteredClientsStore } from "@modelcontextprotocol/sdk/server/auth/clients.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import type { OAuthClientInformationFull, OAuthTokens, OAuthTokenRevocationRequest } from "@modelcontextprotocol/sdk/shared/auth.js";
import { InvalidGrantError, InvalidTokenError, ServerError } from "@modelcontextprotocol/sdk/server/auth/errors.js";
import { escapeHtml } from "@miadi/node-service-kit/format";
import { digest, JsonFile, newSecret } from "./store.js";
import { MiadiUnavailable } from "./people.js";

export const SCOPE_READ = "miadi:read";
export const SCOPE_CONTRIBUTE = "miadi:contribute";
/**
 * Decide requests on in-chat approval cards. Granted only when the person ticks
 * it at sign-in and Miadi gives them the write tier; never to a person token
 * used directly as Bearer.
 */
export const SCOPE_APPROVE = "miadi:approve";
export const SCOPES = [SCOPE_READ, SCOPE_CONTRIBUTE, SCOPE_APPROVE];
/** What a person token used directly as Bearer carries: no in-chat approval. */
const DIRECT_SCOPES = [SCOPE_READ, SCOPE_CONTRIBUTE];

/** Who a Miadi person token belongs to, as Miadi itself answers. */
export interface Person {
  id: string;
  name: string;
  /** The Miadi person token, so calls to Miadi are made as this person. */
  token: string;
  /** Miadi's API tier for this person, when the identify function knows it. */
  api_tier?: string | null;
}

export type Identify = (token: string) => Promise<Person | null>;

/** A Research Participant seat (jgwill/Miadi#976): Miadi described it with a participation. */
function isSeat(person: Person | null | undefined): boolean {
  return Boolean(person && (person as { participation?: unknown }).participation);
}

/** A resource URI compared as RFC 8707 and the MCP authorization spec compare it: scheme and host case-folded, no trailing slash. */
export function canonicalResource(uri: string | undefined): string | null {
  if (!uri) return null;
  try {
    const u = new URL(uri);
    const path = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, "") : "";
    return `${u.protocol.toLowerCase()}//${u.host.toLowerCase()}${path}`;
  } catch {
    return null;
  }
}

interface Pending {
  client_id: string;
  params: { state?: string; scopes?: string[]; codeChallenge: string; redirectUri: string; resource?: string };
  created_at: number;
}

interface Grant {
  client_id: string;
  person: Person;
  scopes: string[];
  expires_at: number; // seconds
  resource?: string;
  /** When the person signed in; refreshing ends 90 days after it. */
  signed_in_at?: number;
}

interface CodeGrant extends Grant {
  codeChallenge: string;
  redirectUri: string;
}

interface TokenGrant extends Grant {
  kind: "access" | "refresh";
}

export interface OAuthState {
  clients: Record<string, OAuthClientInformationFull>;
  pending: Record<string, Pending>;
  codes: Record<string, CodeGrant>;
  tokens: Record<string, TokenGrant>;
}

export const emptyOAuthState = (): OAuthState => ({ clients: {}, pending: {}, codes: {}, tokens: {} });

const ACCESS_TTL = 8 * 3600;
const REFRESH_TTL = 90 * 24 * 3600;
const CODE_TTL = 600;
const PENDING_TTL = 1800;
const DIRECT_TTL = 300;
const CLIENT_IDLE = 30 * 24 * 3600;

/**
 * Where a client must send people back to before its sign-in may carry
 * miadi:approve. The in-chat card's protections (a tool hidden from the model,
 * a token kept out of the model's context) are host behaviours; these are the
 * hosts known to keep them.
 */
export const DEFAULT_APPROVE_REDIRECT_HOSTS = ["chatgpt.com", "chat.openai.com"];

const now = () => Math.floor(Date.now() / 1000);

export class MiadiOAuthProvider implements OAuthServerProvider {
  /** What Miadi answered for a person token, kept 5 minutes: direct Bearer use and re-checks of signed-in grants. */
  private readonly direct = new Map<string, { person: Person; until: number }>();
  approveRedirectHosts: string[] = DEFAULT_APPROVE_REDIRECT_HOSTS;

  constructor(
    private readonly state: JsonFile<OAuthState>,
    private readonly identify: Identify,
    /**
     * The issuer as the metadata states it. It goes back on every authorization
     * response as `iss` (RFC 9207), which ChatGPT requires to use its stable
     * callback URL.
     */
    private readonly issuer?: string,
    private readonly confirmPath = "/authorize/confirm",
  ) {}

  get clientsStore(): OAuthRegisteredClientsStore {
    return {
      getClient: (id: string) => this.state.read().clients[id],
      registerClient: (client) => {
        const full = {
          ...client,
          client_id: `miadi-${newSecret(12)}`,
          client_id_issued_at: now(),
        } as OAuthClientInformationFull;
        this.state.update((s) => {
          s.clients[full.client_id] = full;
        });
        return full;
      },
    };
  }

  async authorize(client: OAuthClientInformationFull, params: AuthorizationParams, res: Response): Promise<void> {
    const requestId = newSecret(18);
    this.state.update((s) => {
      prune(s);
      s.pending[requestId] = {
        client_id: client.client_id,
        params: {
          state: params.state,
          scopes: params.scopes,
          codeChallenge: params.codeChallenge,
          redirectUri: params.redirectUri,
          resource: params.resource?.href,
        },
        created_at: now(),
      };
    });
    res.status(200).type("html").send(signInPage({ requestId, client, scopes: wanted(params.scopes), action: this.confirmPath, redirectUri: params.redirectUri, approvable: this.approvable(client) }));
  }

  /** POST from the sign-in page: the person's token, or a refusal. */
  async confirm(req: Request, res: Response): Promise<void> {
    const body = (req.body ?? {}) as Record<string, string>;
    const s = this.state.read();
    const pending = s.pending[body.request_id ?? ""];
    if (!pending || now() - pending.created_at > PENDING_TTL) {
      res.status(400).type("html").send(page("Sign-in expired", "<p>This sign-in request has expired. Start again from your client.</p>"));
      return;
    }
    const client = s.clients[pending.client_id];
    const redirect = new URL(pending.params.redirectUri);
    if (pending.params.state) redirect.searchParams.set("state", pending.params.state);
    if (this.issuer) redirect.searchParams.set("iss", this.issuer);

    if (body.decision === "deny") {
      this.state.update((st) => delete st.pending[body.request_id]);
      redirect.searchParams.set("error", "access_denied");
      res.redirect(302, redirect.href);
      return;
    }

    let person: Person | null;
    try {
      person = await this.identify(String(body.person_token ?? "").trim());
    } catch (error) {
      if (!(error instanceof MiadiUnavailable)) throw error;
      res.status(503).type("html").send(
        signInPage({ requestId: body.request_id, client, scopes: wanted(pending.params.scopes), action: this.confirmPath, redirectUri: pending.params.redirectUri, approvable: this.approvable(client), error: "Miadi could not be reached. Try again in a minute." }),
      );
      return;
    }
    // A seat's token is good for this connector only: the client must name it as the resource (RFC 8707, jgwill/Miadi#976).
    if (person && isSeat(person) && !this.isThisResource(pending.params.resource)) {
      res.status(400).type("html").send(
        signInPage({
          requestId: body.request_id,
          client,
          scopes: wanted(pending.params.scopes),
          action: this.confirmPath,
          redirectUri: pending.params.redirectUri,
          approvable: false,
          error: "This is a Research Participant seat's token. It signs in only for this connector, and this client did not name the connector as the resource it wants a token for.",
        }),
      );
      return;
    }
    if (!person) {
      res
        .status(401)
        .type("html")
        .send(
          signInPage({
            requestId: body.request_id,
            client,
            scopes: wanted(pending.params.scopes),
            action: this.confirmPath,
            redirectUri: pending.params.redirectUri,
            approvable: this.approvable(client),
            error: "Miadi did not recognise that person token.",
          }),
        );
      return;
    }

    let scopes = wanted(pending.params.scopes).filter((x) => x !== SCOPE_APPROVE);
    if (body.contribute !== "on") scopes = scopes.filter((x) => x !== SCOPE_CONTRIBUTE);
    // In-chat approval is opt-in, whatever the client asked for, and only for Miadi's write tier.
    if (body.approve === "on" && person.api_tier === "write" && this.approvable(client)) scopes.push(SCOPE_APPROVE);
    if (!scopes.includes(SCOPE_READ)) scopes.unshift(SCOPE_READ);

    const code = newSecret(24);
    this.state.update((st) => {
      delete st.pending[body.request_id];
      st.codes[digest(code)] = {
        client_id: pending.client_id,
        person,
        scopes,
        expires_at: now() + CODE_TTL,
        resource: pending.params.resource,
        codeChallenge: pending.params.codeChallenge,
        redirectUri: pending.params.redirectUri,
        signed_in_at: now(),
      };
    });
    redirect.searchParams.set("code", code);
    res.redirect(302, redirect.href);
  }

  async challengeForAuthorizationCode(_client: OAuthClientInformationFull, code: string): Promise<string> {
    const grant = this.state.read().codes[digest(code)];
    if (!grant) throw new InvalidGrantError("Unknown authorization code");
    return grant.codeChallenge;
  }

  async exchangeAuthorizationCode(client: OAuthClientInformationFull, code: string): Promise<OAuthTokens> {
    let grant: CodeGrant | undefined;
    this.state.update((s) => {
      grant = s.codes[digest(code)];
      delete s.codes[digest(code)];
    });
    if (!grant || grant.client_id !== client.client_id || grant.expires_at < now()) {
      throw new InvalidGrantError("Authorization code is invalid or expired");
    }
    return this.issue(grant);
  }

  async exchangeRefreshToken(client: OAuthClientInformationFull, refreshToken: string, scopes?: string[]): Promise<OAuthTokens> {
    let grant: TokenGrant | undefined;
    this.state.update((s) => {
      const key = digest(refreshToken);
      grant = s.tokens[key];
      if (grant?.kind === "refresh") delete s.tokens[key];
    });
    if (!grant || grant.kind !== "refresh" || grant.client_id !== client.client_id || grant.expires_at < now()) {
      throw new InvalidGrantError("Refresh token is invalid or expired");
    }
    if (grant.signed_in_at && now() - grant.signed_in_at > REFRESH_TTL) {
      throw new InvalidGrantError("This sign-in is more than 90 days old; sign in again");
    }
    const narrowed = scopes?.length ? grant.scopes.filter((x) => scopes.includes(x)) : grant.scopes;
    return this.issue({ ...grant, scopes: narrowed });
  }

  async verifyAccessToken(token: string): Promise<AuthInfo> {
    const grant = this.state.read().tokens[digest(token)];
    if (grant && grant.kind === "access") {
      if (grant.expires_at < now()) throw new InvalidTokenError("Access token expired");
      // Miadi is asked again (at most every 5 minutes) who the person is now: a
      // revoked token ends the sign-in, and a lost write tier ends in-chat approval.
      let person = grant.person;
      try {
        const fresh = await this.lookup(grant.person.token);
        if (!fresh) throw new InvalidTokenError("Miadi no longer recognises the person behind this sign-in");
        person = fresh;
      } catch (error) {
        if (!(error instanceof MiadiUnavailable)) throw error;
        // A seat fails closed while Miadi cannot say who it is (jgwill/Miadi#976).
        if (isSeat(grant.person)) throw new InvalidTokenError("Miadi cannot be reached to confirm this seat");
        // During a short Miadi outage the sign-in keeps the person as last known.
      }
      if (isSeat(person) && !this.isThisResource(grant.resource)) throw new InvalidTokenError("This seat's sign-in was not made for this connector");
      const scopes = person.api_tier === "write" ? grant.scopes : grant.scopes.filter((x) => x !== SCOPE_APPROVE);
      return info(token, grant.client_id, scopes, grant.expires_at, person, grant.resource);
    }
    // A Miadi person token used directly (terminal clients).
    let person: Person | null;
    try {
      person = await this.lookup(token);
    } catch (error) {
      if (error instanceof MiadiUnavailable) throw new ServerError("Miadi could not be reached; try again shortly");
      throw error;
    }
    if (!person) throw new InvalidTokenError("Unknown token");
    // A seat's Miadi credential never works here as a bearer: it signs in through OAuth, and its client holds only connector tokens (jgwill/Miadi#976).
    if (isSeat(person)) throw new InvalidTokenError("A Research Participant seat signs in through OAuth; its Miadi token is not accepted here directly");
    return info(token, "direct", DIRECT_SCOPES, this.direct.get(digest(token))!.until, person);
  }

  /** Is this the connector's own MCP endpoint, as a resource? Without a known issuer, nothing is. */
  private isThisResource(resource: string | undefined): boolean {
    if (!this.issuer) return false;
    const mine = canonicalResource(new URL("/mcp", this.issuer).href);
    return mine !== null && canonicalResource(resource) === mine;
  }

  /** Miadi's answer for a person token, from the 5-minute cache or fresh. */
  private async lookup(token: string): Promise<Person | null> {
    const key = digest(token);
    const cached = this.direct.get(key);
    if (cached && cached.until > now()) return cached.person;
    const person = await this.identify(token);
    if (person) this.direct.set(key, { person, until: now() + DIRECT_TTL });
    else this.direct.delete(key);
    return person;
  }

  /** May this client's sign-in carry miadi:approve: does it only send people back to a known host? */
  approvable(client?: OAuthClientInformationFull): boolean {
    const uris = client?.redirect_uris ?? [];
    if (!uris.length) return false;
    return uris.every((u) => {
      try {
        const url = new URL(String(u));
        return url.protocol === "https:" && this.approveRedirectHosts.includes(url.hostname);
      } catch {
        return false;
      }
    });
  }

  async revokeToken(_client: OAuthClientInformationFull, request: OAuthTokenRevocationRequest): Promise<void> {
    this.state.update((s) => {
      delete s.tokens[digest(request.token)];
    });
  }

  private issue(grant: Grant): OAuthTokens {
    const access = newSecret();
    const refresh = newSecret();
    this.state.update((s) => {
      prune(s);
      const base = { client_id: grant.client_id, person: grant.person, scopes: grant.scopes, resource: grant.resource, signed_in_at: grant.signed_in_at ?? now() };
      s.tokens[digest(access)] = { ...base, kind: "access", expires_at: now() + ACCESS_TTL };
      s.tokens[digest(refresh)] = { ...base, kind: "refresh", expires_at: now() + REFRESH_TTL };
    });
    return {
      access_token: access,
      token_type: "bearer",
      expires_in: ACCESS_TTL,
      refresh_token: refresh,
      scope: grant.scopes.join(" "),
    };
  }
}

function info(token: string, clientId: string, scopes: string[], expiresAt: number, person: Person, resource?: string): AuthInfo {
  return {
    token,
    clientId,
    scopes,
    expiresAt,
    resource: resource ? new URL(resource) : undefined,
    extra: { person },
  };
}

function wanted(scopes?: string[]): string[] {
  const asked = (scopes ?? []).filter((x) => SCOPES.includes(x));
  return asked.length ? asked : [...SCOPES];
}

function prune(s: OAuthState): void {
  const t = now();
  for (const [k, v] of Object.entries(s.pending)) if (t - v.created_at > PENDING_TTL) delete s.pending[k];
  for (const [k, v] of Object.entries(s.codes)) if (v.expires_at < t) delete s.codes[k];
  for (const [k, v] of Object.entries(s.tokens)) if (v.expires_at < t) delete s.tokens[k];
  // A registered client that holds nothing and was registered over 30 days ago is forgotten.
  const holding = new Set([...Object.values(s.pending), ...Object.values(s.codes), ...Object.values(s.tokens)].map((x) => x.client_id));
  for (const [k, c] of Object.entries(s.clients)) if (!holding.has(k) && t - Number(c.client_id_issued_at ?? 0) > CLIENT_IDLE) delete s.clients[k];
}

function page(title: string, body: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
:root{color-scheme:light dark;--bg:#fbfaf7;--fg:#1d1b18;--muted:#5b5650;--line:#d9d4cc;--accent:#7a4a00}
@media (prefers-color-scheme:dark){:root{--bg:#141311;--fg:#ece8e1;--muted:#b3ada4;--line:#3a3631;--accent:#ffd700}}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif}
main{max-width:34rem;margin:0 auto;padding:2rem 1rem}
h1{font-size:1.4rem;margin:0 0 .5rem}
p,li{color:var(--muted)}
label{display:block;margin:1rem 0 .3rem;font-weight:600}
input[type=password]{width:100%;box-sizing:border-box;padding:.6rem;border:1px solid var(--line);border-radius:.4rem;background:transparent;color:var(--fg);font:inherit}
.row{display:flex;gap:.6rem;margin-top:1.2rem;flex-wrap:wrap}
button{padding:.6rem 1.1rem;border-radius:.4rem;border:1px solid var(--line);background:transparent;color:var(--fg);font:inherit;cursor:pointer}
button.primary{border-color:var(--accent);outline:1px solid var(--accent)}
.err{color:#b00020}
@media (prefers-color-scheme:dark){.err{color:#ff8a80}}
</style></head><body><main>${body}</main></body></html>`;
}

function signInPage(o: {
  requestId: string;
  client?: OAuthClientInformationFull;
  scopes: string[];
  action: string;
  redirectUri?: string;
  approvable?: boolean;
  error?: string;
}): string {
  const name = o.client?.client_name || o.client?.client_id || "An MCP client";
  let host = "";
  try {
    host = o.redirectUri ? new URL(o.redirectUri).host : "";
  } catch {
    /* no host to show */
  }
  const contribute = o.scopes.includes(SCOPE_CONTRIBUTE);
  return page(
    "Sign in to Miadi",
    `<h1>Sign in to Miadi</h1>
<p><strong>${escapeHtml(name)}</strong> asks to use Miadi as you.${host ? ` After you sign in you return to <strong>${escapeHtml(host)}</strong>.` : ""}</p>
<ul>
<li>Read sessions, reviews, episodes, circles and the records people contributed.</li>
${contribute ? "<li>Contribute in your name: observations, inquiries, links, handoffs and proposals. Nothing it proposes runs, publishes or closes without a person's approval.</li>" : ""}
</ul>
${o.error ? `<p class="err" role="alert">${escapeHtml(o.error)}</p>` : ""}
<form method="post" action="${escapeHtml(o.action)}">
<input type="hidden" name="request_id" value="${escapeHtml(o.requestId)}">
<label for="person_token">Your Miadi person token</label>
<input id="person_token" name="person_token" type="password" autocomplete="off" required>
${contribute ? '<label><input type="checkbox" name="contribute" checked> Allow contributions in my name</label>' : ""}
${
  o.approvable
    ? `<label><input type="checkbox" name="approve"> Let me approve requests on cards inside this client</label>
<p>Only for people with Miadi's write tier. Each approval is your own click on a card; the assistant cannot approve for you.</p>`
    : ""
}
<div class="row">
<button class="primary" type="submit" name="decision" value="allow">Sign in</button>
<button type="submit" name="decision" value="deny" formnovalidate>Refuse</button>
</div>
</form>`,
  );
}
