export interface GithubActionsOptions {
  token: string;
  fetch?: typeof fetch;
  /** Default https://api.github.com */
  apiBase?: string;
  /** Default '@miadi/github-actions' */
  userAgent?: string;
  /** Pages followed by `list`. Default 10. */
  maxPages?: number;
  /** Per-request timeout in milliseconds. Default 30000. */
  timeoutMs?: number;
  /** When more pages remain after `maxPages`, return what was read instead of throwing. Default false. */
  allowTruncated?: boolean;
}

export interface RepoRef {
  owner: string;
  repo: string;
}

export interface IssueRef {
  owner: string;
  repo: string;
  number: number;
}

export interface GithubUser {
  login: string;
  [key: string]: unknown;
}

export interface GithubLabel {
  name?: string;
  [key: string]: unknown;
}

export interface GithubIssue {
  id: number;
  node_id: string;
  number: number;
  title: string;
  body: string | null;
  state: string;
  html_url: string;
  user: GithubUser | null;
  labels: Array<GithubLabel | string>;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
  pull_request?: unknown;
  [key: string]: unknown;
}

export interface GithubComment {
  id: number;
  body: string;
  user: GithubUser | null;
  html_url: string;
  created_at: string;
  [key: string]: unknown;
}

export interface GithubReaction {
  id: number;
  content: string;
  user: GithubUser | null;
  created_at: string;
  [key: string]: unknown;
}

export interface GithubMilestone {
  number: number;
  title: string;
  state: string;
  due_on: string | null;
  created_at: string;
  html_url?: string;
  [key: string]: unknown;
}

const REF_PATTERN = /^([A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)\/([A-Za-z0-9._-]+)#(\d+)$/;

/** Status carried by a GithubActionError when no HTTP response arrived (network failure or timeout). */
export const NETWORK_ERROR_STATUS = 0;

function checkName(value: unknown, what: string): string {
  if (typeof value !== "string" || value === "" || value.includes("/") || value === "." || value === "..") {
    throw new Error(`${what} must be a non-empty name without '/', and not '.' or '..', got '${String(value)}'`);
  }
  return value;
}

function checkRepo(r: RepoRef): void {
  if (!r || typeof r !== "object") throw new Error("A repository reference { owner, repo } is required");
  checkName(r.owner, "owner");
  checkName(r.repo, "repo");
}

function checkNumber(n: unknown, what: string): void {
  if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 1) {
    throw new Error(`${what} must be a positive integer, got '${String(n)}'`);
  }
}

function checkIssueRef(r: IssueRef): void {
  checkRepo(r);
  checkNumber(r.number, "Issue number");
}

/** Accepts only the full `owner/repo#123` form. A bare `#123` throws. */
export function parseIssueRef(spec: string): IssueRef {
  const m = REF_PATTERN.exec(typeof spec === "string" ? spec.trim() : "");
  if (!m) {
    throw new Error(`Issue reference must be 'owner/repo#number', got '${String(spec)}'`);
  }
  const ref = { owner: m[1], repo: m[2], number: Number(m[3]) };
  checkName(ref.owner, "owner");
  checkName(ref.repo, "repo");
  checkNumber(ref.number, "Issue number");
  return ref;
}

export const formatIssueRef = (r: IssueRef): string => `${r.owner}/${r.repo}#${r.number}`;

export type GithubActionErrorCode =
  | "network"
  | "timeout"
  | "truncated"
  | "moved"
  | "unexpected-body"
  | "http";

export interface GithubActionErrorInit {
  code?: GithubActionErrorCode;
  documentationUrl?: string;
  location?: string;
  retryAfter?: number;
  rateLimitRemaining?: number;
}

