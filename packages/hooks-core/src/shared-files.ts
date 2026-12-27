// A file that arrived in a folder shared with a studio, as a fact (jgwill/Miadi#1461,
// rispecs/events/04-a-seat-hears-its-ceremony.spec.md, S9). The watcher that sees the folder measured the file and
// hands over what it measured. The content of the file is not part of it, and has no field here.
//
// The key names the fact: the shared folder, the file's path in it and its SHA-256. The same content under the same
// name is one fact, whether the copy ran again, the watcher started again or the file got another date.
//
// The folder's first level is the piece a file is for. A notice that lies beside the files
// (rispecs/orpheus-exchange) can say the conversation too. What a studio wrote, the name of a file included, is in
// `heard.outside`. The fact is `restricted`: a file's name can say something private, so a seat is handed it only
// after a check of who may read (`seatPublisher`, `mayRead`).

import { randomUUID } from "node:crypto";
import { isAbsolute } from "node:path";

import { SCHEMA_VERSION, type HookEventEnvelope } from "./envelope";
import { outsideLine, type HeardFact } from "./heard";
import { deriveServiceIdempotencyKey } from "./service-events";

export const SHARED_FILES = "miadi.shared-files";
export const SHARED_FILE_ARRIVED = `${SHARED_FILES}.file.arrived` as const;

/** What a notice says, as its file holds it. Every word of it is the studio's, and is bounded here. */
export type SharedNotice = {
  id?: unknown;
  /** The conversation it belongs to, as an address. */
  subject?: unknown;
  work?: { name?: unknown; version?: unknown } | null;
  words?: unknown;
  asks?: unknown;
};

/** What the watcher measured of one file. */
export type SharedFileArrival = {
  /** The shared folder's own name, such as `from-studio`. */
  folder: string;
  /** Where that folder is on this host. */
  root: string;
  /** Whose folder it is, `provider:name`. A folder says no more than that about who put a file there. */
  account: string;
  /** The file, from the shared folder, with `/` between levels. */
  path: string;
  bytes: number;
  sha256: string;
  arrived_at: string;
  /** Another content was told under this path before. */
  changed?: boolean;
  /** The notice beside it that names this file, and whether the file is the one it describes. */
  notice?: { file: string; says: SharedNotice; agrees: boolean };
  /** Set when this file is itself a notice: what it says, how many files it names, how many are not here as it says. */
  is_notice?: { says: SharedNotice; files: number; missing: number };
};

export type SharedFilePayload = {
  heard: HeardFact;
  file: {
    folder: string;
    /** The first level of the path, or null for a file that lies in no folder. */
    piece: string | null;
    path: string;
    bytes: number;
    sha256: string;
    notice?: { file: string; id?: string; agrees: boolean };
  };
};

