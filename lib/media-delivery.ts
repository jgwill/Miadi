/**
 * A finished piece on its way to an episode (jgwill/Miadi#1390, rispecs/media-provider/connector-delivery.spec.md).
 *
 * A person decides first and the bytes come later, so the decision has to outlast the person's own request without
 * their token being kept. Miadi signs what they approved and writes it in its list: this episode, this place in it,
 * this SHA-256, this size, until this moment. Whoever holds that paper can do one thing with it, bring those exact
 * bytes to that exact place. When they come, the signature, the list and the approver's right are checked again.
 *
 * The bytes go to a temporary file while they are counted and hashed, then to the media door, which alone knows the
 * storage. Nothing that differs from what was approved reaches the door.
 */

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdtemp, open, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { MEDIA_TYPES, mediaRefusal, privateMediaPlaces, refusePrivateMedia, type EpisodeMediaInput, type PrivateMediaInput } from "@miadi/inquiry-weave";
import { deliverySecret, rememberApproval, wasApproved } from "@/lib/media-delivery-approvals";

export interface DeliveryGrant {
  /** The episode's folder, resolved when the person approved. */
  episode: string;
  media: EpisodeMediaInput;
  approver: { id: string; name: string };
  /** When it ends, in milliseconds. */
  exp: number;
}

export class DeliveryError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly detail?: Record<string, unknown>,
  ) {
    super(message);
  }
}

/** Seven days, as a decision's own card. */
export const DELIVERY_GRANT_MS = 7 * 24 * 3600 * 1000;

/** The largest piece a client delivers: 100 MiB, the most the factory's tunnel carries in one request (measured 2026-12-23). */
export function maxDeliveryBytes(env: NodeJS.ProcessEnv = process.env): number {
  const n = Number(env.MIADI_DELIVERY_MAX_BYTES);
  return Number.isSafeInteger(n) && n > 0 ? n : 100 * 1024 * 1024;
}

const unkept = (error: unknown) => {
  console.error("[media-delivery] approvals", error instanceof Error ? error.message : error);
  return new DeliveryError(503, "delivery_unavailable", "This Miadi cannot keep what was approved, so nothing is delivered now. Tell whoever keeps this Miadi.");
};

function signature(payload: string, env: NodeJS.ProcessEnv): Buffer {
  let secret: string;
  try {
    secret = deliverySecret(env);
  } catch (error) {
    throw unkept(error);
  }
  // The purpose is part of what is signed, so nothing else signed with this secret is ever a delivery.
  return createHmac("sha256", secret).update(`miadi/media-delivery/v2\n${payload}`).digest();
}

/** The signature alone. What a person approved is signed by `approveDelivery`, which also writes it in the list. */
export function signDelivery(grant: DeliveryGrant, env: NodeJS.ProcessEnv = process.env): string {
  const payload = Buffer.from(JSON.stringify(grant), "utf8").toString("base64url");
  return `${payload}.${signature(payload, env).toString("base64url")}`;
}

/** What a person approved, signed and written down. Called for a person's own decision and nothing else. */
export function approveDelivery(grant: DeliveryGrant, env: NodeJS.ProcessEnv = process.env): string {
  const token = signDelivery(grant, env);
  try {
    rememberApproval(token.split(".")[0]!, { approver: grant.approver.id, episode: grant.episode, sha256: grant.media.sha256, exp: grant.exp }, env);
  } catch (error) {
    throw unkept(error);
  }
  return token;
}

