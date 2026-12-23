/**
 * A finished piece a person's client delivers to an episode (jgwill/Miadi#1390,
 * rispecs/media-provider/connector-delivery.spec.md).
 *
 * The request holds a description: a digest, a size, a type, a place. A person decides on that, and the bytes come
 * afterwards, from the file field of a client (ChatGPT) or with PUT /deliveries/<request id> (an agent on a machine).
 * The connector passes them to Miadi's episode door and keeps none: Miadi compares them with what was approved,
 * stores them and writes the episode's record. What lets them in is a delivery Miadi signed when the approver
 * decided, for that digest in that place alone, so the connector holds no right to write in an episode.
 *
 * A client's temporary address is held in this process's memory while its request waits, and nowhere else: not in
 * the ledger, the journal or an answer. No sentence here repeats one.
 */
import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { current, newRecordId, type ConnectorRecord } from "./records.js";
import type { MiadiPerson } from "./people.js";
import { MiadiError, type MiadiClient } from "./miadi.js";
import type { JsonFile, Ledger } from "./store.js";

export const DELIVERY_KIND = "media_delivery_request" as const;

/** What a client's file field carries (developers.openai.com/apps-sdk/reference, read 2026-12-23). */
export interface ClientFile {
  download_url: string;
  file_id: string;
  mime_type?: string;
  file_name?: string;
}

export type DeliveryTarget = { kind: "piece"; name?: string } | { kind: "film_version"; film: string; version: string };

export interface DeliveryState {
  /** The delivery Miadi signed at the approval, by request. It opens nothing but the approved bytes' own place. */
  requests: Record<string, { delivery: string; episode: string; expires_at: string }>;
}
export const emptyDeliveryState = (): DeliveryState => ({ requests: {} });

export class DeliveryRefusal extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 409,
    readonly detail?: unknown,
  ) {
    super(message);
  }
}

/** Where ChatGPT serves the files it hands a tool. MIADI_DELIVERY_FILE_HOSTS replaces it; a leading dot takes the hosts under it. */
export const DEFAULT_FILE_HOSTS: readonly string[] = [".oaiusercontent.com"];
/** The most one request through the factory's tunnel carries (measured 2026-12-23). */
export const DEFAULT_MAX_BYTES = 100 * 1024 * 1024;
const REDIRECTS = 3;
const AT_ONCE = 3;
const REMEMBERED = 200;

export function hostAllowed(host: string, hosts: readonly string[]): boolean {
  const h = host.toLowerCase();
  return hosts.some((x) => (x.startsWith(".") ? h.endsWith(x) && h.length > x.length : h === x));
}

/** The address when it may be read: https, the usual port, no name in it, a host the configuration lists. */
export function checkedFileUrl(raw: string, hosts: readonly string[]): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new DeliveryRefusal("invalid_file", "The file's address is not one.", 422);
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) throw new DeliveryRefusal("file_address_refused", "A file is read from a plain https address only.", 422);
  if (!hostAllowed(url.hostname, hosts)) {
    throw new DeliveryRefusal("file_address_refused", `Files are not read from ${url.hostname}. The hosts this connector reads from are set by MIADI_DELIVERY_FILE_HOSTS.`, 422, { host: url.hostname });
  }
  return url;
}

interface OpenedFile {
  host: string;
  mime?: string;
  length?: number;
  body: AsyncGenerator<Uint8Array>;
}

export interface FileFacts {
  sha256: string;
  bytes: number;
  mime?: string;
  host: string;
  answered_at: string;
}

const sizeWords = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n >= 1000 ? `${Math.round(n / 1000)} kB` : `${n} bytes`);

/** Words somebody else chose, inside a sentence of ours: no character that hides, breaks the line or turns it around. */
const plain = (s: unknown) => String(s ?? "").replace(/[\p{C}\p{Zl}\p{Zp}]+/gu, " ").trim();

/** The sentence the approver reads: what is stored, from which file, where it is written, who opens it. */
export function deliveryConsequence(b: Record<string, any>): string {
  const length = typeof b.seconds === "number" ? `, ${Math.floor(b.seconds / 60)}:${String(Math.round(b.seconds % 60)).padStart(2, "0")}` : "";
  const place = b.target?.kind === "film_version" ? `as ${b.target.version} of the film ${b.target.film} in ${b.record}` : `in its ${b.record}`;
  // A recording that was cut or converted is known by its name alone, so the person reads it.
  const file = plain(b.file_name) ? `the file "${plain(b.file_name)}"` : "a file whose name was not given";
  return `Approving stores "${plain(b.title)}", from ${file} (${sizeWords(Number(b.bytes))}, ${b.mime_type}${length}), for episode ${b.episode}, writes its address ${place} and pushes the commit. Any person signed in to Miadi who has the address can open it.${b.visitors ? " The episode is read without a sign-in, so its page names the piece to visitors; the piece itself still asks for one." : ""}`;
}

