// The actors of this host (jgwill/Miadi#1024): the mailbox reader and the teller are the factory mail
// skill's scripts, the runner starts a program without a shell, and the offer is one call to the prepared
// sessions API (jgwill/Miadi#1022).

import { execFile, spawn } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Actors, CommandResult } from "./act";
import type { OfferPlan, RecordPlan } from "./record";

const clean = (text: string, max: number) => text.replace(/[^\P{Cc}\n]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max);

function python(env: NodeJS.ProcessEnv, script: string, args: string[], timeoutMs: number): Promise<string> {
  const scripts = env.MIADI_FACTORY_MAIL_SCRIPTS;
  if (!scripts) return Promise.reject(new Error("MIADI_FACTORY_MAIL_SCRIPTS is not set: the folder of the factory mail scripts"));
  return new Promise((resolve, reject) => {
    execFile(env.MIADI_PYTHON || "/usr/bin/python3", ["-I", join(scripts, script), ...args], { timeout: timeoutMs, maxBuffer: 8 * 1024 * 1024, env }, (error, stdout, stderr) => {
      if (error) reject(new Error(`${script}: ${clean(String(stderr) || error.message, 300)}`));
      else resolve(String(stdout));
    });
  });
}

/** Starts the reception's program with its arguments, no shell, and answers its exit code and last line. */
export function runCommand(command: NonNullable<RecordPlan["command"]>, env: Record<string, string>, base: NodeJS.ProcessEnv = process.env): Promise<CommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(command.argv[0], command.argv.slice(1), { cwd: command.cwd, env: { ...base, ...env }, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    const keep = (held: string, chunk: Buffer) => (held + chunk.toString("utf8")).slice(-65_536);
    child.stdout.on("data", (chunk: Buffer) => (out = keep(out, chunk)));
    child.stderr.on("data", (chunk: Buffer) => (err = keep(err, chunk)));
    const timer = setTimeout(() => child.kill("SIGKILL"), (command.timeout_seconds ?? 300) * 1000);
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      if (signal) return reject(new Error(`ended by ${signal} after ${command.timeout_seconds ?? 300} s at most`));
      const lines = (out.trim() ? out : err).split("\n").map((l) => clean(l, 300)).filter(Boolean);
      resolve({ code: code ?? 1, last_line: lines[lines.length - 1] ?? "" });
    });
  });
}

/**
 * Makes one prepared session through POST /api/tide/prepared. This function is the whole of `offer`:
 * what waits behind it is the cockpit's own record, its store and its gate.
 */
export async function offerPreparedSession(plan: OfferPlan, opts: { baseUrl: string; token: string; fetch?: typeof fetch }): Promise<{ id: string; href: string }> {
  const response = await (opts.fetch ?? fetch)(`${opts.baseUrl.replace(/\/+$/, "")}/api/tide/prepared`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${opts.token}` },
    body: JSON.stringify(plan),
  });
  let body: { prepared?: { id?: unknown }; href?: unknown; error?: unknown } = {};
  try {
    body = (await response.json()) as typeof body;
  } catch {
    /* an answer that is not JSON is reported by its status */
  }
  if (response.status !== 201 || typeof body.prepared?.id !== "string" || typeof body.href !== "string") {
    throw new Error(`the prepared sessions API answered ${response.status}${typeof body.error === "string" ? `: ${clean(body.error, 200)}` : ""}`);
  }
  return { id: body.prepared.id, href: body.href };
}

/** One literal key of an env file, never sourced, or undefined. */
function keyOf(file: string | undefined, name: string): string | undefined {
  if (!file) return undefined;
  try {
    const match = new RegExp(`^(?:export )?${name}="?([^"\\n]+)"?`, "m").exec(readFileSync(file, "utf8"));
    return match?.[1];
  } catch {
    return undefined;
  }
}

export function hostActors(env: NodeJS.ProcessEnv = process.env): Actors {
  return {
    readMailBody: (uid) => python(env, "read_mail.py", ["--uid", "--full", String(uid), "--body"], 60_000),
    run: (command, extra) => runCommand(command, extra, env),
    offer: (plan) => {
      const token = env.MIADI_API_TOKEN_WRITER || keyOf(env.MIADI_ENV_FILE, "MIADI_API_TOKEN_WRITER");
      if (!token) throw new Error("no write token: MIADI_API_TOKEN_WRITER, in the environment or in the file MIADI_ENV_FILE names");
      const site = (env.MIADI_PUBLIC_URL || "").replace(/\/+$/, "");
      return offerPreparedSession(plan, { baseUrl: env.MIADI_URL || "http://127.0.0.1:3335", token }).then((made) => ({ id: made.id, href: made.href.startsWith("/") ? `${site}${made.href}` : made.href }));
    },
    tell: async (to, subject, text) => {
      const dir = mkdtempSync(join(tmpdir(), "miadi-reception-tell-"));
      try {
        const file = join(dir, "line.txt");
        writeFileSync(file, `${text}\n`, { mode: 0o600 });
        await python(env, "tell_mail.py", ["--to", to, "--subject", subject, "--body", file], 60_000);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  };
}
