// Shared error type for the @miadi/tide client — split out of client.ts so the
// herdr transport (herdr.ts) can throw it without a client ↔ herdr import
// cycle. Public surface is unchanged: client.ts re-exports TideError.

export class TideError extends Error {
  readonly cause?: unknown
  constructor(message: string, cause?: unknown) {
    super(message)
    this.name = "TideError"
    this.cause = cause
  }
}