export class Deliveries {
  /** The addresses clients gave, by request, for as long as this process runs. */
  private readonly addresses = new Map<string, string>();
  private readonly busy = new Set<string>();
  private reading = 0;

  constructor(
    private readonly o: {
      ledger: Ledger<ConnectorRecord>;
      state: JsonFile<DeliveryState>;
      miadiUrl: string;
      publicUrl: string;
      hosts?: readonly string[];
      maxBytes?: number;
      fetchImpl?: typeof fetch;
      idleMs?: number;
      log?: (event: Record<string, unknown>) => void;
    },
  ) {}

  private get fetch(): typeof fetch {
    return this.o.fetchImpl ?? fetch;
  }

  // ── reading a client's file ─────────────────────────────────────────────

  private async open(address: string): Promise<OpenedFile> {
    const hosts = this.o.hosts ?? DEFAULT_FILE_HOSTS;
    const max = this.o.maxBytes ?? DEFAULT_MAX_BYTES;
    const idleMs = this.o.idleMs ?? 30_000;
    let url = checkedFileUrl(address, hosts);
    const stop = new AbortController();
    let timer = setTimeout(() => stop.abort(), idleMs);
    const alive = () => {
      clearTimeout(timer);
      timer = setTimeout(() => stop.abort(), idleMs);
    };
    const gone = (host: string) => new DeliveryRefusal("file_unavailable", `${host} did not give the file. Its address may have ended: call the tool again with the file.`, 422, { host });
    try {
      for (let hop = 0; ; hop++) {
        const res = await this.fetch(url, { redirect: "manual", signal: stop.signal, headers: { accept: "*/*" } }).catch(() => {
          throw gone(url.hostname);
        });
        if (res.status >= 300 && res.status < 400) {
          await res.body?.cancel().catch(() => undefined);
          const to = res.headers.get("location");
          if (!to || hop >= REDIRECTS) throw gone(url.hostname);
          url = checkedFileUrl(new URL(to, url).href, hosts);
          continue;
        }
        const host = url.hostname;
        if (!res.ok || !res.body) {
          await res.body?.cancel().catch(() => undefined);
          throw gone(host);
        }
        const length = Number(res.headers.get("content-length") ?? NaN);
        const tooLarge = () => new DeliveryRefusal("too_large", `The file is larger than the ${sizeWords(max)} delivered this way.`, 413, { max_bytes: max });
        if (length > max) {
          await res.body.cancel().catch(() => undefined);
          throw tooLarge();
        }
        const body = res.body;
        const read = async function* (): AsyncGenerator<Uint8Array> {
          let seen = 0;
          try {
            for await (const chunk of body as unknown as AsyncIterable<Uint8Array>) {
              alive();
              seen += chunk.byteLength;
              if (seen > max) throw tooLarge();
              yield chunk;
            }
          } catch (error) {
            throw error instanceof DeliveryRefusal ? error : gone(host);
          } finally {
            clearTimeout(timer);
            stop.abort();
          }
        };
        const mime = res.headers.get("content-type")?.split(";")[0]?.trim();
        return { host, ...(mime ? { mime } : {}), ...(Number.isFinite(length) && !res.headers.get("content-encoding") ? { length } : {}), body: read() };
      }
    } catch (error) {
      clearTimeout(timer);
      throw error;
    }
  }

  /** Read a client's file once, to say what it is. None of it is kept. */
  async describe(file: ClientFile): Promise<FileFacts> {
    if (this.reading >= AT_ONCE) throw new DeliveryRefusal("busy", "Several files are being read now. Ask again in a minute.", 503);
    this.reading++;
    try {
      const answered_at = new Date().toISOString();
      const opened = await this.open(file.download_url);
      const hash = createHash("sha256");
      let bytes = 0;
      for await (const chunk of opened.body) {
        hash.update(chunk);
        bytes += chunk.byteLength;
      }
      this.o.log?.({ phase: "delivery_file_read", host: opened.host, answered_at, bytes });
      return { sha256: hash.digest("hex"), bytes, host: opened.host, answered_at, ...(opened.mime ? { mime: opened.mime } : {}) };
    } finally {
      this.reading--;
    }
  }

  remember(id: string, address: string): void {
    this.addresses.delete(id);
    this.addresses.set(id, address);
    for (const old of this.addresses.keys()) {
      if (this.addresses.size <= REMEMBERED) break;
      this.addresses.delete(old);
    }
  }

  // ── the approved run ────────────────────────────────────────────────────

