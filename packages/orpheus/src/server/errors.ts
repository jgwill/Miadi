import { Ava8Error } from '@miadi/orpheus-core'

/**
 * Typed failures for the storage and server layer.
 *
 * They extend core's `Ava8Error`, so a consumer catches one family across all
 * four packages. The prototype's `app/api/melodies/route.ts` had exactly one
 * failure mode — `catch (error) { … status: 500 }` — which turned a missing
 * credential, a malformed melody and a network outage into the same opaque
 * response. Each of those is its own class here.
 */

/** Base class for every failure raised by `@miadi/orpheus/server`. */
export class Ava8ServerError extends Ava8Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message)
    this.name = 'Ava8ServerError'
    if (options && 'cause' in options) {
      Object.defineProperty(this, 'cause', { value: options.cause, configurable: true, writable: true })
    }
  }
}

/** A melody without a usable `name` or `abc`. The HTTP layer turns this into 400, never 500. */
export class InvalidMelodyError extends Ava8ServerError {
  /** The field that was missing or unusable. */
  readonly field: string

  constructor(field: string, detail: string) {
    super(`Invalid melody: ${detail}`)
    this.name = 'InvalidMelodyError'
    this.field = field
  }
}

/**
 * `upstashStore` was asked to work without the optional `@upstash/redis`
 * dependency present.
 *
 * This is the error the prototype could not raise: it imported `@upstash/redis`
 * statically at the top of the route, so the dependency was never optional and
 * its absence was a build failure rather than a runtime choice.
 */
export class MissingUpstashError extends Ava8ServerError {
  /** The module specifier that failed to resolve. */
  readonly specifier: string

  constructor(specifier: string, detail: string, options?: { cause?: unknown }) {
    super(
      `${detail} Install the optional dependency (\`pnpm add ${specifier}\`), pass your own client as \`client\`, or use \`fileStore\`/\`memoryStore\` instead.`,
      options,
    )
    this.name = 'MissingUpstashError'
    this.specifier = specifier
  }
}
