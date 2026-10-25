#!/usr/bin/env node
import { createReadStream } from "node:fs";
import { readFile, realpath, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MANIFEST_VERSION = "miadi.session-return.manifest.v0";
const CURRENT_VERSION = "miadi.session-return.current.v0";
const SHA256 = /^[a-f0-9]{64}$/;

export async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

function isInside(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative !== "" && relative !== ".." &&
    !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function candidatePath(root, relative) {
  if (typeof relative !== "string" || !relative || path.isAbsolute(relative) ||
      relative.includes("\0") || relative.split(/[\\/]/).includes("..")) {
    return null;
  }
  const candidate = path.resolve(root, relative);
  return isInside(root, candidate) ? candidate : null;
}

async function digest(file) {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  return hash.digest("hex");
}

function validate(manifest, current) {
  if (manifest?.schema_version !== MANIFEST_VERSION ||
      !manifest.session?.id || manifest.access?.classification !== "protected" ||
      !Array.isArray(manifest.evidence) || manifest.evidence.length === 0 ||
      !manifest.source?.ref || !manifest.authorial_context?.intent ||
      !manifest.session.last_known_status?.runtime ||
      !manifest.verification_receipt?.method ||
      !["resume", "branch", "defer", "close"].includes(manifest.proposed_disposition) ||
      !manifest.environment?.checkout?.repository ||
      !manifest.environment?.checkout?.revision ||
      !manifest.environment?.provider?.id) {
    throw new Error("Invalid protected session manifest v0");
  }
  if (current?.schema_version !== CURRENT_VERSION ||
      !Array.isArray(current.available_providers) ||
      !["running", "not_running", "unknown"].includes(current.session_runtime_status) ||
      !current.checkout || typeof current.evidence_locations !== "object" ||
      current.evidence_locations === null || Array.isArray(current.evidence_locations)) {
    throw new Error("Invalid current-environment claim v0");
  }
  const ids = new Set();
  for (const item of manifest.evidence) {
    if (typeof item.id !== "string" || !item.id ||
        typeof item.path !== "string" || !SHA256.test(item.sha256) ||
        ids.has(item.id)) {
      throw new Error("Invalid or duplicate evidence entry");
    }
    ids.add(item.id);
  }
}

async function inspectEvidence(root, item, locations) {
  const hasOverride = Object.hasOwn(locations, item.id);
  const observedPath = hasOverride ? locations[item.id] : item.path;
  const candidate = candidatePath(root, observedPath);
  const result = { id: item.id, kind: item.kind, recorded_path: item.path,
    observed_path: observedPath, status: "unknown" };
  if (!candidate) return { ...result, status: "invalid_path" };
  try {
    const real = await realpath(candidate);
    if (!isInside(root, real)) return { ...result, status: "invalid_path" };
    if (!(await stat(real)).isFile()) return { ...result, status: "not_a_file" };
    const actual = await digest(real);
    if (actual !== item.sha256) return { ...result, status: "changed" };
    return { ...result, status: observedPath === item.path ? "verified" : "relocated_verified" };
  } catch (error) {
    if (error.code === "ENOENT") return { ...result, status: "missing" };
    return { ...result, status: "unreadable" };
  }
}

export async function inspect(manifest, current, evidenceRoot) {
  validate(manifest, current);
  const root = await realpath(evidenceRoot);
  const evidence = [];
  for (const item of manifest.evidence) {
    evidence.push(await inspectEvidence(root, item, current.evidence_locations));
  }
  const recordedCheckout = manifest.environment.checkout;
  const checkout = !current.checkout.repository || !current.checkout.revision
    ? "unknown"
    : current.checkout.repository === recordedCheckout.repository &&
      current.checkout.revision === recordedCheckout.revision ? "match" : "changed";
  const provider = current.available_providers.includes(manifest.environment.provider.id)
    ? "available" : "unavailable";
  const runtime = current.session_runtime_status === "running"
    ? "running"
    : current.session_runtime_status === "not_running" &&
      ["ended", "not_running"].includes(manifest.session.last_known_status?.runtime)
      ? "not_running" : "unknown";
  const clean = evidence.every(item => item.status === "verified") &&
    checkout === "match" && provider === "available" && runtime === "not_running";
  return {
    schema_version: "miadi.session-return.inspection.v0",
    session_id: manifest.session.id,
    source_ref: manifest.source?.ref ?? null,
    access_classification: manifest.access.classification,
    current_claim_observed_at: current.observed_at ?? null,
    checks: { checkout, provider, runtime, evidence },
    disposition: clean ? "candidate_for_human_review" : "direct_resume_blocked",
    choices: [
      { action: "resume", available_for_review: clean },
      { action: "branch", available_for_review: true },
      { action: "defer", available_for_review: true },
      { action: "close", available_for_review: true }
    ],
    requires_human_decision: true,
    limits: [
      "Current provider and runtime state are supplied claims, not live probes.",
      "Matching files cannot certify recovery of a provider's internal context.",
      "This inspector does not launch, stop, or close a session."
    ]
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 5) {
    console.error("Usage: node inspect.mjs <manifest.json> <current.json> <evidence-root>");
    process.exitCode = 2;
  } else {
    try {
      const [manifest, current] = await Promise.all([
        readJson(process.argv[2]), readJson(process.argv[3])
      ]);
      console.log(JSON.stringify(await inspect(manifest, current, process.argv[4]), null, 2));
    } catch (error) {
      console.error(`Inspection failed: ${error.message}`);
      process.exitCode = 2;
    }
  }
}
