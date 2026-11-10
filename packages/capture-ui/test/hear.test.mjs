import assert from 'node:assert/strict'
import test from 'node:test'

import './helpers/dom.mjs'

import { createElement } from 'react'

import { guessLanguage, HearButton, speakable, useReadAloud, useSpeech } from '../dist/index.js'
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

test('sentencesOf ends a sentence at a heading, reads a table by its cells, and keeps every piece short', async () => {
  const { sentencesOf } = await import('../dist/index.js')
  assert.deepEqual(sentencesOf('## S2 · Enter\n\nThe writer presses Enter.'), ['S2, Enter. The writer presses Enter.'])
  assert.deepEqual(sentencesOf('| code | state |\n|---|---|\n| C1 | exists |', 80), ['code, state. C1, exists.'])
  const long = 'word '.repeat(120).trim() + '.'
  const pieces = sentencesOf(long, 100)
  assert.ok(pieces.length > 4 && pieces.every((p) => p.length <= 100), pieces.map((p) => p.length).join(','))
  assert.equal(pieces.join(' '), long)
})

const PARTS = [
  { id: 'top', text: 'The opening. It has two sentences.' },
  { id: 's1', text: '## S1 · A line\n\nThe writer types.' },
  { id: 'answer-0', text: 'An answer said under S1.', alone: true },
  { id: 's2', text: '## S2 · Enter\n\nThe writer presses Enter.' },
]

function readerHost(fake, holder) {
  return function Reader() {
    holder.reader = useReadAloud(PARTS, { synth: fake.synth, utterance: fake.utterance, max: 24 })
    return createElement('span', null, `${holder.reader.state}:${holder.reader.current ?? 'none'}`)
  }
}

test('useReadAloud reads part after part, passes over a part read alone, and says where it is', async () => {
  const fake = fakeSynth()
  const holder = {}
  const harness = await mount(createElement(readerHost(fake, holder)))
  const shown = () => harness.container.textContent
  assert.equal(holder.reader.supported, true)
  await harness.run(() => holder.reader.start())
  assert.equal(shown(), 'reading:top')
  assert.equal(fake.spoken.at(-1).text, 'The opening.')
  await harness.run(() => fake.spoken.at(-1).onend())
  assert.equal(fake.spoken.at(-1).text, 'It has two sentences.')
  await harness.run(() => fake.spoken.at(-1).onend())
  assert.equal(shown(), 'reading:s1')
  const heard = []
  for (let i = 0; i < 6 && holder.reader.state === 'reading'; i++) {
    heard.push(holder.reader.current)
    await harness.run(() => fake.spoken.at(-1).onend())
  }
  assert.ok(!heard.includes('answer-0'), heard.join(','))
  assert.ok(heard.includes('s2'), heard.join(','))
  assert.equal(shown(), 'idle:none')
})

test('useReadAloud pauses where it is, resumes that sentence, goes to the next part, reads an answer alone, and stops', async () => {
  const fake = fakeSynth()
  const holder = {}
  const harness = await mount(createElement(readerHost(fake, holder)))
  const shown = () => harness.container.textContent
  await harness.run(() => holder.reader.start('s1'))
  const said = fake.spoken.at(-1).text
  await harness.run(() => holder.reader.pause())
  assert.equal(shown(), 'paused:s1')
  await harness.run(() => holder.reader.resume())
  assert.equal(shown(), 'reading:s1')
  assert.equal(fake.spoken.at(-1).text, said)
  await harness.run(() => holder.reader.next())
  assert.equal(shown(), 'reading:s2')
  await harness.run(() => holder.reader.start('answer-0'))
  assert.equal(shown(), 'reading:answer-0')
  await harness.run(() => fake.spoken.at(-1).onend())
  for (let i = 0; i < 3 && holder.reader.state === 'reading'; i++) await harness.run(() => fake.spoken.at(-1).onend())
  assert.equal(shown(), 'idle:none')
  await harness.run(() => holder.reader.start('s2'))
  await harness.run(() => holder.reader.stop())
  assert.equal(shown(), 'idle:none')
})
