/**
 * The one error the media layer throws. `code` is stable and is what callers branch on;
 * `message` says what happened in words a person can act on.
 */

export type MediaErrorCode =
  | "invalid_digest"
  | "invalid_address"
  | "invalid_key"
  | "invalid_config"
  | "digest_mismatch"
  | "size_mismatch"
  | "not_found"
  | "key_conflict"
  | "refused_key"
  | "changed"
  | "unsupported"
  | "no_placement"
  | "ambiguous_placement"
  | "provider_unavailable"

export class MediaError extends Error {
  readonly code: MediaErrorCode
  readonly details?: unknown

  constructor(code: MediaErrorCode, message: string, details?: unknown) {
    super(message)
    this.name = "MediaError"
    this.code = code
    this.details = details
  }
}

export function isMediaError(error: unknown, code?: MediaErrorCode): error is MediaError {
  return error instanceof MediaError && (code === undefined || error.code === code)
}
