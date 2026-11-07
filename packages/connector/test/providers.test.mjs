// Provider discovery, selection policy and the Jev routing preflight (jgwill/Miadi#893, Phase 1C/E).
import test from "node:test";
import assert from "node:assert/strict";
import { PROVIDERS, discoverProviders, jevConfigOf, resolveProvider, routerPreflight } from "../dist/providers.js";

const probe = (installed, { versions = {}, auth = [] } = {}) => ({
  which: (cli) => (installed.includes(cli) ? `/usr/bin/${cli}` : null),
  versionOf: (cli) => versions[cli],
  exists: (path) => auth.some((dir) => path.endsWith(dir)),
  home: "/home/test",
});

test("discovery reports installed providers with versions and sign-in evidence, never token contents", () => {
  const found = discoverProviders(probe(["codex", "claude"], { versions: { codex: "codex-cli 0.165.0" }, auth: [".codex"] }));
  const codex = found.find((p) => p.id === "codex");
  assert.equal(codex.installed, true);
  assert.equal(codex.version, "codex-cli 0.165.0");
  assert.equal(codex.auth_evidence, "found");
  const pi = found.find((p) => p.id === "pi");
  assert.equal(pi.installed, false);
  assert.equal(pi.version, undefined);
  assert.equal(pi.auth_evidence, "none");
});

test("a request naming no provider runs on Claude Code, and no other provider is selected by default", () => {
  assert.deepEqual(PROVIDERS.filter((p) => p.selectable_by_default).map((p) => p.id), ["claude"]);
  const r = resolveProvider(undefined, discoverProviders(probe(["claude", "copilot", "pi"], { auth: [".claude"] })));
  assert.equal(r.state, "ok");
  assert.equal(r.provider.id, "claude");
  assert.equal(r.explicit, false);
});

test("Claude Code missing: nothing stands in for it, and the answer says so", () => {
  const r = resolveProvider(undefined, discoverProviders(probe(["copilot", "pi"], { auth: [".copilot", ".pi"] })));
  assert.equal(r.state, "provider_needs_explicit_selection");
  assert.match(r.message, /Claude Code, the default provider, is not installed/);
  assert.match(r.message, /none is chosen silently/);
  assert.deepEqual(r.available.map((p) => p.id).sort(), ["copilot", "pi"]);
});

test("an explicit request for an installed provider wins, including claude", () => {
  const r = resolveProvider("claude", discoverProviders(probe(["codex", "claude"])));
  assert.equal(r.state, "ok");
  assert.equal(r.provider.id, "claude");
  assert.equal(r.explicit, true);
});

test("an unknown provider name is refused as invalid, with what is available", () => {
  const r = resolveProvider("gpt-9000", discoverProviders(probe(["codex"])));
  assert.equal(r.state, "provider_unknown");
  assert.match(r.message, /Unknown provider/);
  assert.equal(r.available.length, 1);
});

test("a known but uninstalled provider leaves the mission unstarted", () => {
  const r = resolveProvider("codex", discoverProviders(probe(["pi"])));
  assert.equal(r.state, "provider_unavailable");
  assert.match(r.message, /not installed/);
});

test("Claude Code with no sign-in evidence leaves the mission unstarted; with it, the evidence stays a config directory", () => {
  const none = resolveProvider(undefined, discoverProviders(probe(["claude", "pi"], { auth: [".pi"] })));
  assert.equal(none.state, "provider_unavailable");
  assert.match(none.message, /shows no sign-in/);
  const found = resolveProvider(undefined, discoverProviders(probe(["claude"], { auth: [".claude"] })));
  assert.equal(found.provider.auth_evidence, "found", "found means a config directory exists: nothing here says the sign-in is live");
});

test("no provider installed at all is provider_unavailable", () => {
  const r = resolveProvider(undefined, discoverProviders(probe([])));
  assert.equal(r.state, "provider_unavailable");
  assert.deepEqual(r.available, []);
});

test("the Jev preflight is unconfigured without a Jev key, and nothing is probed", async () => {
  const r = await routerPreflight({ MIADI_JEV_URL: "http://jev.test" }, () => assert.fail("no probe may go out"));
  assert.equal(r.state, "unconfigured");
  assert.match(r.note, /JEV_AI_API_KEY or TYPESAFE_API_KEY/);
  assert.match(r.note, /configured Claude Code model/);
});

test("the Jev preflight lists models (no charge) and reports a failed one, never the key", async () => {
  const env = { JEV_AI_API_KEY: "fixture-key-913", JEV_AI_BASE_URL: "http://jev.test/api" };
  let seen;
  const ok = await routerPreflight(env, async (url, init) => {
    seen = { url, auth: init.headers.authorization };
    return new Response(JSON.stringify({ models: [{ id: "jev-latest" }] }), { status: 200 });
  });
  assert.equal(seen.url, "http://jev.test/api/v1/models");
  assert.equal(seen.auth, "Bearer fixture-key-913");
  assert.equal(ok.state, "reachable");
  assert.deepEqual(ok.models, ["jev-latest"]);
  assert.equal(ok.key_name, "JEV_AI_API_KEY");
  assert.ok(!JSON.stringify(ok).includes("fixture-key-913"), "the key never appears in the answer");
  const down = await routerPreflight(env, async () => {
    throw new Error("connect ECONNREFUSED");
  });
  assert.equal(down.state, "router_unavailable");
  assert.match(down.message, /ECONNREFUSED/);
  const refusing = await routerPreflight(env, async () => new Response("no", { status: 401 }));
  assert.equal(refusing.state, "router_unavailable");
  assert.match(refusing.message, /401/);
  assert.ok(!JSON.stringify(refusing).includes("fixture-key-913"));
});

test("jevConfigOf keeps the key out of serialisation and prefers jev-ai.pro, then typesafe.ai", () => {
  const both = jevConfigOf({ JEV_AI_API_KEY: "a", TYPESAFE_API_KEY: "b" });
  assert.equal(both.service, "jev-ai.pro");
  assert.equal(both.apiKey, "a");
  assert.ok(!JSON.stringify(both).includes('"a"'));
  assert.equal(jevConfigOf({ TYPESAFE_API_KEY: "b" }).url, "https://api.typesafe.ai/v1/systemone");
  assert.equal(jevConfigOf({}), null);
});
