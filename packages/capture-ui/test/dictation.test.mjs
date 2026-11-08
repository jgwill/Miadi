import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { createElement } from 'react'

import { DictationButton, formatClock, useDictation } from '../dist/index.js'
import { click, mount } from './helpers/react.mjs'

/** A recorder that yields one chunk when stopped, and a microphone that always answers. */
function fakeMedia() {
  const tracks = []
  const made = []
  return {
    made,
    tracks,
    mediaDevices: { getUserMedia: async () => ({ getTracks: () => { const t = { stopped: false, stop() { this.stopped = true } }; tracks.push(t); return [t] } }) },
    recorder: () => {
      const r = { mimeType: 'audio/webm', ondataavailable: null, onstop: null, started: false, start() { this.started = true }, stop() { this.ondataavailable?.({ data: new Blob(['take'], { type: 'audio/webm' }) }); this.onstop?.() } }
      made.push(r)
      return r
    },
  }
}

function Host({ media, transcribe, onText }) {
  const dictation = useDictation({ transcribe, onText, mediaDevices: media.mediaDevices, recorder: media.recorder })
  return createElement('div', null,
    createElement(DictationButton, { dictation }),
    createElement('p', { 'data-error': '' }, dictation.error ?? ''))
}

test('Record starts, Stop transcribes, the text reaches the host and the microphone is released', async () => {
  const media = fakeMedia()
  const heard = []
  const sent = []
  const harness = await mount(createElement(Host, {
    media,
    transcribe: async (audio) => { sent.push(audio.size); return { text: 'Bonjour le cercle', language: 'french' } },
    onText: (t) => heard.push(t),
  }))
  const button = harness.container.querySelector('button')
  assert.equal(button.textContent, 'Record')
  assert.equal(button.dataset.dictationState, 'idle')

  await harness.run(() => click(button))
  assert.equal(button.dataset.dictationState, 'recording')
  assert.match(button.textContent, /^Stop 0:0\d$/)
  assert.equal(button.getAttribute('aria-pressed'), 'true')

  await harness.run(() => click(button))
  assert.equal(button.dataset.dictationState, 'idle')
  assert.deepEqual(heard, [{ text: 'Bonjour le cercle', language: 'french' }])
  assert.deepEqual(sent, [4])
  assert.ok(media.tracks.every((t) => t.stopped))
})

test('a failed transcription leaves a readable error and no text', async () => {
  const media = fakeMedia()
  const heard = []
  const harness = await mount(createElement(Host, {
    media,
    transcribe: async () => { throw new Error('No transcription key is configured.') },
    onText: (t) => heard.push(t),
  }))
  const button = harness.container.querySelector('button')
  await harness.run(() => click(button))
  await harness.run(() => click(button))
  assert.equal(harness.container.querySelector('[data-error]').textContent, 'No transcription key is configured.')
  assert.deepEqual(heard, [])
})

test('silence is not passed on as text', async () => {
  const media = fakeMedia()
  const heard = []
  const harness = await mount(createElement(Host, { media, transcribe: async () => ({ text: '   ' }), onText: (t) => heard.push(t) }))
  const button = harness.container.querySelector('button')
  await harness.run(() => click(button))
  await harness.run(() => click(button))
  assert.deepEqual(heard, [])
  assert.match(harness.container.querySelector('[data-error]').textContent, /Nothing was heard/)
})

test('a refused microphone says so', async () => {
  const media = { mediaDevices: { getUserMedia: async () => { throw new Error('denied') } }, recorder: () => { throw new Error('never') } }
  const harness = await mount(createElement(Host, { media, transcribe: async () => ({ text: 'x' }) }))
  await harness.run(() => click(harness.container.querySelector('button')))
  assert.match(harness.container.querySelector('[data-error]').textContent, /microphone is not available/)
})

test('formatClock', () => {
  assert.equal(formatClock(7), '0:07')
  assert.equal(formatClock(102), '1:42')
})
