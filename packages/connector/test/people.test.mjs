import { test } from "node:test";
import assert from "node:assert/strict";
import { identifyThroughMiadi, MiadiUnavailable } from "../dist/people.js";

const fast = { budgetMs: 400, attemptMs: 200, pausesMs: [10, 20] };
const me = () => new Response(JSON.stringify({ person: { id: "node:human:g", name: "G" }, api_tier: "write" }), { status: 200 });

test("a sign-in keeps asking Miadi through refused connections and 5xx answers until it answers", async () => {
  let calls = 0;
  const flaky = async () => {
    calls++;
    if (calls === 1) throw new TypeError("fetch failed: connect ECONNREFUSED 127.0.0.1:3335");
    if (calls === 2) return new Response("starting", { status: 502 });
    return me();
  };
  const person = await identifyThroughMiadi("http://miadi.test", flaky, fast)("t".repeat(20));
  assert.equal(calls, 3);
  assert.equal(person?.id, "node:human:g");
  assert.equal(person?.api_tier, "write");
});

test("Miadi is reported unreachable only once the whole budget is spent", async () => {
  let calls = 0;
  const started = Date.now();
  const down = async () => {
    calls++;
    throw new TypeError("connect ECONNREFUSED");
  };
  await assert.rejects(identifyThroughMiadi("http://miadi.test", down, fast)("t".repeat(20)), MiadiUnavailable);
  assert.ok(calls > 2, `asked ${calls} times`);
  assert.ok(Date.now() - started >= 300, "waited for the budget");
});

test("a token Miadi refuses is nobody's, at once, without retrying", async () => {
  let calls = 0;
  const refuse = async () => {
    calls++;
    return new Response("{}", { status: 401 });
  };
  assert.equal(await identifyThroughMiadi("http://miadi.test", refuse, fast)("t".repeat(20)), null);
  assert.equal(calls, 1);
});
