#!/usr/bin/env node
// Security preflight for a Miadi install. Reads the env files the server loads
// (as Next resolves them) and reports names, lengths and verdicts, never values.
//
//   node scripts/ops/miadi-doctor.mjs            # this checkout, production env
//   node scripts/ops/miadi-doctor.mjs --dev      # the development env files
//
// Exit 1 when any check FAILs. WARN names a weakness the server tolerates.
// jgwill/Miadi#665
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const repo = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const dev = process.argv.includes("--dev");
const require = createRequire(path.join(repo, "package.json"));
const { loadEnvConfig } = require(require.resolve("@next/env", { paths: [require.resolve("next")] }));
// Files only: the service does not inherit this shell's exports.
for (const key of Object.keys(process.env)) if (key !== "PATH") delete process.env[key];
const { combinedEnv: env, loadedEnvFiles } = loadEnvConfig(repo, dev, { info() {}, error() {} });

const results = [];
const report = (level, check, detail) => results.push({ level, check, detail });
const value = (name) => (env[name] ?? "").trim();
const len = (name) => value(name).length;

// Credentials: set, long enough, and each one distinct.
const MIN = 32;
const credential = (name, { required = false } = {}) => {
  if (!value(name)) return report(required ? "FAIL" : "WARN", name, "not set");
  report(len(name) >= MIN ? "PASS" : "FAIL", name, `${len(name)} chars (minimum ${MIN})`);
};
credential("MIADI_API_TOKEN_WRITER", { required: true });
credential("MIADI_API_TOKEN_READER");
// No reader token is shipped to browsers any more: it opened the reader tier to every visitor (jgwill/Miadi#712).
if (value("NEXT_PUBLIC_MIADI_API_TOKEN_READER")) report("FAIL", "NEXT_PUBLIC_MIADI_API_TOKEN_READER", "set: Next publishes it in the browser bundle; remove it");
for (const name of ["MCP_AUTH_TOKEN", "TERMINAL_AUTH_TOKEN", "TMUX_TERMINAL_AUTH_TOKEN"]) if (value(name)) credential(name);

if (!value("GITHUB_WEBHOOK_SECRET")) report("FAIL", "GITHUB_WEBHOOK_SECRET", "not set: every GitHub delivery is refused");
else if (len("GITHUB_WEBHOOK_SECRET") < MIN)
  report("WARN", "GITHUB_WEBHOOK_SECRET", `${len("GITHUB_WEBHOOK_SECRET")} chars: rotate at GitHub and here together`);
else report("PASS", "GITHUB_WEBHOOK_SECRET", `${len("GITHUB_WEBHOOK_SECRET")} chars`);

// A private value under a NEXT_PUBLIC_ name is published in the browser bundle.
const secretish = /TOKEN|SECRET|PASSWORD|API_KEY|PRIVATE_KEY|CREDENTIAL/;
const publics = Object.keys(env).filter((k) => k.startsWith("NEXT_PUBLIC_") && value(k));
const privates = Object.keys(env).filter((k) => !k.startsWith("NEXT_PUBLIC_") && secretish.test(k) && len(k) >= 12);
const leaked = [];
for (const p of publics) for (const k of privates) if (value(p) === value(k)) leaked.push(`${p} = ${k}`);
report(leaked.length ? "FAIL" : "PASS", "public/private separation", leaked.length ? leaked.join(", ") : `${publics.length} public values, none equal a private one`);
const tiers = ["MIADI_API_TOKEN_WRITER", "MIADI_API_TOKEN_READER", "MCP_AUTH_TOKEN", "TERMINAL_AUTH_TOKEN"].filter((n) => value(n));
const shared = tiers.flatMap((a, i) => tiers.slice(i + 1).filter((b) => value(a) === value(b)).map((b) => `${a} = ${b}`));
report(shared.length ? "FAIL" : "PASS", "distinct credentials", shared.length ? shared.join(", ") : `${tiers.length} distinct`);

// Network trust is opt-in and only sound on a loopback bind.
const port = value("PORT") || "3335";
let listeners = "";
try { listeners = execFileSync("ss", ["-tlnH", `sport = :${port}`], { encoding: "utf8" }); } catch {}
const binds = listeners.split("\n").map((l) => l.trim().split(/\s+/)[3]).filter(Boolean);
if (!binds.length) report("WARN", `bind :${port}`, "nothing listening");
else {
  const open = binds.filter((b) => !/^(127\.|\[::1\]|::1)/.test(b));
  report(open.length ? "FAIL" : "PASS", `bind :${port}`, open.length ? `reachable beyond loopback: ${open.join(" ")}` : binds.join(" "));
}
if (value("MIADI_GATE_TRUST_LOOPBACK_HOST") === "1") report("PASS", "loopback trust", "declared; reads only");
if (value("MIADI_TRUST_TAILNET_SERVICE") && !value("MIADI_TAILNET_LOGINS"))
  report("WARN", "tailnet trust", "MIADI_TRUST_TAILNET_SERVICE set without MIADI_TAILNET_LOGINS: trust is off");

