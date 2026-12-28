/**
 * `@miadi/orpheus-abcjs` — the abcjs binding absorbed from `jgwill/Ava8@3cf080a`.
 *
 * One score renderer (the prototype had two that disagreed), one playback
 * lifecycle, and a pluggable loader so abcjs can arrive from npm, from a global,
 * from a CDN, or straight from a test. Nothing here touches a DOM global at
 * module scope: importing this package in bare node is safe.
 *
 * ESM only. There is no CommonJS build.
 */

export type { AbcjsSource, AbcjsStrategy } from './loader.js'
export {
  loadAbcjs,
  setDefaultAbcjsSource,
  getDefaultAbcjsSource,
  resetAbcjsCache,
} from './loader.js'

export type {
  AbcClickEvent,
  AbcjsModule,
  AbcjsNoteTimingEvent,
  AbcjsProgressUnit,
  AbcjsTimingCallbacks,
  AbcjsTimingOptions,
  AbcjsVisualObj,
  AbcjsSynthInstance,
  AbcjsSynthNamespace,
  AbcjsSynthInitParams,
  AbcjsSynthOptions,
} from './types.js'

/**
 * abcjs's own exhaustive declarations, re-exported.
 *
 * `RenderResult.visualObj` is typed against this package's loose structural
 * `AbcjsVisualObj`, because a CDN build may be older than the one on npm. When
 * you want the full shape — `TuneObject.metaText`, `AbcElem.startChar`, every
 * member of a timing event — cast to these rather than adding abcjs to your own
 * dependencies for its types alone.
 */
export type { TuneObject, AbcElem, NoteTimingEvent, AbcVisualParams } from 'abcjs'

export { Ava8AbcjsError, AbcjsLoadError, MissingDomError } from './errors.js'

export { abcjsPinnedVersion, defaultAbcjsCdnUrl } from './version.js'

export type {
  AbcValidation,
  RenderOptions,
  RenderPadding,
  RenderResult,
  RenderWrap,
  SvgExportOptions,
  TunebookResult,
} from './render.js'
export {
  renderScore,
  renderScoreToSvgString,
  renderTunebook,
  renderTunebookToSvgStrings,
  releaseScoreContainer,
  abcjsRenderParams,
} from './render.js'

export type { AbcTempo } from './reading.js'
export { abcReadingWarnings, abcTempos } from './reading.js'

export type { ScoreFrameOptions, ScoreTimingEntry, ScoreTimingsOptions } from './frames.js'
export { renderScoreFrameToSvgString, scoreTimings } from './frames.js'

export type { PlayerOptions, Ava8Player } from './player.js'
export { createPlayer, stopAllAudio, defaultSoundFontUrl, clampVolume } from './player.js'

export type { AbcMidi } from './midi.js'
export { abcToMidi, abcToMidiBytes, abcToMidiBlob } from './midi.js'

export { getAudioContext, unlockAudio, isIOSDevice } from './audio.js'
