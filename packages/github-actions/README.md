# @miadi/github-actions

The one shared way for Miadi services to act on GitHub. It sits under the Miadi app and any service that creates issues, sub-issues, comments or reads reactions and milestones, so headers, errors and pagination are written once. Typed, no runtime dependencies, uses the global `fetch` (Node 20.19+).

```ts
import { createGithubActions, parseIssueRef } from "@miadi/github-actions";

const gh = createGithubActions({ token: process.env.GITHUB_TOKEN! });
const parent = parseIssueRef("owner/repo#12");
const { subIssue } = await gh.createSubIssue(parent, { title: "Step one" });
```

## Options

| option | default | meaning |
|---|---|---|
| `token` | required | Sent only as `Authorization: Bearer`, and only to `apiBase`'s origin. Never appears in an error. |
| `fetch` | global `fetch` | Inject a fetch for tests. |
| `apiBase` | `https://api.github.com` | GitHub Enterprise base URL. |
| `userAgent` | `@miadi/github-actions` | `User-Agent` header. |
| `maxPages` | `10` | Pages `list` follows, 100 items each. |
| `allowTruncated` | `false` | When pages remain after `maxPages`, return what was read instead of throwing. |
| `timeoutMs` | `30000` | Per-request timeout. |

Every request sends `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`, `Authorization`, `User-Agent`, and `Content-Type: application/json` when there is a body. Every request is made with `redirect: 'manual'`.

## Behaviour

- `request(method, path, body?)` returns parsed JSON, or `undefined` on 204. `path` must start with `/`. An absolute URL is refused and nothing is sent.
- `list(path)` adds `per_page=100` and follows `Link: rel="next"` only when it points at `apiBase`'s origin. Otherwise it throws. If pages remain after `maxPages` it throws `code: 'truncated'`, unless `allowTruncated` is set.
- Repositories are `RepoRef` (`{ owner, repo }`), issues are `IssueRef` (`{ owner, repo, number }`). Owner and repo must be non-empty, contain no `/`, and not be `.` or `..`.
- Issues: `getIssue(ref)`, `createIssue(repo, input)`, `updateIssue(ref, patch)` (title, body, state, state_reason, labels, assignees, milestone or `null`), `comment(ref, body)`, `listComments(ref)`.
- Reactions and milestones: `listIssueReactions(ref)`, `listCommentReactions(repo, commentId)`, `getMilestone(repo, number)`.
- Sub-issues: `listSubIssues`, `addSubIssue`, `removeSubIssue`, `createSubIssue`. GitHub identifies a sub-issue by its numeric `id`, not its number.
- `createSubIssue` creates the issue (in `input.repo`, else the parent's repository), then attaches it. If attaching fails, the thrown error names the created issue (number and URL) and carries it as `error.createdIssue`. The issue is not deleted. If the create request itself fails with a network error or timeout, the message says the issue may have been created and should be checked before retrying.
- `parseIssueRef` accepts only `owner/repo#123` and throws on a bare `#123`. `formatIssueRef` is its inverse.

## Errors

Every failure of a request is a `GithubActionError` with `status`, `path` and `code`. The message names the method, the path and the status, and never contains the token.

| code | meaning |
|---|---|
| `http` | Non-2xx response. `documentationUrl`, `retryAfter` (seconds) and `rateLimitRemaining` are set when GitHub sent them. |
| `moved` | 301, 302, 307 or 308, not followed. `location` holds the target, for example a renamed repository. |
| `unexpected-body` | A 2xx response whose body is not JSON. |
| `truncated` | `list` stopped at `maxPages` with pages remaining. |
| `network` | No response arrived. `status` is `NETWORK_ERROR_STATUS` (0). |
| `timeout` | `timeoutMs` elapsed. `status` is `NETWORK_ERROR_STATUS`. |