// Private stores must never sit under a root the /v viewer serves.
let roots = [repo];
if (value("MIADI_VIEW_ROOTS")) roots = value("MIADI_VIEW_ROOTS").split(":").filter(Boolean);
else {
  try {
    const config = JSON.parse(fs.readFileSync(path.join(repo, "config/view-roots.json"), "utf8"));
    roots.push(...(config.roots ?? []).map((r) => r?.path).filter((p) => typeof p === "string"));
  } catch {}
  const inquiry = value("MIADI_INQUIRY_ROOT") || value("INQUIRY_ROOT");
  if (inquiry) roots.push(inquiry);
}
const real = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
const inside = (child, parent) => { const rel = path.relative(real(parent), real(child)); return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel)); };
const privateStores = {
  identity: value("MIADI_IDENTITY_DIR") || "/srv/miadi/identity",
  ssh: path.join(os.homedir(), ".ssh"),
  // Prepared sessions hold a person's first prompt for an agent (lib/tide-prepared-store.ts, jgwill/Miadi#1022).
  "prepared sessions": value("MIADI_TIDE_PREPARED_DIR") || path.join(value("MIADI_FACTORY_DIR") || "/srv/miadi/factory", "prepared-sessions"),
};
for (const [label, dir] of Object.entries(privateStores)) {
  const under = roots.filter((r) => inside(dir, r));
  report(under.length ? "FAIL" : "PASS", `${label} store outside view roots`, under.length ? `${dir} is under ${under.join(", ")}` : dir);
}

// Env files hold every credential above; no other account may read them.
for (const file of loadedEnvFiles.map((f) => path.join(repo, f.path))) {
  const mode = fs.statSync(file).mode & 0o777;
  report(mode & 0o007 ? "FAIL" : "PASS", `mode ${path.relative(repo, file)}`, `${mode.toString(8)}${mode & 0o007 ? ": readable by other accounts, chmod o=" : ""}`);
}

// The review loop's annotator, resolved as @miadi/tide resolves it for the service:
// PLANNOTATOR_TUI_BIN, else plannotator-tui on the unit's PATH, else ~/.cargo/bin.
// Without --occurrence, marks on a repeated phrase are refused (jgwill/gaia#87).
let servicePath = process.env.PATH ?? "";
try {
  // The env was cleared above; systemctl --user needs XDG_RUNTIME_DIR to find the user manager.
  const unitEnv = execFileSync("systemctl", ["--user", "show", "miadi-server", "-p", "Environment", "--value"],
    { encoding: "utf8", env: { PATH: process.env.PATH, XDG_RUNTIME_DIR: `/run/user/${process.getuid()}` } });
  servicePath = unitEnv.split(/\s+/).find((e) => e.startsWith("PATH="))?.slice(5) || servicePath;
} catch {}
const executable = (p) => { try { fs.accessSync(p, fs.constants.X_OK); return fs.statSync(p).isFile(); } catch { return false; } };
const annotator = value("PLANNOTATOR_TUI_BIN")
  || servicePath.split(":").filter(Boolean).map((d) => path.join(d, "plannotator-tui")).find(executable)
  || path.join(os.homedir(), ".cargo/bin/plannotator-tui");
if (!executable(annotator)) report("WARN", "review annotator", `${annotator} not found: /api/tide/annotate cannot mark`);
else {
  const run = (arg) => { try { return execFileSync(annotator, [arg], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 10000 }); } catch (e) { return `${e.stdout ?? ""}${e.stderr ?? ""}`; } };
  const version = run("--version").trim() || "version unknown";
  const occurrence = run("--usage-probe").includes("--occurrence");
  report(occurrence ? "PASS" : "WARN", "review annotator", `${annotator} (${version})${occurrence ? ", takes --occurrence" : ": no --occurrence, a repeated phrase cannot be marked"}`);
}

const width = Math.max(...results.map((r) => r.check.length));
for (const r of results) console.log(`${r.level.padEnd(4)}  ${r.check.padEnd(width)}  ${r.detail}`);
const fails = results.filter((r) => r.level === "FAIL").length;
console.log(`\n${results.length} checks, ${fails} failed, ${results.filter((r) => r.level === "WARN").length} warnings (${dev ? "development" : "production"} env: ${loadedEnvFiles.map((f) => f.path).join(", ")})`);
process.exit(fails ? 1 : 0);
