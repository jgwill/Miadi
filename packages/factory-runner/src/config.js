// The runner's settings: one JSON file, then the environment over it. Every path defaults
// under the user's home (XDG), so the same code runs on Ubuntu and on Termux, where $HOME is
// /data/data/com.termux/files/home. No default names a host, a user or a checkout.
//
//   $MIADI_FACTORY_CONFIG, else $XDG_CONFIG_HOME/miadi/factory.json, else ~/.config/miadi/factory.json
//
// {
//   "factoryDir": "~/.miadi/factory",        // queue/ lives here; the connector writes into it
//   "ledger": "~/.local/state/miadi/factory/delivered.jsonl",
//   "briefsDir": "~/.miadi/factory/briefs",  // the files a session is asked to read
//   "defaultCwd": "~",                       // where new:<name> opens when the brief has no cwd
//   "defaultProvider": "claude",
//   "launchers": { "claude": { "command": "claude" } },
//   "remoteControl": true,
//   "paneGuard": null,                       // a command run with the pane id; exit 0 = clear to type
//   "claudeDir": "~/.claude",
//   "staleAfterHours": 24,
//   "readyTimeoutSec": 180
// }

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

import { isOff } from "./brief.js";
import { DEFAULT_LAUNCHERS, mergeLaunchers } from "./launchers.js";

export const REMOTE_CONTROL_ENV = "MIADI_CONNECTOR_CLAUDE_REMOTE_CONTROL";

const home = (env) => env.HOME || homedir();

export function configPath(env = process.env) {
  return env.MIADI_FACTORY_CONFIG || join(env.XDG_CONFIG_HOME || join(home(env), ".config"), "miadi", "factory.json");
}

export function expandHome(path, env = process.env) {
  if (typeof path !== "string" || !path) return path;
  if (path === "~") return home(env);
  return path.startsWith("~/") ? join(home(env), path.slice(2)) : path;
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

/**
 * The resolved settings, each with where it came from (env, file, default), for `config`.
 */
export function loadConfig({ env = process.env, file = configPath(env) } = {}) {
  const fromFile = readFile(file);
  const sources = {};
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
  const path = (key, envName, fallback) => expandHome(pick(key, envName, fallback), env);
  const state = join(env.XDG_STATE_HOME || join(home(env), ".local", "state"), "miadi", "factory");

  const factoryDir = path("factoryDir", "MIADI_FACTORY_DIR", join(home(env), ".miadi", "factory"));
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

  const cfg = {
    file,
    factoryDir,
    queueDir: join(factoryDir, "queue"),
    ledger: path("ledger", "MIADI_FACTORY_LEDGER", join(state, "delivered.jsonl")),
    briefsDir: path("briefsDir", "MIADI_FACTORY_BRIEFS", join(factoryDir, "briefs")),
    defaultCwd: path("defaultCwd", "MIADI_FACTORY_CWD", home(env)),
    defaultProvider: pick("defaultProvider", "MIADI_FACTORY_PROVIDER", "claude"),
    launchers,
    remoteControl,
    paneGuard: path("paneGuard", "MIADI_FACTORY_PANE_GUARD", null),
    claudeDir: path("claudeDir", "CLAUDE_CONFIG_DIR", join(home(env), ".claude")),
    staleAfterHours: Number(pick("staleAfterHours", null, 24)),
    readyTimeoutSec: Number(pick("readyTimeoutSec", null, 180)),
    sources,
  };
  if (!cfg.launchers[cfg.defaultProvider]) {
    throw new Error(`defaultProvider "${cfg.defaultProvider}" has no launcher; known: ${Object.keys(cfg.launchers).join(", ")}`);
  }
  return cfg;
}
