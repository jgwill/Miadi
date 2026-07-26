import type { AbcjsStrategy } from './loader.js'

/** Base class for everything this package throws. */
export class Ava8AbcjsError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'Ava8AbcjsError'
  }
}

/** A load that failed, carrying the strategy that failed with it. */
export class AbcjsLoadError extends Ava8AbcjsError {
  readonly strategy: AbcjsStrategy

  constructor(strategy: AbcjsStrategy, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'AbcjsLoadError'
    this.strategy = strategy
  }
}

/** Raised when a DOM is required, absent, and `jsdom` is not installed to stand in for one. */
export class MissingDomError extends Ava8AbcjsError {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'MissingDomError'
  }
}

export function toError(value: unknown): Error {
  if (value instanceof Error) return value
  return new Ava8AbcjsError(typeof value === 'string' ? value : String(value))
}
