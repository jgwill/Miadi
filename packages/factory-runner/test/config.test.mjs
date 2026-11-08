import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { configPath, DEFAULT_FACTORY_DIR, loadConfig } from "../src/index.js";
import { scratch } from "./helpers.mjs";

test("every default is inside the factory folder, /srv/miadi/factory; only Claude Code's record is in a home", () => {
  const cfg = loadConfig({ env: { HOME: "/home/someone" }, file: "/nonexistent/factory.json" });
  assert.equal(DEFAULT_FACTORY_DIR, "/srv/miadi/factory");
  assert.equal(configPath({}), "/srv/miadi/factory/factory.json");
  assert.equal(cfg.factoryDir, "/srv/miadi/factory");
  assert.equal(cfg.queueDir, "/srv/miadi/factory/queue");
  assert.equal(cfg.ledger, "/srv/miadi/factory/delivered.jsonl");
  assert.equal(cfg.briefsDir, "/srv/miadi/factory/briefs");
  assert.equal(cfg.defaultCwd, "/srv/miadi/factory");
  assert.equal(cfg.defaultProvider, "claude");
  assert.equal(cfg.launchers.claude.command, "claude");
  assert.equal(cfg.remoteControl, true);
  assert.equal(cfg.paneGuard, null);
  assert.equal(cfg.claudeDir, "/home/someone/.claude");
  assert.equal(cfg.sources.ledger, "default");
  assert.match(cfg.sources.claudeDir, /read only/);
  for (const key of ["factoryDir", "queueDir", "ledger", "briefsDir", "defaultCwd"]) assert.doesNotMatch(cfg[key], /home|\.miadi|\.config|\.local/, key);
});

test("MIADI_FACTORY_DIR moves the folder and the config file with it; MIADI_FACTORY_CONFIG names another file", () => {
  assert.equal(configPath({ MIADI_FACTORY_DIR: "/data/data/com.termux/files/usr/var/miadi/factory" }), "/data/data/com.termux/files/usr/var/miadi/factory/factory.json");
  assert.equal(configPath({ MIADI_FACTORY_DIR: "/x", MIADI_FACTORY_CONFIG: "/etc/miadi/factory.json" }), "/etc/miadi/factory.json");
  const cfg = loadConfig({ env: { MIADI_FACTORY_DIR: "/var/lib/factory", CLAUDE_CONFIG_DIR: "/opt/claude" }, file: "/nonexistent.json" });
  assert.equal(cfg.queueDir, "/var/lib/factory/queue");
  assert.equal(cfg.claudeDir, "/opt/claude");
  assert.equal(cfg.sources.factoryDir, "env MIADI_FACTORY_DIR");
  assert.equal(cfg.sources.claudeDir, "env CLAUDE_CONFIG_DIR");
});

test("the file sets what the defaults do not fit, the environment wins over the file, and each says where it came from", () => {
  const dir = scratch();
  const factory = join(dir, "factory");
  mkdirSync(factory);
  writeFileSync(
    join(factory, "factory.json"),
    JSON.stringify({
      defaultCwd: "/a/src/Miadi-18",
      launchers: { claude: { command: "claudeyolochronicle" } },
      paneGuard: "/etc/claude-code/skills/dispatch-discipline/pane-write-guard.sh",
      remoteControl: false,
      ledger: "/srv/miadi/factory/delivered.jsonl",
    }),
  );
  const cfg = loadConfig({ env: { MIADI_FACTORY_DIR: factory, MIADI_FACTORY_CWD: "/srv/work" } });
  assert.equal(cfg.file, join(factory, "factory.json"));
  assert.equal(cfg.launchers.claude.command, "claudeyolochronicle");
  assert.deepEqual(cfg.launchers.claude.steps, ["remote-control"], "a launcher's steps survive a command override");
  assert.equal(cfg.paneGuard, "/etc/claude-code/skills/dispatch-discipline/pane-write-guard.sh");
  assert.equal(cfg.sources.paneGuard, "file");
  assert.equal(cfg.defaultCwd, "/srv/work");
  assert.equal(cfg.sources.defaultCwd, "env MIADI_FACTORY_CWD");
  assert.equal(cfg.remoteControl, false);
  assert.equal(cfg.sources.remoteControl, "file");
  assert.equal(cfg.sources.launchers, "default + file");
  const on = loadConfig({ env: { MIADI_FACTORY_DIR: factory, MIADI_CONNECTOR_CLAUDE_REMOTE_CONTROL: "1" } });
  assert.equal(on.remoteControl, true, "the env wins over the file");
});

test("MIADI_CONNECTOR_CLAUDE_REMOTE_CONTROL=0 (or false, off, no) turns Remote Control off", () => {
  for (const off of ["0", "false", "off", "NO"]) {
    const cfg = loadConfig({ env: { MIADI_CONNECTOR_CLAUDE_REMOTE_CONTROL: off }, file: "/nonexistent.json" });
    assert.equal(cfg.remoteControl, false, off);
    assert.equal(cfg.sources.remoteControl, "env MIADI_CONNECTOR_CLAUDE_REMOTE_CONTROL");
  }
});

test("a bad file is named in the error, and a relative path or unknown provider is refused", () => {
  const dir = scratch();
  writeFileSync(join(dir, "bad.json"), "{ not json");
  assert.throws(() => loadConfig({ env: {}, file: join(dir, "bad.json") }), new RegExp(`${dir}/bad.json`));
  writeFileSync(join(dir, "rel.json"), JSON.stringify({ ledger: "delivered.jsonl" }));
  assert.throws(() => loadConfig({ env: {}, file: join(dir, "rel.json") }), /ledger must be an absolute path/);
  writeFileSync(join(dir, "prov.json"), JSON.stringify({ defaultProvider: "gemini" }));
  assert.throws(() => loadConfig({ env: {}, file: join(dir, "prov.json") }), /defaultProvider "gemini" has no launcher/);
  writeFileSync(join(dir, "step.json"), JSON.stringify({ launchers: { claude: { steps: ["teleport"] } } }));
  assert.throws(() => loadConfig({ env: {}, file: join(dir, "step.json") }), /unknown step "teleport"/);
});