/** What a signed delivery allows, or the reason it allows nothing. */
export function readDelivery(token: string | null | undefined, now = Date.now(), env: NodeJS.ProcessEnv = process.env): DeliveryGrant {
  const refused = () => new DeliveryError(401, "delivery_refused", "These bytes answer to no approval. A piece is delivered after a person approved it.");
  const [payload, mac, ...rest] = (token ?? "").split(".");
  if (!payload || !mac || rest.length || token!.length > 8192) throw refused();
  const expected = signature(payload, env);
  const given = Buffer.from(mac, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw refused();
  let approved: boolean;
  try {
    approved = wasApproved(payload, env);
  } catch (error) {
    throw unkept(error);
  }
  if (!approved) throw refused();
  const grant = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as DeliveryGrant;
  if (!(grant.exp > now)) throw new DeliveryError(410, "delivery_expired", "The approval waited seven days for its bytes and ended. Ask again.");
  return grant;
}

/** Throws when a piece is said or named to be a private recording. It reads no file. */
export function refuseByName(piece: PrivateMediaInput): void {
  const reason = mediaRefusal(piece);
  if (reason) throw new DeliveryError(403, "private_media", reason);
}

/** The same, and by its bytes, or when that could not be told. */
export async function refusePrivateDelivery(piece: PrivateMediaInput, chronicleRoot: string): Promise<void> {
  const refused = await refusePrivateMedia(piece, { ...privateMediaPlaces(process.env), chronicleRoot });
  if (!refused) return;
  if (refused.code === "private") throw new DeliveryError(403, "private_media", refused.reason);
  console.error(`[media-delivery] a piece was refused, because ${refused.at} cannot be read.`);
  throw new DeliveryError(503, "not_compared", refused.reason);
}

export interface ReceivedFile {
  path: string;
  remove(): Promise<void>;
}

/**
 * The body as a temporary file, once its size and its SHA-256 are the approved ones. Anything else throws with no
 * file left: more bytes than approved stop the reading at once, and so does a body that sends nothing for a while.
 */
export async function receiveApproved(
  body: ReadableStream<Uint8Array> | null,
  approved: { bytes: number; sha256: string },
  options: { idleMs?: number; totalMs?: number; dir?: string } = {},
): Promise<ReceivedFile> {
  if (!body) throw new DeliveryError(400, "no_bytes", "The request carries no bytes.");
  const { idleMs = 30_000, totalMs = 15 * 60_000 } = options;
  const dir = await mkdtemp(join(options.dir ?? tmpdir(), "miadi-delivery-"));
  const remove = () => rm(dir, { recursive: true, force: true });
  const path = join(dir, randomBytes(8).toString("hex"));
  const reader = body.getReader();
  try {
    const file = await open(path, "wx", 0o600);
    const hash = createHash("sha256");
    let seen = 0;
    try {
      const ends = Date.now() + totalMs;
      for (;;) {
        let timer: NodeJS.Timeout | undefined;
        const slow = new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new DeliveryError(408, "too_slow", "The bytes stopped coming. Nothing was kept; send the file again.")), Math.max(1, Math.min(idleMs, ends - Date.now())));
        });
        const part = await Promise.race([reader.read(), slow]).finally(() => clearTimeout(timer));
        if (part.done) break;
        seen += part.value.byteLength;
        if (seen > approved.bytes) throw new DeliveryError(422, "size_mismatch", `More bytes came than the ${approved.bytes} that were approved. Nothing was kept.`, { approved: approved.bytes });
        hash.update(part.value);
        await file.write(part.value);
      }
    } finally {
      await file.close();
    }
    if (seen !== approved.bytes) throw new DeliveryError(422, "size_mismatch", `${seen} bytes came, and ${approved.bytes} were approved. Nothing was kept.`, { approved: approved.bytes, received: seen });
    const sha256 = hash.digest("hex");
    if (sha256 !== approved.sha256) throw new DeliveryError(422, "digest_mismatch", "This is not the file that was approved: its SHA-256 differs. Nothing was kept.", { approved: approved.sha256, received: sha256 });
    return { path, remove };
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    await remove();
    throw error instanceof DeliveryError ? error : new DeliveryError(400, "broken_upload", "The bytes stopped before the end. Nothing was kept; send the file again.");
  }
}

/** Hand the checked file to the media door (packages/media-door, PUT /o), which places it and answers its address. */
export async function storeInMediaDoor(file: string, grant: DeliveryGrant, env: NodeJS.ProcessEnv = process.env): Promise<{ address: string }> {
  const unavailable = (why: string) => new DeliveryError(502, "storage_unavailable", `The factory's media door did not take the piece: ${why}. Nothing was written in the episode; send the file again.`);
  const door = (env.MIADI_MEDIA_DOOR_INTERNAL_URL ?? "http://127.0.0.1:3371").replace(/\/+$/, "");
  const token = env.MIADI_API_TOKEN_WRITER?.trim();
  if (!door || !token) throw unavailable("it is not configured on this host");
  const { media } = grant;
  if (!MEDIA_TYPES.test(media.mime_type)) throw unavailable(`${media.mime_type} is not a type it is given`);
  let answer: Response;
  try {
    answer = await fetch(`${door}/o`, {
      method: "PUT",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": media.mime_type,
        "content-length": String(media.bytes),
        "x-miadi-nature": "rendering",
        "x-miadi-stage": "distributed",
        "x-miadi-episode": encodeURIComponent(grant.episode),
        "x-miadi-title": encodeURIComponent(media.title),
        ...(media.target.kind === "piece" && media.target.name ? { "x-miadi-name": encodeURIComponent(media.target.name) } : {}),
      },
      body: Readable.toWeb(createReadStream(file)) as ReadableStream<Uint8Array>,
      duplex: "half",
      redirect: "error",
      signal: AbortSignal.timeout(5 * 60_000),
    } as RequestInit);
  } catch (error) {
    console.error("[media-delivery] media door", error instanceof Error ? error.message : error);
    throw unavailable("it did not answer");
  }
  const said = (await answer.json().catch(() => null)) as { digest?: string; error?: string; message?: string } | null;
  // The door compares the bytes with the private recordings too. Its refusal is said as it is: the same file again changes nothing.
  if ((said?.error === "private_media" || said?.error === "not_compared") && said.message) throw new DeliveryError(answer.status, said.error, said.message);
  if (answer.status !== 201) throw unavailable(`it answered ${answer.status}${said?.error ? ` ${said.error}` : ""}`);
  if (said?.digest !== media.sha256) throw unavailable("it answered another digest");
  return { address: `miadi-media:${media.sha256}` };
}
