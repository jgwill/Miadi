import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { createElement } from 'react'

import { guessLanguage, HearButton, speakable, useSpeech } from '../dist/index.js'
import { click, mount } from './helpers/react.mjs'

test('guessLanguage tells French from English by common words', () => {
  assert.equal(guessLanguage('Le cercle se souvient de ce que nous avons dit dans la cérémonie.'), 'fr')
  assert.equal(guessLanguage('The circle remembers what we said in the ceremony.'), 'en')
})

test('speakable reads links as words and drops marks', () => {
  assert.equal(speakable('**Read** [the review](https://x.y) and `code` at https://a.b/c'), 'Read the review and code at a link')
})

function fakeSynth() {
  const spoken = []
  return {
    spoken,
    synth: { speak: (u) => spoken.push(u), cancel: () => { const u = spoken.at(-1); u?.onend?.() }, getVoices: () => [{ lang: 'fr-CA' }, { lang: 'en-US' }] },
    utterance: (text) => ({ text, lang: '', voice: null, onend: null, onerror: null }),
  }
}

function Host({ fake, text }) {
  const speech = useSpeech({ synth: fake.synth, utterance: fake.utterance })
  return createElement(HearButton, { speech, text })
}

test('Hear reads the text in its language, and pressed again it stops', async () => {
  const fake = fakeSynth()
  const harness = await mount(createElement(Host, { fake, text: 'La mémoire des cercles est précieuse pour nous.' }))
  const button = harness.container.querySelector('button')
  assert.equal(button.textContent, 'Hear')
  await harness.run(() => click(button))
  assert.equal(fake.spoken.length, 1)
  assert.equal(fake.spoken[0].lang, 'fr-FR')
  assert.equal(fake.spoken[0].voice.lang, 'fr-CA')
  assert.equal(button.textContent, 'Stop')
  await harness.run(() => click(button))
  assert.equal(button.textContent, 'Hear')
})
