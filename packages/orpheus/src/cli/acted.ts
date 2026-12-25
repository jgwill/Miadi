/**
 * `orpheus acted` — hold an acted voice clip to the record written beside it.
 *
 * `Gerico1007/assembly-emotion-render` writes `clip.wav` and `clip.json`. The
 * JSON is the engine's own account of the wav: the script, the tags, whose
 * voice, their consent, the seconds of audio. This verb reads both and exits
 * non-zero when they disagree, so a shell step can stand between a render and
 * whatever publishes it.
 *
 * ## The record is the claim
 *
 * `orpheus verify` takes its claims as flags. Here four of them come from the
 * record, so a bare `orpheus acted clip.wav` already checks something and is
 * never the "nothing was claimed" case. Two more are the caller's to make, and
 * neither has a default:
 *
 * - `--tags` names the tags the engine acts out. Which tags a model consumes
 *   is a dated fact about one model, so this CLI ships no list.
 * - `--min-rms-db` is the level under which a clip counts as silence. How
 *   quiet a take may be is the judgement of whoever asked for it.
 *
 * When either is absent, the verb says so on stderr before the verdict.
 *
 * ## What no flag checks
 *
 * Nothing here listens to the words. A tag the engine was handed and then spoke
 * aloud passes every claim below.
 */

import { readFile } from 'node:fs/promises'
import { extname, resolve } from 'node:path'

import {
  audio as audioNS,
  DEFAULT_ACTED_SECONDS_TOLERANCE,
  formatActedVerdict,
  verifyActed,
  type ActedRecord,
  type ActedVerdict,
} from '@miadi/orpheus-measure'

import { CliUsageError, flagPresent, flagValue, numberFlag, type ParsedArgs } from './args.js'
import { CliError } from './error.js'
import { err, out } from './io.js'

/** Re-exported so `--help` prints the library's number and not a second copy of it. */
export { DEFAULT_ACTED_SECONDS_TOLERANCE }

/** What `acted` accepts beyond the global flags. */
export const ACTED_FLAGS = ['json', 'record', 'tags', 'min-rms-db', 'tolerance'] as const

/** `--tags a,b` is a set, and `--tags none` is the empty set of an engine that takes no tags. */
function tagsFlag(raw: string): string[] {
  if (raw.trim().toLowerCase() === 'none') return []
  const tags = raw.split(',').map((tag) => tag.trim()).filter(Boolean)
  if (tags.length === 0) {
    throw new CliUsageError('--tags expects a comma-separated list such as laugh,sigh, or the word none')
  }
  return tags
}

/**
 * `orpheus acted <clip.wav> [--record clip.json] [--tags a,b|none] [--min-rms-db N]`
 *
 * Exit codes: 0 every claim held, 1 the clip and its record were read and a
 * claim failed, 2 the command line was wrong or there is no record to hold the
 * clip to.
 */
export async function verbActed(args: ParsedArgs): Promise<number> {
  const json = flagPresent(args, 'json')
  const target = args.positionals[0]
  if (target === undefined || target === '-') {
    throw new CliUsageError(
      'acted needs the path of a wav. The record is looked up beside it, so stdin is not read.',
    )
  }

  const wavPath = resolve(target)
  const recordFlag = flagValue(args, 'record')
  const ext = extname(wavPath)
  const recordPath = recordFlag !== undefined
    ? resolve(recordFlag)
    : `${ext ? wavPath.slice(0, -ext.length) : wavPath}.json`

  let bytes: Uint8Array
  try {
    bytes = await readFile(wavPath)
  } catch (error) {
    throw new CliError(`Cannot read ${target}: ${(error as Error).message}`)
  }

  let recordText: string
  try {
    recordText = await readFile(recordPath, 'utf8')
  } catch {
    throw new CliUsageError(
      `no record at ${recordPath}. The engine writes one beside each wav, and without it ` +
        'there is nothing to hold the clip to. Pass --record <file.json> when it lives elsewhere.',
    )
  }
  let record: unknown
  try {
    record = JSON.parse(recordText)
  } catch (error) {
    throw new CliUsageError(`${recordPath} is not JSON: ${(error as Error).message}`)
  }
  if (record === null || typeof record !== 'object' || Array.isArray(record)) {
    throw new CliUsageError(`${recordPath} is not a JSON object, so it is not a render record`)
  }

  const tagsRaw = flagValue(args, 'tags')
  const minRmsDb = numberFlag(args, 'min-rms-db')
  const tolerance = numberFlag(args, 'tolerance')
  if (tolerance !== undefined && tolerance < 0) {
    throw new CliUsageError('--tolerance expects a number of seconds, zero or more')
  }

  const notChecked: string[] = []
  if (tagsRaw === undefined) notChecked.push('allowedTags')
  if (minRmsDb === undefined) notChecked.push('audible')
  if (tagsRaw === undefined) {
    err(
      "orpheus: the engine's tag set was not checked — pass --tags a,b,… (or --tags none). " +
        'This CLI ships no list, because which tags a model acts out is a dated fact about one model.\n',
    )
  }
  if (minRmsDb === undefined) {
    err('orpheus: loudness was not checked — pass --min-rms-db N to refuse a silent clip.\n')
  }

  let verdict: ActedVerdict
  try {
    verdict = verifyActed(bytes, record as ActedRecord, {
      ...(tagsRaw !== undefined ? { allowedTags: tagsFlag(tagsRaw) } : {}),
      ...(minRmsDb !== undefined ? { minRmsDb } : {}),
      ...(tolerance !== undefined ? { secondsTolerance: tolerance } : {}),
    })
  } catch (error) {
    if (error instanceof audioNS.UnsupportedWav) {
      throw new CliError(`${target} is not a wav this verb reads: ${error.message}`)
    }
    throw error
  }

  if (json) {
    out(
      `${JSON.stringify(
        {
          file: target,
          record: recordPath,
          ok: verdict.ok,
          checked: verdict.checked,
          notChecked,
          findings: verdict.findings.map((f) => ({
            claim: f.claim,
            held: f.held,
            claimed: f.claimed,
            found: f.found,
            detail: f.detail,
          })),
          failed: verdict.failed.map((f) => f.claim),
          read: {
            seconds: Number(verdict.seconds.toFixed(3)),
            rate: verdict.read.rate,
            channels: verdict.read.channels,
            rmsDb: Number.isFinite(verdict.rmsDb) ? Number(verdict.rmsDb.toFixed(2)) : null,
          },
        },
        null,
        2,
      )}\n`,
    )
  } else {
    out(`${formatActedVerdict(verdict)}\n`)
  }

  return verdict.ok ? 0 : 1
}
