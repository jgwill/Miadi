// What GitHub's repository webhook says of a pull request, as a fact (jgwill/Miadi#1461). The name follows
// jgwill/Miadi#1111: `<provider>.<source>.<native event>`.
//
// The key names the fact and not GitHub's delivery: the repository, the number, the action, the time GitHub
// gives to the change and the commit at its head. The same act delivered twice, or by two webhooks, is one fact.
//
// Anybody may open a pull request on a public repository, so its title and its branch are words from outside.
// They are kept in `heard.outside`, and the address is made here from the repository and the number.

import { randomUUID } from "node:crypto";

import { SCHEMA_VERSION, type HookEventEnvelope } from "./envelope";
import { outsideLine, type HeardFact } from "./heard";
import { deriveServiceIdempotencyKey } from "./service-events";

export const GITHUB_REPOSITORIES = "github.repositories";
export const PULL_REQUEST_ACTIONS = ["opened", "reopened", "edited", "synchronize", "ready_for_review", "converted_to_draft", "closed"] as const;
export type PullRequestAction = (typeof PULL_REQUEST_ACTIONS)[number];
export const PULL_REQUEST_EVENTS = PULL_REQUEST_ACTIONS.map((action) => `${GITHUB_REPOSITORIES}.pull_request.${action}` as const);

export type PullRequestPayload = {
  heard: HeardFact;
  pull_request: { repository: string; number: number; action: PullRequestAction; draft: boolean; merged: boolean; head: string };
  /** GitHub's id for this delivery, kept to find it in GitHub's list. Not the fact's identity. */
  delivery?: string;
};

const REPOSITORY = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/;
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9_-]{0,63})(?:\[bot\])?$/;
const COMMIT = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;
const DELIVERY = /^[A-Za-z0-9-]{1,64}$/;
const TITLE_CHARS = 200;
const BRANCH_CHARS = 100;

function whatHappened(action: PullRequestAction, draft: boolean, merged: boolean, rebased: boolean): string {
  if (action === "opened") return draft ? "opened as a draft" : "opened";
  if (action === "closed") return merged ? "merged" : "closed without merging";
  if (action === "edited" && rebased) return "changed: its base branch";
  return { reopened: "opened again", edited: "changed: its text", synchronize: "changed: new commits", ready_for_review: "marked ready", converted_to_draft: "turned back into a draft" }[action];
}

/**
 * One delivery of the repository webhook, as a fact, or the reason it is not one. `ignored`: a true delivery
 * that is no fact here (another event, or an action such as a label). The signature is the door's to check.
 */
export function normalizeGitHubPullRequest(
  native: unknown,
  ctx: { event: string | null; received_at: string; delivery?: string | null; captured_by?: string },
): { envelope: HookEventEnvelope } | { ignored: string } | { error: string } {
  if (ctx.event !== "pull_request") return { ignored: "not a pull request" };
  const body = native as Record<string, any> | null;
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "the delivery must be a JSON object" };
  const action = PULL_REQUEST_ACTIONS.find((one) => one === body.action);
  if (!action) return { ignored: "an action that is no fact here" };
  const repository = body.repository?.full_name;
  if (typeof repository !== "string" || !REPOSITORY.test(repository)) return { error: "repository.full_name must be owner/name" };
  const pr = body.pull_request;
  const number = pr?.number;
  if (typeof number !== "number" || !Number.isSafeInteger(number) || number < 1) return { error: "pull_request.number must be a positive integer" };
  const login = body.sender?.login;
  if (typeof login !== "string" || !LOGIN.test(login)) return { error: "sender.login must be a GitHub account" };
  const head = pr.head?.sha;
  if (typeof head !== "string" || !COMMIT.test(head)) return { error: "pull_request.head.sha must be a commit" };
  const at = typeof pr.updated_at === "string" && pr.updated_at.length <= 40 ? Date.parse(pr.updated_at) : Number.NaN;
  if (Number.isNaN(at)) return { error: "pull_request.updated_at must be a time" };

  const happened = new Date(at).toISOString();
  const draft = pr.draft === true;
  const merged = action === "closed" && pr.merged === true;
  // Public only when GitHub says so: an absent word is not a yes.
  const audience = body.repository.private === false ? "public" : "restricted";
  const outside: Record<string, string> = {};
  if (audience === "public") {
    const [title, branch] = [outsideLine(pr.title, TITLE_CHARS), outsideLine(pr.head?.ref, BRANCH_CHARS)];
    if (title) outside.title = title;
    if (branch) outside.branch = branch;
  }
  const exact = `${repository}#${number}`;
  const event = `${GITHUB_REPOSITORIES}.pull_request.${action}`;
  const payload: PullRequestPayload = {
    heard: {
      happened_at: happened,
      what: whatHappened(action, draft, merged, Boolean(body.changes?.base)),
      subject: `pull request ${exact}`,
      about: [repository, exact],
      by: { account: `github:${login}` },
      address: `https://github.com/${repository}/pull/${number}`,
      audience,
      ...(Object.keys(outside).length ? { outside } : {}),
    },
    pull_request: { repository, number, action, draft, merged, head },
    ...(ctx.delivery && DELIVERY.test(ctx.delivery) ? { delivery: ctx.delivery } : {}),
  };
  return {
    envelope: {
      id: randomUUID(),
      schema_version: SCHEMA_VERSION,
      source: { kind: "service", service: GITHUB_REPOSITORIES },
      native_event: "pull_request",
      canonical_event: event,
      trace_id: `${GITHUB_REPOSITORIES}:pull_request:${exact.toLowerCase()}`,
      captured_at: ctx.received_at,
      captured_by: ctx.captured_by ?? "miadi-github-door",
      payload,
      idempotency_key: deriveServiceIdempotencyKey({ service: GITHUB_REPOSITORIES, event, subject: `${exact.toLowerCase()}:${happened}:${head}` }),
    },
  };
}
