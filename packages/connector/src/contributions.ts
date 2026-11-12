/**
 * Private staging for a Research Participant's deliveries (jgwill/Miadi#976,
 * rispecs/research-participant/contribution-delivery-and-trace.spec.md).
 *
 * A delivery is stored under the connector's state directory, read back, and
 * answered with a receipt: each file's bytes and sha256 as read from disk after
 * writing. It opens no issue, makes no commit, pushes nothing and publishes
 * nothing. A retry with the same idempotency key returns the first receipt.
 */
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const MAX_FILES = 50;
export const MAX_DELIVERY_BYTES = 2 * 1024 * 1024;
const PATH = /^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/;

export class DeliveryRefusal extends Error {}

export interface DeliveryFile {
  path: string;
  text: string;
  media_type?: string;
}

export interface SourceLocator {
  url?: string;
  doi?: string;
  retrieved_at?: string;
  review_version?: string;
  screenwalk_timestamp?: string;
  locator?: string;
}

export interface Finding {
  statement: string;
  claim_category: string;
  sources: SourceLocator[];
}

export interface DeliveryManifest {
  title: string;
  language: string;
  contribution_id: string;
  inquiry_ref: string;
  input_ref: string;
  context_snapshot_ref: string;
  files: { path: string; media_type: string; bytes: number; sha256: string }[];
  findings: Finding[];
  limitations: string[];
  open_questions: string[];
  next_actions: string[];
  audience: "private";
  reuse_restrictions: string[];
  /** As the participant reported them. */
  capabilities_used: string[];
}

export interface DeliveryReceipt {
  artifact_id: string;
  version: number;
  storage: "connector private staging";
  location: string;
  verified: { path: string; bytes: number; sha256: string }[];
  audience: "private";
  inquiry_ref: string;
  handoff: "stored" | "handoff_pending" | "acknowledged" | "accepted" | "implemented";
  side_effects: string[];
  partial_failures: string[];
  continuation: string;
  stored_at: string;
}

const sha256 = (b: Buffer | string) => createHash("sha256").update(b).digest("hex");
const folderOf = (id: string) => id.replace(/[^A-Za-z0-9._-]/g, "_");

export function stagingRoot(stateDir: string): string {
  return join(stateDir, "contributions");
}

function mediaTypeOf(path: string): string {
  if (/\.md$/i.test(path)) return "text/markdown";
  if (/\.json$/i.test(path)) return "application/json";
  if (/\.ya?ml$/i.test(path)) return "application/yaml";
  if (/\.csv$/i.test(path)) return "text/csv";
  return "text/plain";
}

function checkFiles(files: DeliveryFile[]): void {
  if (!files.length) throw new DeliveryRefusal("A delivery holds at least one file.");
  if (files.length > MAX_FILES) throw new DeliveryRefusal(`A delivery holds at most ${MAX_FILES} files.`);
  const seen = new Set<string>();
  let total = 0;
  for (const f of files) {
    if (!PATH.test(f.path) || f.path.length > 200 || f.path.split("/").some((s) => s === "." || s === "..")) {
      throw new DeliveryRefusal(`Not a file path a delivery accepts: ${f.path}. Use letters, digits, dot, dash and underscore, with / between folders.`);
    }
    if (seen.has(f.path)) throw new DeliveryRefusal(`Two files have the path ${f.path}.`);
    seen.add(f.path);
    total += Buffer.byteLength(f.text, "utf8");
  }
  if (total > MAX_DELIVERY_BYTES) throw new DeliveryRefusal(`A delivery holds at most ${MAX_DELIVERY_BYTES} bytes of text in one call.`);
}

function idempotencyFile(stateDir: string, contributionId: string): string {
  return join(stagingRoot(stateDir), folderOf(contributionId), "idempotency.json");
}

function readIdempotency(stateDir: string, contributionId: string): Record<string, DeliveryReceipt> {
  const file = idempotencyFile(stateDir, contributionId);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
}

/** The next version of an artifact of this contribution, or 1 for a new one. */
function nextVersion(dir: string): number {
  if (!existsSync(dir)) return 1;
  const versions = readdirSync(dir).map((n) => /^v(\d+)$/.exec(n)?.[1]).filter(Boolean).map(Number);
  return versions.length ? Math.max(...versions) + 1 : 1;
}

/**
 * Store a delivery privately and read it back. `artifact_id` names an earlier
 * artifact of the same contribution to add a version to it.
 */
