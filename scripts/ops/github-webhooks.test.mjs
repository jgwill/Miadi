// node --test scripts/ops/github-webhooks.test.mjs
// `gh` is a program of this test's folder: it writes down what it was given and answers as GitHub does.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const TOOL = fileURLToPath(new URL("./github-webhooks.mjs", import.meta.url));
const TO = "https://factory.example/api/workflow/webhook";
const SECRET = "a-test-secret-that-is-never-printed-0123456789";
const base = mkdtempSync(join(tmpdir(), "github-webhooks-"));
after(() => rmSync(base, { recursive: true, force: true }));

function run(args, { repos = "octo-org/hello\n", answer = 200, secret = SECRET } = {}) {
  const dir = mkdtempSync(join(base, "world-"));
  writeFileSync(join(dir, ".env"), `GITHUB_WEBHOOK_SECRET=${secret}\n`);
  writeFileSync(join(dir, "gh"), `#!${process.execPath}
const fs = require("fs"), args = process.argv.slice(2), path = args[3], method = args[2];
const body = args.includes("--input") ? fs.readFileSync(0, "utf8") : "";
fs.appendFileSync(${JSON.stringify(join(dir, "calls"))}, JSON.stringify({ args, body }) + "\\n");
const say = (x) => console.log(JSON.stringify(x));
const hook = (id, url, active = true) => ({ id, active, events: ["*"], config: { url, secret: "********" }, last_response: { code: 403 } });
if (path.startsWith("repos/octo-org/closed/")) { console.error("gh: Not Found (HTTP 404)"); process.exit(1); }
if (path.endsWith("/hooks?per_page=100")) say([hook(1, "https://old.example/api/workflow/webhook"), hook(2, "https://somebody-else.example/x?token=private"), hook(3, "https://old.example/api/workflow/webhook", false), hook(4, ${JSON.stringify(TO)})]);
else if (path.includes("/deliveries")) say([{ event: "ping", delivered_at: new Date().toISOString(), status_code: ${answer}, guid: "a-guid" }]);
else if (method === "PATCH") say({ url: "x" });
`, { mode: 0o755 });
  const done = spawnSync(process.execPath, [TOOL, ...args.map((arg) => arg.replace("@env", join(dir, ".env")))], { input: repos, encoding: "utf8", env: { ...process.env, PATH: `${dir}:${process.env.PATH}`, GITHUB_WEBHOOKS_PACE_MS: "3" } });
  const calls = existsSync(join(dir, "calls")) ? readFileSync(join(dir, "calls"), "utf8").trim().split("\n").map((text) => JSON.parse(text)) : [];
  return { ...done, lines: done.stdout.trim().split("\n").filter(Boolean).map((text) => JSON.parse(text)), calls };
}
const MOVE = ["move", "--from", "old.example", "--to", TO, "--secret-file", "@env"];

test("the webhooks at the old address get the new one and the secret in one request, and the others are left", () => {
  const { status, lines, calls } = run(MOVE);
  assert.equal(status, 0);
  assert.deepEqual(lines.map((line) => [line.hook, line.state]), [[1, "moved"], [2, "left"], [3, "left"], [4, "moved"]]);
  const writes = calls.filter(({ args }) => args[2] !== "GET");
  assert.deepEqual(writes.map(({ args }) => `${args[2]} ${args[3]}`), [1, 4].flatMap((id) => [`PATCH repos/octo-org/hello/hooks/${id}/config`, `POST repos/octo-org/hello/hooks/${id}/pings`]));
  assert.deepEqual(JSON.parse(writes[0].body), { url: TO, secret: SECRET });
});

test("the secret is in no argument and in no output, and neither is another address's query", () => {
  const { stdout, stderr, calls } = run(MOVE);
  assert.doesNotMatch(stdout + stderr + JSON.stringify(calls.map(({ args }) => args)), new RegExp(`${SECRET}|token=private`));
});

test("with --clones, a repository that has no folder there is moved and not pinged", () => {
  const { status, lines, calls } = run([...MOVE, "--clones", base]);
  assert.deepEqual([status, lines[0].state], [0, "moved without a ping"]);
  assert.ok(calls.some(({ args }) => args[2] === "PATCH") && calls.every(({ args }) => args[2] !== "POST"));
});

test("a ping that is refused, and a repository that cannot be read, are said", () => {
  const refused = run(MOVE, { answer: 401 });
  assert.equal(refused.status, 1);
  assert.equal(refused.lines[0].state, "moved, ping not answered 200");
  const closed = run(MOVE, { repos: "octo-org/closed\n" });
  assert.deepEqual([closed.lines[0].state, closed.calls.length], ["not readable", 1]);
});

test("--dry and list change nothing", () => {
  const dry = run([...MOVE, "--dry"]);
  assert.deepEqual(dry.lines.map((line) => line.state), ["would move", "left", "left", "would move"]);
  for (const { calls } of [dry, run(["list"])]) assert.ok(calls.every(({ args }) => args[2] === "GET"));
});

test("a short secret, an address that is not https and a name that is no repository are refused before GitHub is asked", () => {
  for (const done of [run(MOVE, { secret: "short" }), run(["move", "--from", "a", "--to", "http://factory.example/x", "--secret-file", "@env"]), run(MOVE, { repos: "../../user\n" })]) {
    assert.deepEqual([done.status, done.calls.length], [2, 0]);
  }
});
