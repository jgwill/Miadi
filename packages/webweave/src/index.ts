/**
 * `@miadi/webweave` — TypeScript facade over Miadi Webweave.
 *
 * Wraps one operation that works today: resolving the active webweave session
 * for a directory. That is the primitive every platform surface needs before it
 * can do anything with a note.
 *
 * The Python package (`miadi-webweave`, PyPI 0.7.0) is the implementation; this
 * package is the typed boundary. Read and write are deliberately absent — they
 * require note-id -> URL resolution, which the Python side does not implement yet.
 */

export {
  SESSION_RELATIVE_PATH,
  WebweaveSessionError,
  hasSession,
  resolveSession,
  sessionInfo,
  sessionSearchPath,
} from "./session.js"

export type {
  FourDirections,
  ResolvedSession,
  SessionInfoOptions,
  SessionInfoResult,
  WebweaveSession,
} from "./session.js"
