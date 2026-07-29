// GET    /api/view-roots — the directories the /v viewer may read from.
// POST   /api/view-roots — add one   { path, why }
// DELETE /api/view-roots?path=… — remove one
//
// Adding a root GRANTS READ ACCESS to every .md and .html file beneath it, to
// anyone holding a MIADI_API_TOKEN. So this route is the most privileged surface
// added on 2026-07-29, and it is deliberately harder to reach than the thing it
// configures: reads need a token, writes need a WRITER token plus the same
// second wall app/api/stc/steering uses, and every candidate path is validated
// against a refusal list before it is ever written.
//
// The whole reason this exists: /api/v/raw resolved caller input with no
// containment and served /etc/claude-code/CLAUDE.md to the open internet. The
// cure was an allowlist. An allowlist nobody can edit becomes a file someone
// edits by hand under pressure, so it gets a door — a narrow one.

import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { requireMiadiAuth } from "@/lib/api-gate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CONFIG_PATH = path.join(process.cwd(), "config", "view-roots.json");

/** The second wall, same shape as app/api/stc/steering's writer check. */
function isAuthorizedWriter(request: Request): boolean {
  const auth = request.headers.get("authorization");
  const token = auth && /^Bearer\s+/i.test(auth) ? auth.replace(/^Bearer\s+/i, "").trim() : null;
  if (!token) return false;
  const accepted = [
    process.env.MIADI_API_TOKEN_WRITER,
    process.env.ITERAX_TOKEN_WRITER,
    process.env.THREEWAY_TOKEN,
  ].filter((v): v is string => typeof v === "string" && v.length > 0);
  return accepted.includes(token);
}

type RootEntry = { path: string; why?: string };
type ViewRootsFile = { $comment?: unknown; roots?: RootEntry[]; notes?: unknown };

async function readConfig(): Promise<ViewRootsFile> {
  const raw = await fs.readFile(CONFIG_PATH, "utf8");
  return JSON.parse(raw) as ViewRootsFile;
}

/**
 * Paths that must never become a view root, because everything .md or .html
 * beneath them would become readable. Refused as exact matches AND as ancestors
 * of the candidate — adding `/` or `/home` would publish the host.
 */
const REFUSED_ROOTS = [
  "/", "/etc", "/home", "/root", "/var", "/usr", "/opt", "/srv", "/tmp",
  "/a", "/a/src", "/src", "/b", "/g", "/workspace", "/workspace/repos",
];

/** Directory names that carry secrets or private instruction files. */
const REFUSED_SEGMENTS = [".ssh", ".claude", ".config", ".gnupg", "node_modules", ".git"];

async function validateCandidate(candidate: string): Promise<string | null> {
  if (typeof candidate !== "string" || !candidate.trim()) return "path is required";
  if (!candidate.startsWith("/")) return "path must be absolute";

  let real: string;
  try {
    real = await fs.realpath(candidate);
  } catch {
    return "path does not exist on this host";
  }

  const stat = await fs.stat(real);
  if (!stat.isDirectory()) return "path must be a directory";

  if (REFUSED_ROOTS.includes(real)) {
    return `${real} is too broad to be a view root — everything markdown beneath it would become readable`;
  }
  for (const refused of REFUSED_ROOTS) {
    if (refused !== "/" && real === refused) return `${real} is refused`;
  }
  for (const segment of real.split(path.sep)) {
    if (REFUSED_SEGMENTS.includes(segment)) return `path contains a refused directory: ${segment}`;
  }
  // A home directory is never a view root, whatever its name.
  if (/^\/(home|root|Users)\/[^/]+\/?$/.test(real)) return "a home directory cannot be a view root";
  // Depth guard: three segments minimum, so /a/src or /srv/miadi cannot slip in.
  if (real.split(path.sep).filter(Boolean).length < 3) {
    return "path is too shallow — name the specific directory, not its parent";
  }
  // A directory holding private instructions is refused outright.
  for (const secret of ["CLAUDE.local.md", ".env"]) {
    try {
      await fs.access(path.join(real, secret));
      return `refused: ${real} contains ${secret}`;
    } catch {
      /* absent is what we want */
    }
  }
  return null;
}

export async function GET(request: Request) {
  const denied = requireMiadiAuth(request);
  if (denied) return denied;
  try {
    const config = await readConfig();
    const inquiry = process.env.MIADI_INQUIRY_ROOT || process.env.INQUIRY_ROOT || null;
    return NextResponse.json({
      configured: config.roots ?? [],
      implicit: [
        { path: process.cwd(), why: "the repository itself, resolved from the running process" },
        ...(inquiry
          ? [{ path: inquiry, why: "inquiry artefact store, from MIADI_INQUIRY_ROOT (falling back to INQUIRY_ROOT)" }]
          : []),
      ],
      configPath: CONFIG_PATH,
    });
  } catch (e) {
    return NextResponse.json(
      { error: "config unreadable", message: e instanceof Error ? e.message : "unknown" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const denied = requireMiadiAuth(request, { write: true });
  if (denied) return denied;
  if (!isAuthorizedWriter(request)) {
    return NextResponse.json(
      { error: "Unauthorized", message: "A writer token is required to widen what the viewer may read." },
      { status: 401 },
    );
  }

  let body: { path?: string; why?: string };
  try {
    body = (await request.json()) as { path?: string; why?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const candidate = (body.path ?? "").trim();
  const problem = await validateCandidate(candidate);
  if (problem) return NextResponse.json({ error: "Refused", message: problem }, { status: 422 });

  const why = (body.why ?? "").trim();
  if (why.length < 8) {
    return NextResponse.json(
      { error: "Refused", message: "Say why this root is safe to publish — a reason is part of the record." },
      { status: 422 },
    );
  }

  try {
    const config = await readConfig();
    const roots = config.roots ?? [];
    const real = await fs.realpath(candidate);
    if (roots.some((r) => r.path === candidate || r.path === real)) {
      return NextResponse.json({ error: "Refused", message: "already a view root" }, { status: 409 });
    }
    roots.push({ path: real, why });
    config.roots = roots;
    // Written atomically: a half-written allowlist would fail closed to the
    // repository only, but a truncated file is still a config nobody can read.
    const tmp = `${CONFIG_PATH}.tmp`;
    await fs.writeFile(tmp, `${JSON.stringify(config, null, 2)}\n`, "utf8");
    await fs.rename(tmp, CONFIG_PATH);
    return NextResponse.json({ added: { path: real, why }, roots: config.roots }, { status: 201 });
  } catch (e) {
    return NextResponse.json(
      { error: "write failed", message: e instanceof Error ? e.message : "unknown" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const denied = requireMiadiAuth(request, { write: true });
  if (denied) return denied;
  if (!isAuthorizedWriter(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const target = new URL(request.url).searchParams.get("path");
  if (!target) return NextResponse.json({ error: "path query parameter is required" }, { status: 400 });

  try {
    const config = await readConfig();
    const before = (config.roots ?? []).length;
    config.roots = (config.roots ?? []).filter((r) => r.path !== target);
    if (config.roots.length === before) {
      return NextResponse.json({ error: "not found", message: `${target} is not a configured view root` }, { status: 404 });
    }
    const tmp = `${CONFIG_PATH}.tmp`;
    await fs.writeFile(tmp, `${JSON.stringify(config, null, 2)}\n`, "utf8");
    await fs.rename(tmp, CONFIG_PATH);
    return NextResponse.json({ removed: target, roots: config.roots });
  } catch (e) {
    return NextResponse.json(
      { error: "write failed", message: e instanceof Error ? e.message : "unknown" },
      { status: 500 },
    );
  }
}