  /**
   * What an approval does: Miadi checks the approver and signs the delivery, then the bytes are read from the
   * client's address when this process still has it and it still answers. Else the request waits for them.
   */
  async approve(record: ConnectorRecord, approver: MiadiPerson, miadi: MiadiClient): Promise<Record<string, unknown>> {
    const b = record.body as Record<string, any>;
    let signed: any;
    try {
      signed = await miadi.request(
        approver.token,
        "POST",
        `/api/chronicle/episodes/${encodeURIComponent(b.episode)}/media`,
        { target: b.target, title: b.title, sha256: b.sha256, bytes: b.bytes, mime_type: b.mime_type, nature: "rendering", ...(b.file_name ? { file_name: b.file_name } : {}), requested_by: record.actor.name, request: record.id },
        60_000,
      );
    } catch (e) {
      if (e instanceof MiadiError) return { outcome: "failed", status: e.status, response: e.body };
      throw e;
    }
    this.o.state.update((s) => {
      for (const [id, x] of Object.entries(s.requests)) if (!(Date.parse(x.expires_at) > Date.now())) delete s.requests[id];
      s.requests[record.id] = { delivery: signed.delivery, episode: signed.episode.path, expires_at: signed.expires_at };
    });
    const address = this.addresses.get(record.id);
    let why: string | undefined;
    if (address || signed.already === true) {
      try {
        const opened = address && signed.already !== true ? await this.open(address) : undefined;
        const done = await this.send(record, opened?.body ?? null, opened?.length);
        return this.finished(record.id, done);
      } catch (error) {
        if (!(error instanceof DeliveryRefusal)) throw error;
        why = error.message;
      }
    }
    return { outcome: "awaiting_bytes", expires_at: signed.expires_at, ...(why ? { last_try: { at: new Date().toISOString(), message: why } } : {}) };
  }

  private finished(id: string, done: Record<string, any>): Record<string, unknown> {
    this.addresses.delete(id);
    this.o.state.update((s) => void delete s.requests[id]);
    return { outcome: "delivered", delivered_at: new Date().toISOString(), address: done.address, open: done.open, record: done.record, ...(done.commit ? { commit: done.commit } : {}), ...(done.push ? { push: done.push } : {}) };
  }

  /** Pass the bytes to Miadi's door with the signed delivery. Miadi's own words come back when it refuses. */
  private async send(record: ConnectorRecord, body: AsyncIterable<Uint8Array> | null, length?: number): Promise<Record<string, any>> {
    const held = this.o.state.read().requests[record.id];
    if (!held || !(Date.parse(held.expires_at) > Date.now())) throw new DeliveryRefusal("delivery_expired", "The approval waited seven days for its file and ended. Ask again with request_media_delivery.", 410);
    if (this.busy.has(record.id)) throw new DeliveryRefusal("being_delivered", "The file of this request is arriving now. Read get_run_result in a moment.");
    if (this.busy.size >= AT_ONCE) throw new DeliveryRefusal("busy", "Several files are arriving now. Send this one again in a minute.", 503);
    this.busy.add(record.id);
    let broken: DeliveryRefusal | undefined;
    const pass = async function* (source: AsyncIterable<Uint8Array>): AsyncGenerator<Uint8Array> {
      try {
        yield* source;
      } catch (error) {
        broken = error instanceof DeliveryRefusal ? error : new DeliveryRefusal("broken_upload", "The file stopped before its end. Nothing was kept; send it again.", 400);
        throw broken;
      }
    };
    try {
      let res: Response;
      try {
        res = await this.fetch(`${this.o.miadiUrl}/api/chronicle/episodes/${encodeURIComponent(held.episode)}/media`, {
          method: "PUT",
          headers: { accept: "application/json", "x-miadi-delivery": held.delivery, "content-type": "application/octet-stream", ...(length !== undefined ? { "content-length": String(length) } : {}) },
          ...(body ? { body: Readable.toWeb(Readable.from(pass(body), { objectMode: false })), duplex: "half" } : {}),
          redirect: "error",
          signal: AbortSignal.timeout(20 * 60_000),
        } as unknown as RequestInit);
      } catch {
        throw broken ?? new DeliveryRefusal("unavailable", "Miadi did not take the file. Nothing is lost: send it again.", 503);
      }
      const said = (await res.json().catch(() => null)) as Record<string, any> | null;
      if (!res.ok || !said) throw new DeliveryRefusal(String(said?.error ?? "miadi_error"), String(said?.message ?? `Miadi answered ${res.status}.`) + (said?.next ? ` ${said.next}` : ""), res.ok ? 502 : res.status === 401 || res.status === 403 ? 409 : res.status, said?.detail);
      return said;
    } finally {
      this.busy.delete(record.id);
    }
  }

  // ── bytes that come after the approval ──────────────────────────────────