export function stageDelivery(
  stateDir: string,
  input: {
    contribution_id: string;
    idempotency_key: string;
    artifact_id?: string;
    files: DeliveryFile[];
    manifest: Omit<DeliveryManifest, "files" | "audience">;
  },
): { receipt: DeliveryReceipt; manifest: DeliveryManifest; replayed: boolean } {
  const known = readIdempotency(stateDir, input.contribution_id)[input.idempotency_key];
  if (known) {
    const manifest = JSON.parse(readFileSync(join(stagingRoot(stateDir), known.location, "manifest.json"), "utf8")) as DeliveryManifest;
    return { receipt: known, manifest, replayed: true };
  }
  checkFiles(input.files);
  const contributionDir = join(stagingRoot(stateDir), folderOf(input.contribution_id));
  if (input.artifact_id && !existsSync(join(contributionDir, "deliveries", folderOf(input.artifact_id)))) {
    throw new DeliveryRefusal(`No artifact ${input.artifact_id} in this contribution.`);
  }
  const artifactId = input.artifact_id ?? `artifact:${randomUUID()}`;
  const artifactDir = join(contributionDir, "deliveries", folderOf(artifactId));
  mkdirSync(artifactDir, { recursive: true, mode: 0o700 });
  const version = nextVersion(artifactDir);
  const location = join(folderOf(input.contribution_id), "deliveries", folderOf(artifactId), `v${version}`);
  const final = join(stagingRoot(stateDir), location);
  const temp = `${final}.${process.pid}.${Date.now()}.tmp`;
  mkdirSync(join(temp, "files"), { recursive: true, mode: 0o700 });
  try {
    for (const f of input.files) {
      const target = join(temp, "files", f.path);
      mkdirSync(join(target, ".."), { recursive: true, mode: 0o700 });
      writeFileSync(target, f.text, { encoding: "utf8", mode: 0o600 });
    }
    renameSync(temp, final);
  } catch (error) {
    rmSync(temp, { recursive: true, force: true });
    throw error;
  }
  // What is on disk now, not what was sent: the receipt reports the bytes read back.
  const verified = input.files.map((f) => {
    const bytes = readFileSync(join(final, "files", f.path));
    return { path: f.path, bytes: bytes.byteLength, sha256: sha256(bytes) };
  });
  const partial = input.files.filter((f, i) => sha256(Buffer.from(f.text, "utf8")) !== verified[i]!.sha256).map((f) => `${f.path}: the bytes read back differ from the bytes sent`);
  const manifest: DeliveryManifest = {
    ...input.manifest,
    files: input.files.map((f, i) => ({ path: f.path, media_type: f.media_type ?? mediaTypeOf(f.path), bytes: verified[i]!.bytes, sha256: verified[i]!.sha256 })),
    audience: "private",
  };
  const receipt: DeliveryReceipt = {
    artifact_id: artifactId,
    version,
    storage: "connector private staging",
    location,
    verified,
    audience: "private",
    inquiry_ref: input.manifest.inquiry_ref,
    handoff: "stored",
    side_effects: [],
    partial_failures: partial,
    continuation: `get_contribution with contribution_id ${input.contribution_id} reads it back; deliver_contribution with artifact_id ${artifactId} adds a version.`,
    stored_at: new Date().toISOString(),
  };
  writeFileSync(join(final, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n", { mode: 0o600 });
  writeFileSync(join(final, "receipt.json"), JSON.stringify(receipt, null, 2) + "\n", { mode: 0o600 });
  const index = readIdempotency(stateDir, input.contribution_id);
  index[input.idempotency_key] = receipt;
  writeFileSync(idempotencyFile(stateDir, input.contribution_id), JSON.stringify(index, null, 2) + "\n", { mode: 0o600 });
  return { receipt, manifest, replayed: false };
}

/** Every delivery of a contribution, newest version last, each checked again against its receipt; with the text of its files when asked. */
export function readDeliveries(stateDir: string, contributionId: string, withText = false) {
  const root = join(stagingRoot(stateDir), folderOf(contributionId), "deliveries");
  if (!existsSync(root)) return [];
  const out = [];
  for (const artifact of readdirSync(root).sort()) {
    for (const v of readdirSync(join(root, artifact)).filter((n) => /^v\d+$/.test(n)).sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))) {
      const dir = join(root, artifact, v);
      const receipt = JSON.parse(readFileSync(join(dir, "receipt.json"), "utf8")) as DeliveryReceipt;
      const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8")) as DeliveryManifest;
      const files = manifest.files.map((f) => {
        const full = join(dir, "files", f.path);
        const bytes = existsSync(full) ? readFileSync(full) : null;
        const intact = bytes !== null && bytes.byteLength === f.bytes && sha256(bytes) === f.sha256;
        return { ...f, intact, ...(withText && bytes ? { text: bytes.toString("utf8") } : {}) };
      });
      out.push({ receipt, manifest: { ...manifest, files }, integrity: files.every((f) => f.intact) ? "intact" : "changed_since_stored" });
    }
  }
  return out;
}
