#!/usr/bin/env node
// Moves GitHub repository webhooks to the factory's address and its present secret (jgwill/Miadi#1516).
//
//   printf 'owner/repo\n' | github-webhooks.mjs list
//   printf 'owner/repo\n' | github-webhooks.mjs move --from <host> [--from <host>] --to <url> --secret-file <.env> [--clones <folder>] [--dry]
//
// It reads repositories from stdin, one a line, and works with `gh` in the account that runs it: a repository's webhooks
// are open to its administrators only. One JSON line per webhook goes to stdout, and a count to stderr.
//
// `move` takes the active webhooks whose address is on a --from host, or already at --to, and changes the address and the
// secret in one request. What the webhook listens to stays. It then asks GitHub for a ping and reads the answer the
// address gave. The secret is GITHUB_WEBHOOK_SECRET of the --secret-file. It is handed to `gh` on stdin, never as an
// argument, and it is never printed. GitHub does not show it either, so the ping is the proof that both sides hold the same one.
//
// Our ping hook clones a repository that has no folder under /workspace/repos. With --clones <folder>, a webhook whose
// repository has no <folder>/<owner>/<repo> is moved and not pinged, so that moving many clones none.
//
// Exit 0 when every webhook that was pinged answered 200, 1 when one did not, 2 on a wrong command line.

import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs, parseEnv } from "node:util";

const AT_ONCE = 4;
/** GitHub asks for no more than 80 writes a minute. A webhook takes two, so four at once take at least this long each. */
const EACH_TAKES_MS = Number(process.env.GITHUB_WEBHOOKS_PACE_MS ?? 7_000);
const REPOSITORY = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}$/;
const wait = (ms) => new Promise((next) => setTimeout(next, ms));
const wrong = (why) => { console.error(`github-webhooks: ${why}`); process.exit(2); };

function gh(path, { method = "GET", body } = {}) {
  return new Promise((resolve) => {
    const child = spawn("gh", ["api", "-X", method, path, ...(body ? ["--input", "-"] : [])], { stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    child.stdout.on("data", (part) => { out += part; });
    child.stderr.on("data", (part) => { err += part; });
    child.stdin.on("error", () => {});
    child.stdin.end(body ? JSON.stringify(body) : "");
    child.on("error", (error) => resolve({ error: error.message }));
    child.on("close", (code) => {
      if (code !== 0) return resolve({ error: (err.trim().split("\n").pop() || `gh exited ${code}`).slice(0, 200) });
      try { resolve({ data: out.trim() ? JSON.parse(out) : null }); } catch { resolve({ error: "GitHub's answer is not JSON" }); }
    });
  });
}

const place = (url) => { try { const at = new URL(url); return { host: at.host, url: at.origin + at.pathname }; } catch { return { host: "", url: "" }; } };

async function answerToPing(path, since) {
  for (let i = 0; i < 6; i++) {
    await wait(EACH_TAKES_MS / 3);
    const { data } = await gh(`${path}/deliveries?per_page=10`);
    const ping = data?.find((one) => one.event === "ping" && Date.parse(one.delivered_at) >= since);
    if (ping) return { answer: ping.status_code, delivery: ping.guid };
  }
  return { answer: null };
}

async function move(repo, hook, { from, to, secret, dry, clones }) {
  const path = `repos/${repo}/hooks/${hook.id}`;
  const was = place(hook.config?.url);
  const line = { at: new Date().toISOString(), repo, hook: hook.id, was: was.url };
  if (!hook.active || !(from.includes(was.host) || was.url === to)) return { ...line, state: "left" };
  if (dry) return { ...line, state: "would move", to };
  const changed = await gh(`${path}/config`, { method: "PATCH", body: { url: to, secret } });
  if (changed.error) return { ...line, state: "not moved", why: changed.error };
  if (clones && !existsSync(join(clones, repo))) {
    await wait(EACH_TAKES_MS / 2);
    return { ...line, state: "moved without a ping", to };
  }
  const since = Date.now() - 5_000;
  const pinged = await gh(`${path}/pings`, { method: "POST" });
  if (pinged.error) return { ...line, state: "moved, not pinged", to, why: pinged.error };
  const [{ answer, delivery }] = await Promise.all([answerToPing(path, since), wait(EACH_TAKES_MS)]);
  return { ...line, state: answer === 200 ? "moved" : "moved, ping not answered 200", to, answer, delivery };
}

const { values, positionals } = (() => {
  try {
    return parseArgs({ allowPositionals: true, options: { from: { type: "string", multiple: true, default: [] }, to: { type: "string" }, "secret-file": { type: "string" }, clones: { type: "string" }, dry: { type: "boolean", default: false } } });
  } catch (error) { return wrong(error.message); }
})();
const [verb] = positionals;
if (!["list", "move"].includes(verb) || positionals.length !== 1) wrong("say list or move");
let settings;
if (verb === "move") {
  if (!values.to || place(values.to).url !== values.to || !values.to.startsWith("https://")) wrong("--to takes an https address with no query");
  let secret = "";
  if (!values.dry) {
    if (!values["secret-file"]) wrong("--secret-file names the .env that holds GITHUB_WEBHOOK_SECRET");
    try { secret = parseEnv(readFileSync(values["secret-file"], "utf8")).GITHUB_WEBHOOK_SECRET ?? ""; } catch (error) { wrong(`the secret file cannot be read: ${error.code}`); }
    if (secret.length < 32) wrong("GITHUB_WEBHOOK_SECRET there is shorter than 32 characters");
  }
  settings = { from: values.from, to: values.to, secret, dry: values.dry, clones: values.clones };
}

const repos = [...new Set(readFileSync(0, "utf8").split("\n").map((line) => line.trim()).filter(Boolean))];
const bad = repos.filter((repo) => !REPOSITORY.test(repo));
if (bad.length) wrong(`not a repository: ${bad[0].slice(0, 80)}`);

const count = {};
const say = (line) => { count[line.state] = (count[line.state] ?? 0) + 1; console.log(JSON.stringify(line)); };
async function worker() {
  for (let repo = repos.shift(); repo; repo = repos.shift()) {
    const { data, error } = await gh(`repos/${repo}/hooks?per_page=100`);
    if (error) { say({ repo, state: "not readable", why: error }); continue; }
    if (!data.length) say({ repo, state: "no webhook" });
    for (const hook of data) {
      say(verb === "list"
        ? { repo, hook: hook.id, active: hook.active, state: place(hook.config?.url).host || "no address", secret: Boolean(hook.config?.secret), events: hook.events.length, last: hook.last_response?.code ?? null }
        : await move(repo, hook, settings));
    }
  }
}
await Promise.all(Array.from({ length: AT_ONCE }, worker));
console.error(Object.entries(count).map(([state, n]) => `${n} ${state}`).join(", ") || "nothing to read");
if (Object.keys(count).some((state) => state.startsWith("not moved") || state.startsWith("moved,"))) process.exitCode = 1;