const PLAIN = /^[\p{L}\p{N}][\p{L}\p{N}._-]{0,63}$/u;
const ACCOUNT = /^[a-z][a-z0-9-]{0,39}:[^\s:]{1,120}$/;
const DIGEST = /^[0-9a-f]{64}$/;
const CEREMONY = /^miadi-ceremony:(?:\/\/)?([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;
const NAME_CHARS = 200;
const WORDS_CHARS = 300;
/** What a seat keeps of an address and of a subject (`companion-events.mjs`). A longer address is its folder's. */
const ADDRESS_CHARS = 300;

const drop = (record: Record<string, string>) => Object.fromEntries(Object.entries(record).filter(([, words]) => words));

/** The fact of one file that arrived whole, or the reason it is not one. Whether it is whole is the watcher's to know. */
export function normalizeSharedFile(
  arrival: SharedFileArrival,
  ctx: { received_at: string; captured_by?: string },
): { envelope: HookEventEnvelope } | { error: string } {
  const { folder, root, account, path, bytes, sha256 } = arrival;
  if (!PLAIN.test(folder)) return { error: "folder must be a plain name" };
  if (!isAbsolute(root)) return { error: "root must be an absolute path" };
  if (!ACCOUNT.test(account)) return { error: "account must be provider:name" };
  const levels = path.split("/");
  if (path.length > 1024 || levels.some((level) => !level || level === "." || level === "..")) return { error: "path must name a file inside the folder" };
  if (!Number.isSafeInteger(bytes) || bytes < 0) return { error: "bytes must be the size of the file" };
  if (!DIGEST.test(sha256)) return { error: "sha256 must be 64 hexadecimal digits" };
  const at = Date.parse(arrival.arrived_at);
  if (Number.isNaN(at)) return { error: "arrived_at must be a time" };

  const name = levels[levels.length - 1];
  const piece = levels.length > 1 ? levels[0] : null;
  const says = arrival.is_notice?.says ?? arrival.notice?.says;
  const work = outsideLine(says?.work?.name, 80);
  const ceremony = typeof says?.subject === "string" ? CEREMONY.exec(says.subject.trim())?.[1]?.toLowerCase() : undefined;
  const about = [
    ...new Set([
      outsideLine(piece ?? folder, NAME_CHARS),
      outsideLine(piece ? path : `${folder}/${path}`, NAME_CHARS),
      // A file in no folder is for the piece its notice names.
      ...(piece ? [] : [work]),
      ceremony ? `miadi-ceremony://${ceremony}` : "",
    ]),
  ].filter(Boolean);

  const said = piece ?? work;
  const whose = PLAIN.test(said) ? `for ${said}` : piece ? "for a piece" : "in no folder";
  let subject = `a file ${whose}`;
  if (arrival.is_notice) {
    const { files, missing } = arrival.is_notice;
    subject = `a notice ${whose}, about ${files} ${files === 1 ? "file" : "files"}${missing ? `, ${missing} not here as it says` : ""}`;
  } else if (arrival.notice && !arrival.notice.agrees) {
    subject += ", not the one its notice describes";
  }

  const full = `${root.replace(/\/+$/, "")}/${path}`;
  // The path itself, unless it holds something that one plain line cannot say: then the last folder that can.
  const readable = (one: string) => one.length <= ADDRESS_CHARS && outsideLine(one, ADDRESS_CHARS) === one;
  let address = full;
  while (!readable(address) && address.length > root.length) address = address.slice(0, address.lastIndexOf("/"));
  const version = outsideLine(says?.work?.version, 40);
  const outside = drop({
    file: outsideLine(name, NAME_CHARS),
    ...(arrival.is_notice
      ? { piece: [work, version].filter(Boolean).join(" "), words: outsideLine(says?.words, WORDS_CHARS), asks: outsideLine(says?.asks, WORDS_CHARS) }
      : {}),
  });

  const id = arrival.notice ? outsideLine(arrival.notice.says.id, 100) : "";
  const payload: SharedFilePayload = {
    heard: {
      happened_at: new Date(at).toISOString(),
      what: `${arrival.changed ? "arrived changed" : "arrived"}: ${bytes} bytes, sha256 ${sha256}`,
      subject,
      about,
      by: { account },
      address,
      audience: "restricted",
      ...(Object.keys(outside).length ? { outside } : {}),
    },
    file: {
      folder,
      piece,
      path,
      bytes,
      sha256,
      ...(arrival.notice ? { notice: { file: arrival.notice.file, ...(id ? { id } : {}), agrees: arrival.notice.agrees } } : {}),
    },
  };
  return {
    envelope: {
      id: randomUUID(),
      schema_version: SCHEMA_VERSION,
      source: { kind: "service", service: SHARED_FILES },
      native_event: "file.arrived",
      canonical_event: SHARED_FILE_ARRIVED,
      trace_id: `${SHARED_FILES}:${folder}/${piece ?? ""}`,
      captured_at: ctx.received_at,
      captured_by: ctx.captured_by ?? "miadi-shared-files",
      payload,
      idempotency_key: deriveServiceIdempotencyKey({ service: SHARED_FILES, event: SHARED_FILE_ARRIVED, subject: `${folder}/${path}:${sha256}` }),
    },
  };
}