  /** The request when this person is the one who asked for it. Another's reads as one that does not exist. */
  requestOf(id: string, person: MiadiPerson): ConnectorRecord {
    const r = current(this.o.ledger.all()).find((x) => x.id === id && x.kind === DELIVERY_KIND);
    if (!r || r.actor.person_id !== person.id) throw new DeliveryRefusal("not_found", "No delivery you asked for has that id. Only the person or the agent who asked brings the file.", 404);
    return r;
  }

  /** What the request waits for, for whoever asked. Undefined when it waits for no file. */
  howToBring(r: ConnectorRecord): Record<string, unknown> | undefined {
    const receipt = (r.completion_receipt ?? {}) as Record<string, any>;
    if (r.kind !== DELIVERY_KIND || r.state !== "in_progress" || receipt.outcome !== "awaiting_bytes") return undefined;
    const put = `${this.o.publicUrl}/deliveries/${encodeURIComponent(r.id)}`;
    return {
      until: receipt.expires_at,
      with_a_file_field: `deliver_media with request_id ${r.id} and the same file.`,
      with_a_file_on_a_machine: { method: "PUT", url: put, authorization: "Bearer <the Miadi token of whoever asked>", example: `curl --fail-with-body -T FILE -H "Authorization: Bearer $MIADI_ACCOUNT_TOKEN" '${put}'` },
      ...(receipt.last_try ? { last_try: receipt.last_try } : {}),
    };
  }

  async fromAddress(id: string, person: MiadiPerson, address: string | undefined): Promise<Record<string, unknown>> {
    return this.bring(id, person, "deliver_media", async () => {
      const at = address ?? this.addresses.get(id);
      if (!at) throw new DeliveryRefusal("file_needed", "This request waits for its file. Call deliver_media with the file, or send it with PUT.", 409, this.howToBring(this.requestOf(id, person)));
      const opened = await this.open(at);
      return { body: opened.body, length: opened.length };
    });
  }

  async fromBody(id: string, person: MiadiPerson, body: AsyncIterable<Uint8Array>, length: number | undefined): Promise<Record<string, unknown>> {
    return this.bring(id, person, "PUT", async () => ({ body, length }));
  }

  private async bring(id: string, person: MiadiPerson, via: string, source: () => Promise<{ body: AsyncIterable<Uint8Array>; length?: number }>): Promise<Record<string, unknown>> {
    const r = this.requestOf(id, person);
    const receipt = (r.completion_receipt ?? {}) as Record<string, any>;
    if (receipt.outcome === "delivered") return { state: "delivered", already: true, address: receipt.address, open: receipt.open };
    if (r.approval_state === "awaiting_approval") throw new DeliveryRefusal("not_approved", "A person has not decided on this delivery yet. Nothing was read.");
    if (r.approval_state !== "approved") throw new DeliveryRefusal("not_approved", "This delivery was not approved. Nothing was read.");
    if (r.state !== "in_progress" || receipt.outcome !== "awaiting_bytes") throw new DeliveryRefusal("not_waiting", "This delivery does not wait for a file. Read get_run_result.");
    const b = r.body as Record<string, any>;
    try {
      const { body, length } = await source();
      if (length !== undefined && length !== b.bytes) throw new DeliveryRefusal("size_mismatch", `The file is ${length} bytes, and ${b.bytes} were approved. Nothing was read.`, 422, { approved: b.bytes, received: length });
      const done = this.finished(id, await this.send(r, body, length));
      this.append(r, person, via, "completed", { ...receipt, last_try: undefined, ...done });
      this.o.log?.({ phase: "delivery", record: id, via, outcome: "delivered" });
      return { state: "delivered", address: done.address, open: done.open, record: done.record, ...(done.commit ? { commit: done.commit } : {}), ...(done.push ? { push: done.push } : {}) };
    } catch (error) {
      if (!(error instanceof DeliveryRefusal)) throw error;
      this.o.log?.({ phase: "delivery", record: id, via, outcome: "refused", why: error.code });
      // Written once for each reason, so a client that tries again and again does not fill the ledger.
      if (!["being_delivered", "busy", "file_needed"].includes(error.code) && receipt.last_try?.error !== error.code) {
        this.append(r, person, via, "in_progress", { ...receipt, last_try: { at: new Date().toISOString(), error: error.code, message: error.message } });
      }
      throw error;
    }
  }

  private append(r: ConnectorRecord, person: MiadiPerson, via: string, state: ConnectorRecord["state"], receipt: Record<string, unknown>): void {
    this.o.ledger.append({
      id: newRecordId(r.kind),
      kind: r.kind,
      created_at: new Date().toISOString(),
      actor: { person_id: person.id, name: person.name, client_id: via },
      refs: r.refs,
      evidence_refs: [],
      supersedes: r.id,
      approval_state: "approved",
      state,
      completion_receipt: receipt,
      body: { decision: state === "completed" ? "delivered" : "file_refused" },
    });
  }
}
