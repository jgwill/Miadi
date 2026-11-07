// The runner's settings. The logic is this package; the data it runs on lives in the factory's
// data folder, never in a person's home, so the person stays separate from the system and from
// the service that runs it.
//
//   factory folder  $MIADI_FACTORY_DIR, else /srv/miadi/factory (as the connector keeps /srv/miadi/connector)
//   config file     $MIADI_FACTORY_CONFIG, else <factory folder>/factory.json
//
// Everything else defaults inside the factory folder. The one path outside it is Claude Code's
// own record of its sessions ($CLAUDE_CONFIG_DIR, else the running user's ~/.claude), read only.
// Termux sets MIADI_FACTORY_DIR.
//
// {
//   "ledger": "/srv/miadi/factory/delivered.jsonl",
//   "briefsDir": "/srv/miadi/factory/briefs",  // the files a session is asked to read
//   "defaultCwd": "/srv/miadi/factory",        // where new:<name> opens when the brief has no cwd
//   "defaultProvider": "claude",
//   "launchers": { "claude": { "command": "claude" } },
//   "remoteControl": true,
//   "paneGuard": null,                         // a command run with the pane id; exit 0 = clear to type
//   "staleAfterHours": 24,
//   "readyTimeoutSec": 180,
//   "modelObserveSec": 120                     // how long a receipt waits for the first answer to say which model gave it
// }

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { isAbsolute, join } from "node:path";

import { isOff } from "./brief.js";
import { DEFAULT_LAUNCHERS, mergeLaunchers } from "./launchers.js";

export const REMOTE_CONTROL_ENV = "MIADI_CONNECTOR_CLAUDE_REMOTE_CONTROL";
export const DEFAULT_FACTORY_DIR = "/srv/miadi/factory";

export function factoryDir(env = process.env) {
  return env.MIADI_FACTORY_DIR || DEFAULT_FACTORY_DIR;
}

export function configPath(env = process.env) {
  return env.MIADI_FACTORY_CONFIG || join(factoryDir(env), "factory.json");
}

/** A brief's cwd may say ~/…: the home of the user the runner runs as. */
export function expandHome(path, env = process.env) {
  if (typeof path !== "string" || !path) return path;
  const home = env.HOME || homedir();
  if (path === "~") return home;
  return path.startsWith("~/") ? join(home, path.slice(2)) : path;
}

function readFile(file) {
  if (!existsSync(file)) return {};
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not a JSON object");
    return parsed;
  } catch (error) {
    throw new Error(`${file}: ${error.message}`);
  }
}

/** The resolved settings, each with where it came from (env, file, default), for `config`. */
export function loadConfig({ env = process.env, file = configPath(env) } = {}) {
  const fromFile = readFile(file);
  const dir = factoryDir(env);
  const sources = { factoryDir: env.MIADI_FACTORY_DIR ? "env MIADI_FACTORY_DIR" : "default" };
  const pick = (key, envName, fallback) => {
    if (envName && env[envName]) {
      sources[key] = `env ${envName}`;
      return env[envName];
    }
    if (fromFile[key] !== undefined && fromFile[key] !== null && fromFile[key] !== "") {
      sources[key] = "file";
      return fromFile[key];
    }
    sources[key] = "default";
    return fallback;
  };
  const path = (key, envName, fallback) => {
    const value = pick(key, envName, fallback);
    if (value !== null && (typeof value !== "string" || !isAbsolute(value))) throw new Error(`${key} must be an absolute path (got ${JSON.stringify(value)})`);
    return value;
  };

  let remoteControl;
  if (env[REMOTE_CONTROL_ENV] !== undefined && env[REMOTE_CONTROL_ENV] !== "") {
    remoteControl = !isOff(env[REMOTE_CONTROL_ENV]);
    sources.remoteControl = `env ${REMOTE_CONTROL_ENV}`;
  } else if (typeof fromFile.remoteControl === "boolean") {
    remoteControl = fromFile.remoteControl;
    sources.remoteControl = "file";
  } else {
    remoteControl = true;
    sources.remoteControl = "default";
  }
  const launchers = mergeLaunchers(DEFAULT_LAUNCHERS, fromFile.launchers);
  sources.launchers = fromFile.launchers ? "default + file" : "default";
  let claudeDir;
  if (env.CLAUDE_CONFIG_DIR) {
    claudeDir = env.CLAUDE_CONFIG_DIR;
    sources.claudeDir = "env CLAUDE_CONFIG_DIR";
  } else {
    claudeDir = join(env.HOME || homedir(), ".claude");
    sources.claudeDir = "default (the running user's Claude Code record, read only)";
  }

  const cfg = {
    file,
    factoryDir: dir,
    queueDir: join(dir, "queue"),
    ledger: path("ledger", "MIADI_FACTORY_LEDGER", join(dir, "delivered.jsonl")),
    briefsDir: path("briefsDir", "MIADI_FACTORY_BRIEFS", join(dir, "briefs")),
    defaultCwd: path("defaultCwd", "MIADI_FACTORY_CWD", dir),
    defaultProvider: pick("defaultProvider", "MIADI_FACTORY_PROVIDER", "claude"),
    launchers,
    remoteControl,
    paneGuard: path("paneGuard", "MIADI_FACTORY_PANE_GUARD", null),
    claudeDir,
    staleAfterHours: Number(pick("staleAfterHours", null, 24)),
    readyTimeoutSec: Number(pick("readyTimeoutSec", null, 180)),
    modelObserveSec: Number(pick("modelObserveSec", null, 120)),
    sources,
  };
  if (!cfg.launchers[cfg.defaultProvider]) {
    throw new Error(`defaultProvider "${cfg.defaultProvider}" has no launcher; known: ${Object.keys(cfg.launchers).join(", ")}`);
  }
  for (const key of ["staleAfterHours", "readyTimeoutSec", "modelObserveSec"]) {
    if (!Number.isFinite(cfg[key]) || cfg[key] <= 0) throw new Error(`${key} must be a positive number`);
  }
  return cfg;
}