export class GithubActionError extends Error {
  status: number;
  path: string;
  code?: GithubActionErrorCode;
  documentationUrl?: string;
  /** Redirect target when the resource moved (301, 302, 307, 308). */
  location?: string;
  /** Seconds, from the `retry-after` header. */
  retryAfter?: number;
  /** From the `x-ratelimit-remaining` header. */
  rateLimitRemaining?: number;
  /** Set by createSubIssue when the child issue exists but could not be attached. */
  createdIssue?: GithubIssue;
  constructor(message: string, status: number, path: string, init: GithubActionErrorInit = {}) {
    super(message);
    this.name = "GithubActionError";
    this.status = status;
    this.path = path;
    if (init.code) this.code = init.code;
    if (init.documentationUrl) this.documentationUrl = init.documentationUrl;
    if (init.location) this.location = init.location;
    if (init.retryAfter !== undefined) this.retryAfter = init.retryAfter;
    if (init.rateLimitRemaining !== undefined) this.rateLimitRemaining = init.rateLimitRemaining;
  }
}

export interface GithubActions {
  request<T>(method: string, path: string, body?: unknown): Promise<T>;
  list<T>(path: string): Promise<T[]>;
  getIssue(ref: IssueRef): Promise<GithubIssue>;
  createIssue(
    repo: RepoRef,
    input: { title: string; body?: string; labels?: string[]; assignees?: string[] },
  ): Promise<GithubIssue>;
  updateIssue(
    ref: IssueRef,
    patch: {
      title?: string;
      body?: string;
      state?: "open" | "closed";
      state_reason?: "completed" | "not_planned" | "reopened";
      labels?: string[];
      assignees?: string[];
      milestone?: number | null;
    },
  ): Promise<GithubIssue>;
  comment(ref: IssueRef, body: string): Promise<{ id: number; html_url: string }>;
  listComments(ref: IssueRef): Promise<GithubComment[]>;
  listIssueReactions(ref: IssueRef): Promise<GithubReaction[]>;
  listCommentReactions(repo: RepoRef, commentId: number): Promise<GithubReaction[]>;
  getMilestone(repo: RepoRef, number: number): Promise<GithubMilestone>;
  listSubIssues(parent: IssueRef): Promise<GithubIssue[]>;
  addSubIssue(
    parent: IssueRef,
    subIssueId: number,
    opts?: { replaceParent?: boolean },
  ): Promise<GithubIssue>;
  removeSubIssue(parent: IssueRef, subIssueId: number): Promise<GithubIssue>;
  createSubIssue(
    parent: IssueRef,
    input: {
      title: string;
      body?: string;
      repo?: RepoRef;
      labels?: string[];
    },
  ): Promise<{ parent: IssueRef; subIssue: GithubIssue }>;
}

const seg = (s: string | number): string => encodeURIComponent(String(s));
const repoPath = (r: RepoRef): string => {
  checkRepo(r);
  return `/repos/${seg(r.owner)}/${seg(r.repo)}`;
};
const issuePath = (r: IssueRef): string => {
  checkIssueRef(r);
  return `/repos/${seg(r.owner)}/${seg(r.repo)}/issues/${seg(r.number)}`;
};

const MOVED = new Set([301, 302, 307, 308]);

