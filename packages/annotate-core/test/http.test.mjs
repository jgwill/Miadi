import test from "node:test";
import assert from "node:assert/strict";
import { httpAnnotateTransport } from "../dist/http.js";

function fakeFetch(answers) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push({ url, method: init.method, body: init.body ? JSON.parse(init.body) : undefined, headers: init.headers });
    const answer = answers[url] ?? { status: 404, body: { error: "not found" } };
    return {
      ok: answer.status >= 200 && answer.status < 300,
      status: answer.status,
      json: async () => {
        if (answer.body === undefined) throw new SyntaxError("no JSON");
        return answer.body;
      },
    };
  };
  return { fetch, calls };
}

const urls = {
  load: "/api/resolve",
  mark: "/api/mark",
  marks: (doc) => `/api/marks?doc=${encodeURIComponent(doc)}`,
  deliver: "/api/deliver",
};

test("load sends the host's body and maps doc to id; mark and deliver carry the document", async () => {
  const { fetch, calls } = fakeFetch({
    "/api/resolve": { status: 200, body: { doc: "/v/reply.md", text: "t", blocks: [], log: ["x"], reopened: true } },
    "/api/mark": { status: 200, body: { review: "r", count: 1, stamped: 1 } },
    "/api/marks?doc=%2Fv%2Freply.md": { status: 200, body: { marks: [{ id: "1" }] } },
    "/api/deliver": { status: 200, body: { delivered: true, submitted: false, count: 1, held: null } },
  });
  const t = httpAnnotateTransport({
    urls,
    bodies: { load: { pane: "%56" }, deliver: (submit) => ({ pane: "%56", submit }) },
    headers: () => ({ authorization: "Bearer x" }),
    fetch,
  });
  const doc = await t.load();
  assert.deepEqual(doc, { id: "/v/reply.md", text: "t", blocks: [], reopened: true });
  assert.deepEqual(calls[0].body, { pane: "%56" });
  assert.equal(calls[0].headers.authorization, "Bearer x");

  await t.mark({ quote: { exact: "t" }, text: "n", kind: "comment" });
  assert.deepEqual(calls[1].body, { doc: "/v/reply.md", quote: { exact: "t" }, text: "n", kind: "comment" });
  assert.deepEqual(await t.marks(), [{ id: "1" }]);
  assert.equal(calls[2].method, "GET");
  await t.deliver({ submit: false });
  assert.deepEqual(calls[3].body, { doc: "/v/reply.md", submit: false, pane: "%56" });
});

test("an error envelope becomes the thrown message, with its status", async () => {
  const { fetch } = fakeFetch({ "/api/resolve": { status: 400, body: { error: "no such pane", message: "%99" } } });
  const t = httpAnnotateTransport({ urls, fetch });
  await assert.rejects(t.load(), (e) => e.message === "no such pane: %99" && e.status === 400);
});

test("a non-JSON failure reports the status; marking before loading is refused", async () => {
  const { fetch } = fakeFetch({ "/api/resolve": { status: 502 } });
  const t = httpAnnotateTransport({ urls, fetch });
  await assert.rejects(t.load(), /answered 502/);
  await assert.rejects(t.mark({ block: 0, text: "n" }), /no document loaded/);
});

test("without a deliver url the transport cannot deliver, and a host mapper names the document", async () => {
  const { fetch } = fakeFetch({ "/x": { status: 200, body: { path: "/doc.md", body: "hello" } } });
  const t = httpAnnotateTransport({
    urls: { load: "/x", mark: "/m", marks: () => "/k" },
    toDocument: (b) => ({ id: b.path, text: b.body, blocks: [] }),
    fetch,
  });
  assert.equal(t.deliver, undefined);
  assert.deepEqual(await t.load(), { id: "/doc.md", text: "hello", blocks: [] });
});
