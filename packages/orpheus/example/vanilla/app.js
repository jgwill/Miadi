/**
 * The example itself: a plain ES module, no framework and no build step.
 *
 * It is a separate file for one reason. `index.html` cannot know where the
 * consumer's installer put `@miadi/orpheus-core` and `@miadi/orpheus-abcjs` until it
 * has looked, and an import map has to be installed *before* any module script
 * loads. So the page probes, writes the map, and only then loads this file —
 * which is why the bare specifier below resolves under an npm/yarn hoisted
 * `node_modules` and under a pnpm nested one without anyone editing anything.
 *
 * `midi-writer-js` is mapped by the page as well, because `notesToMidiBytes`
 * reaches it through a dynamic `import()` — the "Download MIDI" button is what
 * triggers it. Until `@miadi/ava8-core@0.2.0` that import was *static*, which
 * meant this page could not run at all: the browser refused the whole module
 * graph with `The requested module 'midi-writer-js' does not provide an export
 * named 'default'` before a line of this file's code executed. Press the button
 * and you are exercising the fix.
 */
import {
  abcBodyToNotes, getGlyph, glyphIds, notesToMidiBytes,
  renderScore, createPlayer, stopAllAudio, unlockAudio, setDefaultAbcjsSource,
} from '@miadi/orpheus'

// Reaching this line means the import map resolved and the package linked. The
// page reads this attribute, and so does anything automating the page: from
// here on, every note on the screen came through @miadi/orpheus.
document.body.dataset.ava8 = 'package'

// abcjs comes from the pinned CDN build the package already knows about, so
// this page needs no `node_modules` entry for it.
setDefaultAbcjsSource({ strategy: 'cdn' })

const el = (id) => document.getElementById(id)
const status = el('status')
const say = (message) => { status.textContent = message }

let player = null
let seeking = false
let highlighted = []

const clock = (seconds) => {
  const whole = Math.max(0, Math.floor(seconds || 0))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

const showClock = (elapsedSeconds) => {
  el('clock').textContent = `${clock(elapsedSeconds)} / ${clock(player?.durationSeconds)}`
}

const clearCursor = () => {
  for (const node of highlighted) node.classList.remove('ava8-playing')
  highlighted = []
}

// `onEvent` hands back the very nodes abcjs engraved — which is only true
// because `visualObj` below is the one `renderScore` returned. Parse the ABC
// twice and the cursor lands on a detached tree and paints nothing.
const paintCursor = (event) => {
  clearCursor()
  if (!event?.elements) return
  for (const group of event.elements) {
    for (const node of group) {
      node.classList.add('ava8-playing')
      highlighted.push(node)
    }
  }
}

const transport = (state) => {
  el('play').disabled = !player || state === 'playing'
  el('pause').disabled = state !== 'playing' && state !== 'paused'
  el('stop').disabled = state === 'idle'
  el('seek').disabled = state === 'idle'
  el('pause').textContent = state === 'paused' ? 'Resume' : 'Pause'
}

for (const id of glyphIds()) {
  const glyph = getGlyph(id)
  const option = document.createElement('option')
  option.value = id
  option.textContent = `${glyph.emoji}  ${glyph.name}`
  el('glyph').appendChild(option)
}

async function show(id) {
  const glyph = getGlyph(id)
  say(`engraving ${glyph.name}…`)

  if (player) { player.destroy(); player = null }
  clearCursor()
  transport('idle')
  el('play').disabled = true
  el('midi').disabled = true

  const { svg, visualObj, warnings } = await renderScore(el('score'), glyph.abcNotation, {
    responsive: true,
    selectionColor: 'currentColor',
  })
  if (!svg) { say('abcjs drew nothing'); return }

  player = await createPlayer(glyph.abcNotation, {
    instrumentId: 'triangle',
    tempo: 108,
    // Reusing the engraved tune is what makes the cursor land on the score
    // the reader is looking at.
    visualObj,
    volume: Number(el('volume').value) / 100,
    onEvent: (event) => { event ? paintCursor(event) : ended() },
    // abcjs's third argument is the total in *milliseconds*; the player's
    // `durationSeconds` is the same quantity in the unit this page shows.
    onBeat: (beat, totalBeats) => {
      if (!totalBeats) return
      const fraction = beat / totalBeats
      if (!seeking) el('seek').value = String(Math.round(fraction * 1000))
      showClock(fraction * (player?.durationSeconds ?? 0))
    },
    onEnded: ended,
    onError: (err) => say(String(err.message ?? err)),
  })

  el('play').disabled = false
  el('midi').disabled = false
  el('seek').value = '0'
  showClock(0)
  say(warnings.length ? `ready — ${warnings.join('; ')}` : `ready — ${player.durationSeconds.toFixed(1)}s`)
}

function ended() {
  clearCursor()
  transport('idle')
  el('seek').value = '0'
  showClock(0)
  say('done')
}

el('glyph').addEventListener('change', (event) => { show(event.target.value).catch((err) => say(String(err))) })

el('play').addEventListener('click', async () => {
  await unlockAudio()          // iOS wants a gesture before any audio starts
  if (!player) return
  transport('playing')
  say('playing')
  await player.play()
  showClock(0)
})

el('pause').addEventListener('click', () => {
  if (!player) return
  if (player.isPlaying) { player.pause(); transport('paused'); say('paused') }
  else { player.resume(); transport('playing'); say('playing') }
})

el('stop').addEventListener('click', () => {
  if (player) player.stop()
  stopAllAudio()
  clearCursor()
  transport('idle')
  el('seek').value = '0'
  showClock(0)
  say('stopped')
})

el('seek').addEventListener('input', () => { seeking = true })
el('seek').addEventListener('change', (event) => {
  seeking = false
  const fraction = Number(event.target.value) / 1000
  player?.seek(fraction, 'percent')
  showClock(fraction * (player?.durationSeconds ?? 0))
})

el('volume').addEventListener('input', (event) => {
  player?.setVolume(Number(event.target.value) / 100)
})

// The MIDI path, and the proof that core's CommonJS dependency now loads in a
// browser: `notesToMidiBytes` dynamic-imports `midi-writer-js` on this click.
// `abcBodyToNotes` transcribes the same ABC the score was engraved from, so
// the file carries the tune's real rhythm rather than one flat note length.
el('midi').addEventListener('click', async () => {
  const glyph = getGlyph(el('glyph').value || glyphIds()[0])
  try {
    const bytes = await notesToMidiBytes(abcBodyToNotes(glyph.abcNotation), { tempo: 108 })
    const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/midi' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `${glyph.id}.mid`
    link.click()
    URL.revokeObjectURL(url)
    say(`${glyph.id}.mid — ${bytes.byteLength} bytes`)
  } catch (err) {
    // `MidiWriterUnavailableError` names `midi-writer-js` and the import-map
    // line that fixes it, so this message is worth showing whole.
    say(`MIDI export failed: ${err.message ?? err}`)
  }
})

show(glyphIds()[0]).catch((err) => say(String(err)))
