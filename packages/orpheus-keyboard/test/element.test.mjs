// The keyboard in a browser, with invented notes: WebKit, which gives a page no MIDI, and Chrome, which does. In Chrome a
// stand-in answers for the cable. Each is skipped where it is not installed. KEYBOARD_SHOTS=<folder> keeps pictures.
import { after, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { read } from '@miadi/orpheus-measure/midi'

const pw = await import('@playwright/test').catch(() => null)
const browsers = {
  webkit: await pw?.webkit.launch().catch(() => null),
  chrome: await pw?.chromium.launch({ channel: 'chrome' }).catch(() => null),
}
const without = (name) => (browsers[name] ? false : `no ${name} for Playwright here`)
const SHOTS = process.env.KEYBOARD_SHOTS || ''
if (SHOTS) mkdirSync(SHOTS, { recursive: true })

const DIST = { '/keyboard/': join(import.meta.dirname, '../dist'), '/core/': join(import.meta.dirname, '../../orpheus-core/dist') }
const PAGE = `<!doctype html><meta name="viewport" content="width=device-width"><body style="margin:16px;background:#151515;color:#f9f9f9;font:16px system-ui">
<script type="importmap">{"imports":{"@miadi/orpheus-core/played-take":"/core/played-take.js"}}</script>
<orpheus-keyboard></orpheus-keyboard><script type="module">
import "/keyboard/index.js"
window.keyboard = document.querySelector("orpheus-keyboard"); window.got = []; window.said = []
for (const name of ["keyboard-active", "keyboard-rest"]) keyboard.addEventListener(name, () => said.push(name.slice(9)))
keyboard.deliver = async (file, take) => { if (window.refuses) throw new Error(refuses); got.push({ name: file.name, type: file.type, notes: take.notes, bytes: [...new Uint8Array(await file.arrayBuffer())] }) }
</script>`
const server = createServer((req, res) => {
  const at = Object.keys(DIST).find((path) => req.url.startsWith(path))
  if (!at) return res.writeHead(200, { 'content-type': 'text/html' }).end(PAGE)
  res.writeHead(200, { 'content-type': 'text/javascript' }).end(readFileSync(join(DIST[at], req.url.slice(at.length))))
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
after(async () => { for (const one of Object.values(browsers)) await one?.close(); server.closeAllConnections(); server.close() })

const PHONE = { viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true }, WIDE = { viewport: { width: 1280, height: 720 } }
// What a browser answers for a keyboard plugged in, and the keys a person presses on it.
const CABLE = () => {
  const ports = new Map([['0', { id: '0', name: 'Midi Through Port-0', state: 'connected' }], ['1', { id: '1', name: 'Invented Keys 25', state: 'connected' }]])
  const access = { inputs: ports, onstatechange: null }
  window.midiAsked = 0
  navigator.requestMIDIAccess = async () => { window.midiAsked += 1; return access }
  window.press = (...data) => ports.get('1').onmidimessage?.({ data: Uint8Array.from(data), timeStamp: performance.now() })
  window.unplug = () => { ports.get('1').state = 'disconnected'; access.onstatechange?.() }
}

async function open(t, name, { screen = PHONE, before } = {}, again = 3) {
  const context = await browsers[name].newContext(screen), page = await context.newPage(), errors = []
  t.after(async () => { await context.close(); assert.deepEqual(errors, []) })
  page.on('pageerror', (error) => errors.push(error.message))
  if (before) await page.addInitScript(before)
  // WebKit's software graphics end now and then on a busy host, with any page.
  try { await page.goto(`http://127.0.0.1:${server.address().port}/`) } catch (error) {
    if (!again || !/Page crashed/.test(error.message)) throw error
    return open(t, name, { screen, before }, again - 1)
  }
  const key = (note) => page.locator(`[data-note="${note}"]`), act = (says) => page.getByRole('button', { name: says, exact: true })
  await key(60).waitFor()
  return {
    page, key, act,
    added: () => page.waitForFunction(() => /It was added\./.test(keyboard.shadowRoot.querySelector('.say').textContent)),
    say: () => page.locator('.say').innerText(), held: () => page.locator('.held').innerText(), cable: () => page.locator('.line.cable').innerText(),
    shot: (what) => SHOTS && page.screenshot({ path: join(SHOTS, `${name}-${what}.png`) }),
    played: async () => read(Uint8Array.from((await page.evaluate(() => got.at(-1))).bytes)).notes,
  }
}

describe('on the screen, with no cable', { skip: without('webkit') }, () => {
  test('a person plays with a finger, keeps the take, hears it and adds it, and the page has the file', async (t) => {
    const k = await open(t, 'webkit')
    assert.match(await k.cable(), /gives a page no access to MIDI/)
    await k.shot('1-opened')
    assert.equal(await k.act('Hear it').isVisible(), false)
    await k.act('Start a take').tap()
    assert.match(await k.say(), /begins with your first note/)
    for (const note of [60, 64, 67]) { await k.key(note).tap(); await k.page.waitForTimeout(60) }
    await k.page.waitForFunction(() => /3 notes/.test(keyboard.shadowRoot.querySelector('.say').textContent))
    await k.shot('2-taking')
    await k.act('End the take').tap()
    assert.match(await k.say(), /^0:0\d, 3 notes\. This take is on this page only until you add it\. Another one replaces it\.$/)
    assert.equal(await k.page.evaluate(() => keyboard.unsent), true)
    await k.shot('3-kept')
    await k.act('Hear it').tap()
    await k.act('Stop').waitFor()
    assert.match(await k.say(), /of 0:0\d$/)
    await k.act('Hear it').waitFor() // it ended by itself
    await k.act('Add this take').tap()
    await k.added()
    assert.deepEqual([await k.act('Add this take').isVisible(), await k.act('Hear it').isVisible(), await k.page.evaluate(() => keyboard.unsent)], [false, true, false])
    const { name, type, notes } = await k.page.evaluate(() => got[0])
    assert.match(name, /^keyboard-take-\d{6}\.mid$/)
    assert.deepEqual([type, notes, (await k.played()).map((note) => note.pitch)], ['audio/midi', 3, [60, 64, 67]])
  })

  test('on a phone each key and each button is as large as a finger, and nothing leaves the screen', async (t) => {
    const k = await open(t, 'webkit')
    await k.act('Start a take').tap(); await k.key(60).tap(); await k.act('End the take').tap()
    for (const box of await k.page.evaluate(() => [...keyboard.shadowRoot.querySelectorAll('.white, .act:not([hidden]), .shift')].map((one) => { const { width, height } = one.getBoundingClientRect(); return { what: one.className, width, height } }))) {
      assert.ok(box.width >= 44 && box.height >= 44, JSON.stringify(box))
    }
    assert.equal(await k.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
  })
})

describe('by cable', { skip: without('chrome') }, () => {
  test('the page asks for MIDI when the person does, hears the keyboard with its pedal, and writes what was played', async (t) => {
    const k = await open(t, 'chrome', { screen: WIDE, before: CABLE })
    assert.equal(await k.page.evaluate(() => midiAsked), 0, 'nothing is asked when the page opens')
    await k.act('Connect a MIDI keyboard').click()
    await k.page.waitForFunction(() => /Invented Keys 25 is connected/.test(keyboard.shadowRoot.querySelector('.line').textContent))
    await k.act('Start a take').click()
    await k.page.evaluate(() => { press(0xb0, 64, 127); press(0x90, 57, 40); press(0x90, 60, 80); press(0x90, 64, 110) })
    assert.equal((await k.held()).replace(/\s+/g, ' '), 'Am A3 C4 E4')
    assert.equal(await k.key(60).evaluate((one) => one.classList.contains('down')), true)
    await k.shot('1-chord-by-cable')
    await k.page.evaluate(() => { for (const note of [57, 60, 64]) press(0x80, note, 0) })
    assert.deepEqual([await k.held(), await k.page.evaluate(() => keyboard.active)], ['', true], 'the pedal holds them')
    await k.act('End the take').click()
    await k.act('Add this take').click()
    await k.added()
    assert.deepEqual((await k.played()).map((note) => [note.pitch, note.velocity]), [[57, 40], [60, 80], [64, 110]])
    await k.page.evaluate(() => press(0xb0, 64, 0))
    assert.equal(await k.page.evaluate(() => said.join(' ')), 'active rest')
  })

  test('a keyboard pulled out while a note is held leaves nothing sounding', async (t) => {
    const k = await open(t, 'chrome', { screen: WIDE, before: CABLE })
    await k.act('Connect a MIDI keyboard').click()
    await k.page.evaluate(() => { press(0x90, 60, 80); unplug() })
    assert.deepEqual([await k.held(), await k.page.evaluate(() => keyboard.active)], ['', false])
    assert.match(await k.cable(), /No keyboard is plugged in/)
  })

  test('a refusal is said, with a way to try again', async (t) => {
    const k = await open(t, 'chrome', { before: () => { navigator.requestMIDIAccess = async () => { throw new DOMException('no', 'NotAllowedError') } } })
    await k.act('Connect a MIDI keyboard').tap()
    await k.act('Try again').waitFor()
    assert.match(await k.cable(), /does not let this page use MIDI/)
    await k.shot('2-refused')
  })

  test('the browser\'s own MIDI answers, with no stand-in', async (t) => {
    const context = await browsers.chrome.newContext({ ...WIDE, permissions: ['midi', 'midi-sysex'] }), page = await context.newPage()
    t.after(() => context.close())
    await page.goto(`http://127.0.0.1:${server.address().port}/`)
    const line = page.locator('.line.cable')
    await page.waitForFunction(() => !/Connect a MIDI keyboard|asks if/.test(keyboard.shadowRoot.querySelector('.line').textContent))
    t.diagnostic(`allowed already, Chrome ${browsers.chrome.version()} says: ${await line.innerText()}`)
    assert.match(await line.innerText(), /No keyboard is plugged in|connected|could not open the MIDI ports/)
  })
})

describe('in each browser', () => {
  for (const name of ['webkit', 'chrome']) describe(name, { skip: without(name) }, () => {
    test('while the page needs silence the keys wait, and a take being played is kept', async (t) => {
      const k = await open(t, name)
      await k.act('Start a take').tap(); await k.key(62).tap()
      await k.page.evaluate(() => keyboard.setAttribute('paused', 'You are recording. The keys wait.'))
      assert.equal(await k.say(), 'You are recording. The keys wait.')
      await k.key(64).tap()
      assert.deepEqual(await k.page.evaluate(() => [keyboard.taking, keyboard.take.notes, keyboard.active]), [false, 1, false])
      await k.page.evaluate(() => keyboard.removeAttribute('paused'))
      assert.match(await k.say(), /1 note\./)
    })

    test('a take with no note leaves the one before it, and a page that refuses a take says why', async (t) => {
      const k = await open(t, name)
      await k.act('Start a take').tap(); await k.key(60).tap(); await k.act('End the take').tap()
      await k.act('Start another take').tap(); await k.act('End the take').tap()
      assert.equal(await k.say(), 'No note was played, so there is no take.')
      await k.page.evaluate(() => { window.refuses = 'A message takes 3 sound files.' })
      await k.act('Add this take').tap()
      await k.page.waitForFunction(() => /takes 3/.test(keyboard.shadowRoot.querySelector('.say').textContent))
      await k.page.evaluate(() => { window.refuses = '' })
      await k.act('Add this take').tap()
      await k.added()
      assert.deepEqual((await k.played()).map((note) => note.pitch), [60])
    })

    test('taken out of the page while a take is played, it keeps the take, and has it when it is back', async (t) => {
      const k = await open(t, name)
      await k.act('Start a take').tap(); await k.key(65).tap()
      await k.page.evaluate(() => { const parent = keyboard.parentNode; keyboard.remove(); window.between = keyboard.active; parent.append(keyboard) })
      assert.deepEqual(await k.page.evaluate(() => [between, keyboard.taking, keyboard.take.notes]), [false, false, 1])
      assert.equal(await k.act('Add this take').isVisible(), true)
    })

    test('what a page gives it before this module has loaded is kept', async (t) => {
      const k = await open(t, name)
      assert.equal(await k.page.evaluate(async () => {
        const { defineOrpheusKeyboard } = await import('/keyboard/index.js'), early = document.createElement('keyboard-early')
        early.deliver = async () => { window.early = true }
        document.body.append(early)
        defineOrpheusKeyboard('keyboard-early')
        early.play({ type: 'noteOn', note: 60, velocity: 90 })
        const press = (what) => early.shadowRoot.querySelector(what).click()
        press('.begin'); early.play({ type: 'noteOn', note: 62, velocity: 90 }); press('.begin'); press('.add')
        return window.early === true
      }), true)
    })

    test('notes from anything else come in by play', async (t) => {
      const k = await open(t, name)
      await k.act('Start a take').tap()
      await k.page.evaluate(() => { const at = performance.now(); keyboard.play({ type: 'noteOn', note: 40, velocity: 33 }, at); keyboard.play({ type: 'noteOff', note: 40 }, at + 250) })
      await k.act('End the take').tap(); await k.act('Add this take').tap(); await k.added()
      const [note] = await k.played()
      assert.deepEqual([note.pitch, note.velocity, note.endTick - note.startTick], [40, 33, 240], 'a quarter of a second at 120')
    })
  })
})

describe('with a mouse and the computer\'s keys', { skip: without('chrome') }, () => {
  test('sliding plays each key it meets, and the arrows and Space play too', async (t) => {
    const k = await open(t, 'chrome', { screen: WIDE }), at = async (note) => { const box = await k.key(note).boundingBox(); return [box.x + box.width / 2, box.y + box.height - 12] }
    await k.act('Start a take').click()
    await k.page.mouse.move(...await at(60)); await k.page.mouse.down()
    await k.page.mouse.move(...await at(62)); await k.page.mouse.move(...await at(64)); await k.page.mouse.up()
    assert.equal(await k.held(), '')
    await k.page.locator('.key[tabindex="0"]').focus()
    await k.page.keyboard.press('ArrowRight'); await k.page.keyboard.press('ArrowRight'); await k.page.keyboard.press('Space')
    await k.act('End the take').click(); await k.act('Add this take').click(); await k.added()
    assert.deepEqual((await k.played()).map((note) => note.pitch), [60, 62, 64, 38])
    await k.shot('3-wide')
  })

  test('the sound is made: a chord is heard and does not go over what a speaker takes', async (t) => {
    const k = await open(t, 'chrome', { screen: WIDE })
    const loudest = async (notes) => k.page.evaluate(async (notes) => {
      const { createPiano } = await import('/keyboard/index.js'), context = new OfflineAudioContext(1, 44100, 44100), piano = createPiano(context)
      for (const note of notes) piano.start(note, 127, 0)
      const data = (await context.startRendering()).getChannelData(0)
      return Math.max(...Array.from({ length: 441 }, (_, i) => Math.max(...data.slice(i * 100, i * 100 + 100).map(Math.abs))))
    }, notes)
    const one = await loudest([60]), ten = await loudest([36, 48, 52, 55, 60, 64, 67, 72, 76, 79]), many = await loudest(Array.from({ length: 24 }, (_, i) => 40 + i * 2))
    t.diagnostic(`loudest sample: one note ${one.toFixed(3)}, ten ${ten.toFixed(3)}, twenty-four ${many.toFixed(3)}`)
    assert.ok(one > 0.1, String(one)); assert.ok(ten < 1, String(ten)); assert.ok(many < 1, String(many))
  })
})
