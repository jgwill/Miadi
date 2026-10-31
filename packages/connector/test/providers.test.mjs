// Provider discovery, selection policy and the Jev routing preflight (jgwill/Miadi#893, Phase 1C/E).
import test from "node:test";
import assert from "node:assert/strict";
import { PROVIDERS, discoverProviders, resolveProvider, routerPreflight } from "../dist/providers.js";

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

test("the preference order is codex, pi, copilot; claude is never selected by default", () => {
  assert.deepEqual(PROVIDERS.map((p) => p.id), ["codex", "pi", "copilot", "claude"]);
  assert.equal(PROVIDERS.find((p) => p.id === "claude").selectable_by_default, false);
  const r = resolveProvider(undefined, discoverProviders(probe(["claude", "copilot"])));
  assert.equal(r.state, "ok");
  assert.equal(r.provider.id, "copilot", "copilot is default-selectable, claude is skipped");
  assert.equal(r.explicit, false);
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

test("when only claude is installed, nothing is chosen silently", () => {
  const r = resolveProvider(undefined, discoverProviders(probe(["claude"])));
  assert.equal(r.state, "provider_needs_explicit_selection");
  assert.match(r.message, /explicit/);
});

test("no provider installed at all is provider_unavailable", () => {
  const r = resolveProvider(undefined, discoverProviders(probe([])));
  assert.equal(r.state, "provider_unavailable");
  assert.deepEqual(r.available, []);
});

test("the Jev preflight is unconfigured without MIADI_JEV_URL, and nothing is probed", async () => {
  const r = await routerPreflight({}, () => assert.fail("no probe may go out"));
  assert.equal(r.state, "unconfigured");
  assert.match(r.note, /never to a silent default/);
});

test("the Jev preflight reports a reachable router and a failed one, as evidence", async () => {
  const ok = await routerPreflight({ MIADI_JEV_URL: "http://jev.test" }, async () => new Response("{}", { status: 200 }));
  assert.deepEqual(ok, { state: "reachable", url: "http://jev.test" });
  const down = await routerPreflight({ MIADI_JEV_URL: "http://jev.test" }, async () => {
    throw new Error("connect ECONNREFUSED");
  });
  assert.equal(down.state, "router_unavailable");
  assert.match(down.message, /ECONNREFUSED/);
  const refusing = await routerPreflight({ MIADI_JEV_URL: "http://jev.test" }, async () => new Response("no", { status: 503 }));
  assert.equal(refusing.state, "router_unavailable");
  assert.match(refusing.message, /503/);
});
