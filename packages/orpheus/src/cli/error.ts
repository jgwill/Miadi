/**
 * The one error that ends a run with a chosen exit code.
 *
 * It lives in its own module because two verb families now throw it —
 * `cli/run.ts` and `cli/measure.ts` — and having the second import it from the
 * first would close a cycle around the module that dispatches to it.
 *
 * The codes are a contract, because `orpheus verify` is meant to be read by a
 * shell rather than by a person:
 *
 * | code | means |
 * |---|---|
 * | 0 | everything asked for held |
 * | 1 | the artefact was read and a claim about it failed |
 * | 2 | the command line was wrong, or nothing was claimed at all |
 *
 * 1 and 2 are deliberately different. "This file does not do what you said"
 * and "you did not say anything" are opposite situations, and a script that
 * cannot tell them apart will report a green build for a run that checked
 * nothing.
 */
export class CliError extends Error {
  readonly code: number

  constructor(message: string, code = 1) {
    super(message)
    this.name = 'CliError'
    this.code = code
  }
}
