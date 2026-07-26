/**
 * `@miadi/ava8-abcjs` — the abcjs binding absorbed from `jgwill/Ava8@3cf080a`.
 *
 * One score renderer (the prototype had two that disagreed), one playback
 * lifecycle, and a pluggable loader so abcjs can arrive from npm, from a global,
 * from a CDN, or straight from a test. Nothing here touches a DOM global at
 * module scope: importing this package in bare node is safe.
 */

export type { AbcjsSource, AbcjsStrategy } from './loader.js'
export {
  loadAbcjs,
  setDefaultAbcjsSource,
  getDefaultAbcjsSource,
  resetAbcjsCache,
} from './loader.js'

export type {
  AbcjsModule,
  AbcjsVisualObj,
  AbcjsSynthInstance,
  AbcjsSynthNamespace,
  AbcjsSynthInitParams,
  AbcjsSynthOptions,
} from './types.js'

export { Ava8AbcjsError, AbcjsLoadError, MissingDomError } from './errors.js'

export { abcjsPinnedVersion, defaultAbcjsCdnUrl } from './version.js'

export type { RenderOptions, RenderResult } from './render.js'
export { renderScore, renderScoreToSvgString, abcjsRenderParams } from './render.js'

export type { PlayerOptions, Ava8Player } from './player.js'
export { createPlayer, stopAllAudio, defaultSoundFontUrl } from './player.js'

export { abcToMidiBytes, abcToMidiBlob } from './midi.js'

export { getAudioContext, unlockAudio, isIOSDevice } from './audio.js'
