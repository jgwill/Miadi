import test from "node:test";
import assert from "node:assert/strict";

import {
  createGithubActions,
  parseIssueRef,
  formatIssueRef,
  GithubActionError,
  NETWORK_ERROR_STATUS,
} from "../dist/index.js";

const TOKEN = "ghp_SECRET_TOKEN_123";

function json(status, body, headers = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status, headers });
}

function mock(responder) {
  const calls = [];
  const fn = async (url, init = {}) => {
    const call = {
      url: String(url),
      method: init.method,
      headers: init.headers,
      redirect: init.redirect,
      body: init.body === undefined ? undefined : JSON.parse(init.body),
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fn, calls };
}

const make = (m, extra = {}) => createGithubActions({ token: TOKEN, fetch: m.fn, ...extra });
const parent = { owner: "acme", repo: "app", number: 7 };

test("sends the required headers and the token only in Authorization", async () => {
  const m = mock(() => json(200, { id: 1 }));
  await make(m).request("POST", "/repos/acme/app/issues", { title: "t" });
  assert.ok(m.calls[0].headers);
  const c = m.calls[0];
  assert.equal(c.url, "https://api.github.com/repos/acme/app/issues");
  assert.equal(c.headers.Accept, "application/vnd.github+json");
  assert.equal(c.headers["X-GitHub-Api-Version"], "2022-11-28");
  assert.equal(c.headers.Authorization, `Bearer ${TOKEN}`);
  assert.equal(c.headers["User-Agent"], "@miadi/github-actions");
  assert.equal(c.headers["Content-Type"], "application/json");
  for (const [k, v] of Object.entries(c.headers)) {
    if (k !== "Authorization") assert.ok(!String(v).includes(TOKEN), `${k} leaks token`);
  }
  assert.ok(!c.url.includes(TOKEN));
});

test("no Content-Type without a body; custom userAgent and apiBase apply", async () => {
  const m = mock(() => json(200, {}));
  await make(m, { userAgent: "x/1", apiBase: "https://ghe.example/api/" }).request("GET", "/a");
  assert.equal(m.calls[0].headers["Content-Type"], undefined);
  assert.equal(m.calls[0].headers["User-Agent"], "x/1");
  assert.equal(m.calls[0].url, "https://ghe.example/api/a");
});

test("parseIssueRef accepts the full form and refuses the rest", () => {
  assert.deepEqual(parseIssueRef("jgwill/Miadi#685"), { owner: "jgwill", repo: "Miadi", number: 685 });
  assert.deepEqual(parseIssueRef("a/b.c_d-e#1"), { owner: "a", repo: "b.c_d-e", number: 1 });
  assert.equal(formatIssueRef({ owner: "a", repo: "b", number: 3 }), "a/b#3");
  for (const bad of ["#123", "a/../#1", "a/..#1", "a/.#1", "123", "a/b", "a/b#", "a/b#0", "a/b#x", "a#1", "", "a/b/c#1"]) {
    assert.throws(() => parseIssueRef(bad), /owner\/repo#number|positive|non-empty/, bad);
  }
});

test("list follows Link rel=next across 3 pages with per_page=100", async () => {
  const base = "https://api.github.com/repos/acme/app/issues/7/comments";
  const m = mock((_c, i) => {
    const link = i < 2 ? `<${base}?per_page=100&page=${i + 2}>; rel="next", <${base}?page=9>; rel="last"` : "";
    return json(200, [{ id: i * 2 }, { id: i * 2 + 1 }], link ? { link } : {});
  });
  const out = await make(m).listComments(parent);
  assert.equal(out.length, 6);
  assert.equal(m.calls.length, 3);
  assert.equal(m.calls[0].url, `${base}?per_page=100`);
  assert.ok(m.calls[2].url.endsWith("page=3"));
});

const endless = (_c, i) =>
  json(200, [{ id: i }], { link: `<https://api.github.com/x?page=${i + 2}>; rel="next"` });

test("list returns what it has at maxPages when allowTruncated", async () => {
  const m = mock(endless);
  const out = await make(m, { maxPages: 2, allowTruncated: true }).list("/x");
  assert.equal(out.length, 2);
  assert.equal(m.calls.length, 2);
});

test("list throws code 'truncated' when pages remain after maxPages", async () => {
  const m = mock(endless);
  await assert.rejects(make(m, { maxPages: 2 }).list("/x"), (err) => {
    assert.ok(err instanceof GithubActionError);
    assert.equal(err.code, "truncated");
    return true;
  });
  assert.equal(m.calls.length, 2);
});

test("list ending exactly at maxPages is not truncated", async () => {
  const m = mock((_c, i) =>
    json(200, [{ id: i }], i === 0 ? { link: '<https://api.github.com/x?page=2>; rel="next"' } : {}),
  );
  assert.equal((await make(m, { maxPages: 2 }).list("/x")).length, 2);
});

test("a next link to a foreign origin is not followed and the token is not sent there", async () => {
  const m = mock(() => json(200, [{ id: 1 }], { link: '<https://evil.example/steal?page=2>; rel="next"' }));
  await assert.rejects(make(m).list("/x"), (err) => {
    assert.ok(err instanceof GithubActionError);
    assert.match(err.message, /pointed elsewhere/);
    assert.ok(!err.message.includes(TOKEN));
    return true;
  });
  assert.equal(m.calls.length, 1);
  assert.ok(m.calls.every((c) => c.url.startsWith("https://api.github.com/")));
});

test("request and list refuse an absolute URL and send nothing", async () => {
  const m = mock(() => json(200, {}));
  const a = make(m);
  for (const bad of ["https://evil.example/x", "http://api.github.com/x", "//evil.example/x", "repos/a/b"]) {
    await assert.rejects(a.request("GET", bad), GithubActionError, bad);
    await assert.rejects(a.list(bad), GithubActionError, bad);
  }
  assert.equal(m.calls.length, 0);
});

test("every fetch is made with redirect manual", async () => {
  const m = mock(() => json(200, {}));
  await make(m).request("GET", "/x");
  assert.equal(m.calls[0].redirect, "manual");
});

test("a 301 on createIssue throws moved with status and location", async () => {
  const m = mock(() => json(301, { message: "Moved Permanently" }, { location: "https://api.github.com/repositories/1/issues" }));
  await assert.rejects(make(m).createIssue({ owner: "acme", repo: "old" }, { title: "t" }), (err) => {
    assert.ok(err instanceof GithubActionError);
    assert.equal(err.status, 301);
    assert.equal(err.code, "moved");
    assert.equal(err.location, "https://api.github.com/repositories/1/issues");
    assert.match(err.message, /moved/);
    return true;
  });
  assert.equal(m.calls.length, 1);
});

test("302, 307 and 308 also throw moved", async () => {
  for (const status of [302, 307, 308]) {
    const m = mock(() => json(status, undefined, { location: "https://elsewhere/x" }));
    await assert.rejects(make(m).getIssue(parent), (err) => err.code === "moved" && err.status === status);
  }
});

test("a 2xx with a non-JSON body throws unexpected-body", async () => {
  const m = mock(() => new Response("<html>proxy</html>", { status: 200 }));
  await assert.rejects(make(m).getIssue(parent), (err) => {
    assert.equal(err.code, "unexpected-body");
    assert.match(err.message, /non-JSON/);
    return true;
  });
});

test("errors carry retryAfter and rateLimitRemaining when present", async () => {
  const m = mock(() =>
    json(403, { message: "rate limited" }, { "retry-after": "60", "x-ratelimit-remaining": "0" }),
  );
  await assert.rejects(make(m).getIssue(parent), (err) => {
    assert.equal(err.code, "http");
    assert.equal(err.retryAfter, 60);
    assert.equal(err.rateLimitRemaining, 0);
    return true;
  });
  const m2 = mock(() => json(500, {}));
  await assert.rejects(make(m2).getIssue(parent), (err) => {
    assert.equal(err.retryAfter, undefined);
    assert.equal(err.rateLimitRemaining, undefined);
    return true;
  });
});

test("a request that outlives timeoutMs fails with code timeout", async () => {
  const m = mock(
    (c) => new Promise(() => {}),
  );
  const slow = async (url, init) => {
    m.calls.push({ url });
    return new Promise((_res, rej) => {
      init.signal.addEventListener("abort", () => rej(init.signal.reason));
    });
  };
  const a = createGithubActions({ token: TOKEN, fetch: slow, timeoutMs: 20 });
  await assert.rejects(a.getIssue(parent), (err) => {
    assert.ok(err instanceof GithubActionError);
    assert.equal(err.code, "timeout");
    assert.equal(err.status, NETWORK_ERROR_STATUS);
    return true;
  });
});

test("errors carry status, path, API message and documentation_url, never the token", async () => {
  const m = mock(() =>
    json(404, { message: `Not Found ${TOKEN}`, documentation_url: "https://docs.github.com/x" }),
  );
  await assert.rejects(make(m).getIssue(parent), (err) => {
    assert.ok(err instanceof GithubActionError);
    assert.equal(err.status, 404);
    assert.equal(err.code, "http");
    assert.equal(err.path, "/repos/acme/app/issues/7");
    assert.equal(err.documentationUrl, "https://docs.github.com/x");
    assert.match(err.message, /GET \/repos\/acme\/app\/issues\/7/);
    assert.match(err.message, /404/);
    assert.ok(!err.message.includes(TOKEN));
    assert.ok(!JSON.stringify(err).includes(TOKEN));
    return true;
  });
});

test("a network failure becomes a GithubActionError without the token", async () => {
  const m = mock(() => {
    throw new Error(`boom ${TOKEN}`);
  });
  await assert.rejects(make(m).getIssue(parent), (err) => {
    assert.ok(err instanceof GithubActionError);
    assert.equal(err.status, NETWORK_ERROR_STATUS);
    assert.equal(err.code, "network");
    assert.ok(!err.message.includes(TOKEN));
    return true;
  });
});

test("204 returns undefined", async () => {
  const m = mock(() => new Response(null, { status: 204 }));
  assert.equal(await make(m).request("DELETE", "/x"), undefined);
});

test("createSubIssue posts sub_issue_id with the created issue's id, not its number", async () => {
  const child = { id: 987654, number: 12, html_url: "https://github.com/acme/app/issues/12" };
  const m = mock((c) => (c.url.endsWith("/sub_issues") ? json(201, { id: 1, number: 7 }) : json(201, child)));
  const out = await make(m).createSubIssue(parent, { title: "child", labels: ["a"] });
  assert.equal(m.calls[0].url, "https://api.github.com/repos/acme/app/issues");
  assert.deepEqual(m.calls[0].body, { title: "child", labels: ["a"] });
  assert.equal(m.calls[1].method, "POST");
  assert.equal(m.calls[1].url, "https://api.github.com/repos/acme/app/issues/7/sub_issues");
  assert.deepEqual(m.calls[1].body, { sub_issue_id: 987654 });
  assert.equal(out.subIssue.id, 987654);
  assert.deepEqual(out.parent, parent);
});

test("createSubIssue creates in input.repo when given", async () => {
  const m = mock((c) => (c.url.endsWith("/sub_issues") ? json(201, {}) : json(201, { id: 5, number: 2, html_url: "u" })));
  await make(m).createSubIssue(parent, { title: "c", repo: { owner: "o2", repo: "r2" } });
  assert.equal(m.calls[0].url, "https://api.github.com/repos/o2/r2/issues");
  assert.equal(m.calls[0].body.repo, undefined);
});

test("createSubIssue attach failure names the created issue and deletes nothing", async () => {
  const child = { id: 55, number: 12, html_url: "https://github.com/acme/app/issues/12" };
  const m = mock((c) =>
    c.url.endsWith("/sub_issues") ? json(403, { message: "Forbidden" }) : json(201, child),
  );
  await assert.rejects(make(m).createSubIssue(parent, { title: "c" }), (err) => {
    assert.ok(err instanceof GithubActionError);
    assert.match(err.message, /acme\/app#12/);
    assert.match(err.message, /https:\/\/github\.com\/acme\/app\/issues\/12/);
    assert.match(err.message, /was created/);
    assert.equal(err.status, 403);
    assert.equal(err.createdIssue.number, 12);
    return true;
  });
  assert.equal(m.calls.length, 2);
  assert.ok(m.calls.every((c) => c.method === "POST"));
});

test("addSubIssue passes replace_parent; listSubIssues paginates", async () => {
  const m = mock(() => json(200, []));
  const a = make(m);
  await a.addSubIssue(parent, 9, { replaceParent: true });
  assert.deepEqual(m.calls[0].body, { sub_issue_id: 9, replace_parent: true });
  await a.listSubIssues(parent);
  assert.equal(m.calls[1].url, "https://api.github.com/repos/acme/app/issues/7/sub_issues?per_page=100");
});

test("removeSubIssue uses DELETE on /sub_issue with sub_issue_id", async () => {
  const m = mock(() => json(200, { id: 1 }));
  await make(m).removeSubIssue(parent, 42);
  assert.equal(m.calls[0].method, "DELETE");
  assert.equal(m.calls[0].url, "https://api.github.com/repos/acme/app/issues/7/sub_issue");
  assert.deepEqual(m.calls[0].body, { sub_issue_id: 42 });
});

test("issue, comment, reaction and milestone paths", async () => {
  const m = mock(() => json(200, []));
  const a = make(m);
  await a.listIssueReactions(parent);
  await a.listCommentReactions({ owner: "acme", repo: "app" }, 99);
  await a.getMilestone({ owner: "acme", repo: "app" }, 3);
  await a.comment(parent, "hi");
  await a.updateIssue(parent, { state: "closed", state_reason: "completed" });
  const urls = m.calls.map((c) => `${c.method} ${c.url.replace("https://api.github.com", "")}`);
  assert.deepEqual(urls, [
    "GET /repos/acme/app/issues/7/reactions?per_page=100",
    "GET /repos/acme/app/issues/comments/99/reactions?per_page=100",
    "GET /repos/acme/app/milestones/3",
    "POST /repos/acme/app/issues/7/comments",
    "PATCH /repos/acme/app/issues/7",
  ]);
  assert.deepEqual(m.calls[3].body, { body: "hi" });
});

test("createSubIssue: a network failure on create says the issue may exist", async () => {
  const m = mock(() => {
    throw new Error("socket hang up");
  });
  await assert.rejects(make(m).createSubIssue(parent, { title: "c" }), (err) => {
    assert.equal(err.code, "network");
    assert.match(err.message, /may have been created/);
    assert.match(err.message, /before retrying/);
    return true;
  });
  assert.equal(m.calls.length, 1);
});

test("createSubIssue: an HTTP failure on create does not claim the issue exists", async () => {
  const m = mock(() => json(422, { message: "Validation Failed" }));
  await assert.rejects(make(m).createSubIssue(parent, { title: "c" }), (err) => {
    assert.ok(!/may have been created/.test(err.message));
    assert.equal(err.status, 422);
    return true;
  });
});

test("owner and repo are validated everywhere", async () => {
  const m = mock(() => json(200, {}));
  const a = make(m);
  const bad = [
    { owner: "", repo: "r" },
    { owner: "o", repo: "" },
    { owner: "a/b", repo: "r" },
    { owner: "o", repo: ".." },
    { owner: ".", repo: "r" },
  ];
  for (const r of bad) {
    await assert.rejects(a.createIssue(r, { title: "t" }), /owner|repo/);
    await assert.rejects(a.getMilestone(r, 1), /owner|repo/);
    await assert.rejects(a.listCommentReactions(r, 1), /owner|repo/);
    await assert.rejects(a.getIssue({ ...r, number: 1 }), /owner|repo/);
    await assert.rejects(a.createSubIssue(parent, { title: "t", repo: r }), /owner|repo/);
  }
  assert.equal(m.calls.length, 0);
});

test("updateIssue passes labels, assignees and milestone (including null)", async () => {
  const m = mock(() => json(200, {}));
  await make(m).updateIssue(parent, { labels: ["x"], assignees: ["me"], milestone: null });
  assert.deepEqual(m.calls[0].body, { labels: ["x"], assignees: ["me"], milestone: null });
});

test("createGithubActions refuses an empty token", () => {
  assert.throws(() => createGithubActions({ token: "" }), /token/);
});