export function createGithubActions(opts: GithubActionsOptions): GithubActions {
  if (!opts || typeof opts.token !== "string" || opts.token === "") {
    throw new Error("createGithubActions requires a token");
  }
  const token = opts.token;
  const doFetch = opts.fetch ?? globalThis.fetch;
  const apiBase = (opts.apiBase ?? "https://api.github.com").replace(/\/+$/, "");
  const apiOrigin = new URL(apiBase).origin;
  const userAgent = opts.userAgent ?? "@miadi/github-actions";
  const maxPages = opts.maxPages ?? 10;
  const timeoutMs = opts.timeoutMs ?? 30000;
  const allowTruncated = opts.allowTruncated ?? false;

  const scrub = (s: string): string => s.split(token).join("***");

  const pathOf = (url: string): string =>
    url.startsWith(apiBase) ? url.slice(apiBase.length) || "/" : url;

  const num = (v: string | null): number | undefined => {
    if (v === null || v.trim() === "") return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };

  async function sendUrl(
    method: string,
    url: string,
    body?: unknown,
  ): Promise<{ data: unknown; link: string | null; status: number }> {
    const headers: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      Authorization: `Bearer ${token}`,
      "User-Agent": userAgent,
    };
    const init: RequestInit = {
      method,
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }
    const shownPath = pathOf(url);
    let res: Response;
    let text = "";
    try {
      res = await doFetch(url, init);
      if (res.status !== 204) text = await res.text();
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "TimeoutError" || name === "AbortError") {
        throw new GithubActionError(
          `GitHub ${method} ${shownPath} failed: timed out after ${timeoutMs}ms`,
          NETWORK_ERROR_STATUS,
          shownPath,
          { code: "timeout" },
        );
      }
      const reason = err instanceof Error ? err.message : String(err);
      throw new GithubActionError(
        scrub(`GitHub ${method} ${shownPath} failed: network error: ${reason}`),
        NETWORK_ERROR_STATUS,
        shownPath,
        { code: "network" },
      );
    }
    if (res.status === 204) return { data: undefined, link: null, status: 204 };

    if (MOVED.has(res.status)) {
      const location = res.headers.get("location") ?? undefined;
      throw new GithubActionError(
        scrub(
          `GitHub ${method} ${shownPath} failed: ${res.status} resource moved${location ? ` to ${location}` : ""} (a renamed or transferred repository?). Not followed.`,
        ),
        res.status,
        shownPath,
        { code: "moved", ...(location ? { location } : {}) },
      );
    }

    let parsed: unknown;
    let parseFailed = false;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parseFailed = true;
      }
    }

    if (!res.ok) {
      const obj = (parsed && typeof parsed === "object" ? parsed : {}) as Record<string, unknown>;
      const apiMessage = typeof obj.message === "string" ? obj.message : "";
      const doc = typeof obj.documentation_url === "string" ? obj.documentation_url : undefined;
      const retryAfter = num(res.headers.get("retry-after"));
      const remaining = num(res.headers.get("x-ratelimit-remaining"));
      throw new GithubActionError(
        scrub(`GitHub ${method} ${shownPath} failed: ${res.status}${apiMessage ? ` ${apiMessage}` : ""}`),
        res.status,
        shownPath,
        {
          code: "http",
          ...(doc ? { documentationUrl: doc } : {}),
          ...(retryAfter !== undefined ? { retryAfter } : {}),
          ...(remaining !== undefined ? { rateLimitRemaining: remaining } : {}),
        },
      );
    }
    if (parseFailed) {
      throw new GithubActionError(
        `GitHub ${method} ${shownPath} failed: ${res.status} unexpected non-JSON response`,
        res.status,
        shownPath,
        { code: "unexpected-body" },
      );
    }
    return { data: parsed, link: res.headers.get("link"), status: res.status };
  }

  function send(method: string, path: string, body?: unknown) {
    if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) {
      throw new GithubActionError(
        `GitHub ${method} refused: path must start with a single '/', got '${scrub(String(path))}'. Absolute URLs are not accepted.`,
        NETWORK_ERROR_STATUS,
        scrub(String(path)),
        { code: "http" },
      );
    }
    return sendUrl(method, apiBase + path, body);
  }

  const nextLink = (link: string | null): string | null => {
    if (!link) return null;
    for (const part of link.split(",")) {
      const m = /<([^>]+)>\s*;\s*rel="next"/.exec(part);
      if (m) return m[1];
    }
    return null;
  };

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    return (await send(method, path, body)).data as T;
  }

  async function list<T>(path: string): Promise<T[]> {
    const out: T[] = [];
    const first =
      typeof path === "string" && /[?&]per_page=/.test(path)
        ? path
        : path + (String(path).includes("?") ? "&" : "?") + "per_page=100";
    let r = await send("GET", first);
    for (let page = 1; ; page++) {
      if (Array.isArray(r.data)) out.push(...(r.data as T[]));
      const next = nextLink(r.link);
      if (!next) return out;
      let origin: string;
      try {
        origin = new URL(next).origin;
      } catch {
        origin = "";
      }
      if (origin !== apiOrigin) {
        throw new GithubActionError(
          scrub(`GitHub GET ${pathOf(apiBase + first)} failed: the next page pointed elsewhere (${next}). Not followed.`),
          r.status,
          first,
          { code: "http" },
        );
      }
      if (page >= maxPages) {
        if (allowTruncated) return out;
        throw new GithubActionError(
          `GitHub GET ${first} failed: more pages remain after maxPages (${maxPages}). Raise maxPages or set allowTruncated.`,
          r.status,
          first,
          { code: "truncated" },
        );
      }
      r = await sendUrl("GET", next);
    }
  }

  const addSubIssue: GithubActions["addSubIssue"] = async (parent, subIssueId, o) => {
    checkNumber(subIssueId, "sub_issue_id");
    return request("POST", `${issuePath(parent)}/sub_issues`, {
      sub_issue_id: subIssueId,
      ...(o?.replaceParent !== undefined ? { replace_parent: o.replaceParent } : {}),
    });
  };

  return {
    request,
    list,
    getIssue: async (ref) => request("GET", issuePath(ref)),
    createIssue: async (repo, input) => request("POST", `${repoPath(repo)}/issues`, input),
    updateIssue: async (ref, patch) => request("PATCH", issuePath(ref), patch),
    comment: async (ref, body) => request("POST", `${issuePath(ref)}/comments`, { body }),
    listComments: async (ref) => list(`${issuePath(ref)}/comments`),
    listIssueReactions: async (ref) => list(`${issuePath(ref)}/reactions`),
    listCommentReactions: async (repo, commentId) => {
      checkNumber(commentId, "commentId");
      return list(`${repoPath(repo)}/issues/comments/${seg(commentId)}/reactions`);
    },
    getMilestone: async (repo, number) => {
      checkNumber(number, "Milestone number");
      return request("GET", `${repoPath(repo)}/milestones/${seg(number)}`);
    },
    listSubIssues: async (parent) => list(`${issuePath(parent)}/sub_issues`),
    addSubIssue,
    removeSubIssue: async (parent, subIssueId) => {
      checkNumber(subIssueId, "sub_issue_id");
      return request("DELETE", `${issuePath(parent)}/sub_issue`, { sub_issue_id: subIssueId });
    },
    async createSubIssue(parent, input) {
      checkIssueRef(parent);
      const target: RepoRef = input.repo ?? { owner: parent.owner, repo: parent.repo };
      const targetPath = repoPath(target);
      const { repo: _repo, ...issueInput } = input;
      let created: GithubIssue;
      try {
        created = await request<GithubIssue>("POST", `${targetPath}/issues`, issueInput);
      } catch (err) {
        if (err instanceof GithubActionError && (err.code === "network" || err.code === "timeout")) {
          const wrapped = new GithubActionError(
            `${err.message}. The issue may have been created in ${target.owner}/${target.repo}; check for it before retrying.`,
            err.status,
            err.path,
            { code: err.code },
          );
          throw wrapped;
        }
        throw err;
      }
      try {
        await addSubIssue(parent, created.id);
      } catch (err) {
        const childRef = formatIssueRef({ ...target, number: created.number });
        const reason = err instanceof Error ? err.message : String(err);
        const cause = err instanceof GithubActionError ? err : undefined;
        const wrapped = new GithubActionError(
          scrub(
            `Issue ${childRef} (${created.html_url}) was created but attaching it to ${formatIssueRef(parent)} failed: ${reason}`,
          ),
          cause?.status ?? NETWORK_ERROR_STATUS,
          cause?.path ?? `${issuePath(parent)}/sub_issues`,
          {
            ...(cause?.code ? { code: cause.code } : {}),
            ...(cause?.documentationUrl ? { documentationUrl: cause.documentationUrl } : {}),
            ...(cause?.retryAfter !== undefined ? { retryAfter: cause.retryAfter } : {}),
            ...(cause?.rateLimitRemaining !== undefined ? { rateLimitRemaining: cause.rateLimitRemaining } : {}),
          },
        );
        wrapped.createdIssue = created;
        throw wrapped;
      }
      return { parent, subIssue: created };
    },
  };
}
