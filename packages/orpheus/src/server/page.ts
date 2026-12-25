import { abcjsRenderParams, defaultAbcjsCdnUrl, defaultSoundFontUrl } from '@miadi/orpheus-abcjs'

/**
 * The `GET /` player page.
 *
 * Self-contained on purpose: one HTML document, no bundler, no build step in the
 * consumer's working directory. That is the substitution the absorption makes —
 * `chaosophia start` ran `next build` in your cwd before it could show you a
 * tune; `orpheus serve` answers on the first request.
 *
 * The score itself is engraved by abcjs, fetched from the pinned CDN build that
 * `@miadi/orpheus-abcjs` already resolves for `strategy:'cdn'`. The tune arrives in
 * the query string (`?abc=…`), so nothing is templated into the markup and the
 * page has no escaping surface at all.
 *
 * ## Where the render defaults come from
 *
 * `abcjsRenderParams()`, serialised into the page — **not** restated here.
 * Until 0.2.0 this file spelled out `responsive:'resize', add_classes:true,
 * scale:1` inline, which made it the fourth independent copy of a set of
 * defaults that `@miadi/orpheus-abcjs` exports precisely so there is one. A page
 * that disagreed with the library would engrave the same ABC differently from
 * `orpheus render` and from `@miadi/orpheus-react`, and nothing would say so.
 *
 * JSON carries no functions, so the empty `clickListener` — whose *presence* is
 * what switches abcjs's note selection on — is re-attached in the page.
 */
export function playerPage(options: { cdnUrl?: string; soundFontUrl?: string } = {}): string {
  const cdn = options.cdnUrl ?? defaultAbcjsCdnUrl
  const soundFont = options.soundFontUrl ?? defaultSoundFontUrl
  const renderParams = JSON.stringify(abcjsRenderParams())

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>orpheus serve</title>
<style>
  :root { color-scheme: light dark; --ink: #1a1a22; --paper: #fbfbfd; --edge: #d8d8e2; --accent: #5b4bdb; }
  @media (prefers-color-scheme: dark) {
    :root { --ink: #e8e8f2; --paper: #14141b; --edge: #2e2e3c; --accent: #9d92ff; }
  }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 2rem 1.25rem 4rem; background: var(--paper); color: var(--ink);
         font: 16px/1.5 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 56rem; margin: 0 auto; }
  h1 { font-size: 1.25rem; letter-spacing: .02em; margin: 0 0 .25rem; }
  p.sub { margin: 0 0 1.5rem; opacity: .7; font-size: .875rem; }
  #score { background: #fff; border: 1px solid var(--edge); border-radius: .5rem; padding: .5rem; min-height: 8rem; }
  .row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; margin: 1rem 0; }
  .row label { font-size: .8125rem; opacity: .75; display: flex; gap: .4rem; align-items: center; }
  button, select, input[type=text], input:not([type]) { font: inherit; color: inherit; background: transparent;
    border: 1px solid var(--edge); border-radius: .375rem; padding: .4rem .75rem; }
  button { cursor: pointer; border-color: var(--accent); color: var(--accent); }
  button:disabled { opacity: .45; cursor: default; }
  input[type=range] { accent-color: var(--accent); padding: 0; border: 0; }
  #seek { flex: 1 1 12rem; min-width: 8rem; }
  textarea { width: 100%; min-height: 8rem; font: 13px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
    color: inherit; background: transparent; border: 1px solid var(--edge); border-radius: .375rem; padding: .6rem; }
  #status { font-size: .8125rem; opacity: .75; min-height: 1.25rem; }
  #clock { font: 13px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; opacity: .75; }
  svg { max-width: 100%; }
  /* The playback cursor. abcjs hands back the note elements; this colours them. */
  #score .ava8-playing, #score .ava8-playing * { fill: var(--accent); stroke: var(--accent); }
</style>
</head>
<body>
<main>
  <h1>orpheus serve</h1>
  <p class="sub">A tune in <code>?abc=</code>, engraved and played. No build step.</p>

  <div class="row">
    <select id="melodies" aria-label="Saved melodies"><option value="">— saved melodies —</option></select>
  </div>

  <div id="score" aria-label="Score"></div>

  <div class="row">
    <button id="play" type="button" disabled>Play</button>
    <button id="pause" type="button" disabled>Pause</button>
    <button id="stop" type="button" disabled>Stop</button>
    <input id="seek" type="range" min="0" max="1000" value="0" step="1" aria-label="Seek" disabled>
    <span id="clock">0:00 / 0:00</span>
    <label for="volume">Volume <input id="volume" type="range" min="0" max="100" value="100" aria-label="Volume"></label>
  </div>

  <div class="row"><span id="status">loading abcjs…</span></div>

  <label for="abc"><strong>ABC</strong></label>
  <textarea id="abc" spellcheck="false"></textarea>
  <div class="row">
    <input id="name" placeholder="melody name" aria-label="Melody name">
    <button id="save" type="button">Save</button>
    <button id="link" type="button">Copy link</button>
  </div>
</main>

<script src="${cdn}"></script>
<script>
(function () {
  // Serialised from abcjsRenderParams() on the server — the same defaults
  // \`orpheus render\` and @miadi/orpheus-react apply. Do not restate them here.
  var RENDER_PARAMS = ${renderParams}
  var SOUNDFONT_URL = ${JSON.stringify(soundFont)}

  var params = new URLSearchParams(location.search)
  var el = function (id) { return document.getElementById(id) }
  var status = el('status')

  var synth = null
  var timing = null
  var visualObj = null
  var gainNode = null
  var highlighted = []
  var durationSeconds = 0
  var playing = false
  var paused = false
  var seeking = false

  function say(message) { status.textContent = message }

  function volumeWanted() { return Number(el('volume').value) / 100 }

  function clock(seconds) {
    var whole = Math.max(0, Math.floor(seconds))
    var minutes = Math.floor(whole / 60)
    var rest = whole % 60
    return minutes + ':' + (rest < 10 ? '0' : '') + rest
  }

  function showClock(elapsed) {
    el('clock').textContent = clock(elapsed) + ' / ' + clock(durationSeconds)
  }

  /**
   * JSON cannot carry a function, so the empty click listener is re-attached
   * here. Its presence is what turns abcjs note selection on.
   */
  function renderOptions() {
    var opts = {}
    for (var key in RENDER_PARAMS) {
      if (Object.prototype.hasOwnProperty.call(RENDER_PARAMS, key)) opts[key] = RENDER_PARAMS[key]
    }
    opts.clickListener = function () {}
    return opts
  }

  function clearCursor() {
    for (var i = 0; i < highlighted.length; i++) highlighted[i].classList.remove('ava8-playing')
    highlighted = []
  }

  function paintCursor(event) {
    clearCursor()
    if (!event || !event.elements) return
    event.elements.forEach(function (group) {
      group.forEach(function (node) {
        node.classList.add('ava8-playing')
        highlighted.push(node)
      })
    })
  }

  function transport(state) {
    el('play').disabled = !visualObj || state === 'playing'
    el('pause').disabled = state !== 'playing' && state !== 'paused'
    el('stop').disabled = state === 'idle'
    el('seek').disabled = state === 'idle'
    el('pause').textContent = state === 'paused' ? 'Resume' : 'Pause'
  }

  function render() {
    if (!window.ABCJS) { say('abcjs did not load — this page needs network access to the CDN.'); return }
    stop()
    var tunes = ABCJS.renderAbc('score', el('abc').value, renderOptions())
    visualObj = tunes && tunes[0]
    durationSeconds = 0
    if (visualObj && visualObj.setTiming && visualObj.getTotalTime) {
      try { visualObj.setTiming(0, 0); durationSeconds = visualObj.getTotalTime() || 0 } catch (e) {}
    }
    showClock(0)
    transport('idle')
    say(visualObj ? 'ready' : 'nothing to engrave')
  }

  /**
   * Live volume, the way @miadi/orpheus-abcjs does it.
   *
   * abcjs 6.6 has no volume API: it connects every rendered buffer straight to
   * \`context.destination\`. Splicing a GainNode onto exactly that edge is the
   * only control that moves while a tune is playing.
   */
  function attachGain() {
    var sources = synth && synth.directSource
    if (!sources || !sources.length) return false
    var ctx = null
    for (var i = 0; i < sources.length; i++) {
      if (sources[i] && sources[i].context && sources[i].context.createGain) { ctx = sources[i].context; break }
    }
    if (!ctx) return false
    gainNode = ctx.createGain()
    gainNode.gain.value = volumeWanted()
    for (var j = 0; j < sources.length; j++) {
      try { sources[j].disconnect() } catch (e) { /* never connected yet */ }
      sources[j].connect(gainNode)
    }
    gainNode.connect(ctx.destination)
    return true
  }

  function detachGain() {
    if (!gainNode) return
    try { gainNode.disconnect() } catch (e) {}
    gainNode = null
  }

  function startTiming() {
    if (!visualObj || typeof ABCJS.TimingCallbacks !== 'function') return
    timing = new ABCJS.TimingCallbacks(visualObj, {
      eventCallback: function (event) {
        if (!event) { onEnded(); return null }
        paintCursor(event)
        return null
      },
      // abcjs's third argument is the total in *milliseconds*; durationSeconds
      // is the same quantity in the unit this page shows, so it is what we use.
      beatCallback: function (beat, totalBeats) {
        if (!totalBeats) return
        var fraction = beat / totalBeats
        if (!seeking) el('seek').value = String(Math.round(fraction * 1000))
        showClock(fraction * durationSeconds)
      }
    })
    timing.start()
  }

  // A finished tune is a stopped tune: tear the synth and the timing down, or a
  // later seek drives a cursor across a score nothing is playing.
  function onEnded() {
    stop()
    say('done')
  }

  function stop() {
    if (timing) { try { timing.stop() } catch (e) {} timing = null }
    if (synth) { try { synth.stop() } catch (e) {} }
    try { if (window.ABCJS && ABCJS.synth && ABCJS.synth.stopAll) ABCJS.synth.stopAll() } catch (e) {}
    detachGain()
    clearCursor()
    synth = null
    playing = false
    paused = false
    transport('idle')
    el('seek').value = '0'
    showClock(0)
  }

  async function play() {
    if (!visualObj) return
    stop()
    say('priming…')
    synth = new ABCJS.synth.CreateSynth()
    await synth.init({ visualObj: visualObj, options: { soundFontUrl: SOUNDFONT_URL } })
    await synth.prime()
    await synth.start()
    if (typeof synth.duration === 'number' && synth.duration > 0) durationSeconds = synth.duration
    playing = true
    paused = false
    attachGain()
    startTiming()
    transport('playing')
    say('playing')
  }

  function togglePause() {
    if (!synth) return
    if (paused) {
      try { if (synth.resume) synth.resume() } catch (e) {}
      try { if (timing) timing.start() } catch (e) {}
      paused = false
      playing = true
      transport('playing')
      say('playing')
      return
    }
    try { if (synth.pause) synth.pause() } catch (e) {}
    try { if (timing) timing.pause() } catch (e) {}
    paused = true
    playing = false
    transport('paused')
    say('paused')
  }

  function seekTo(fraction) {
    if (!synth) return
    try { if (synth.seek) synth.seek(fraction, 'percent') } catch (e) {}
    try { if (timing) timing.setProgress(fraction, 'percent') } catch (e) {}
    showClock(fraction * durationSeconds)
  }

  async function loadMelodies() {
    try {
      var res = await fetch('/api/melodies')
      var list = await res.json()
      var select = el('melodies')
      list.forEach(function (melody) {
        var option = document.createElement('option')
        option.value = melody.abc
        option.textContent = melody.name
        select.appendChild(option)
      })
    } catch (e) { /* the page works without the list */ }
  }

  el('abc').value = params.get('abc') || 'X:1\\nT:Untitled\\nM:4/4\\nL:1/8\\nK:C\\nCDEF|GABc|'
  el('abc').addEventListener('input', render)
  el('melodies').addEventListener('change', function (e) {
    if (!e.target.value) return
    el('abc').value = e.target.value
    el('name').value = e.target.options[e.target.selectedIndex].textContent
    render()
  })
  el('play').addEventListener('click', function () { play().catch(function (err) { say(String(err)) }) })
  el('pause').addEventListener('click', togglePause)
  el('stop').addEventListener('click', function () { stop(); say('stopped') })
  el('seek').addEventListener('input', function () { seeking = true })
  el('seek').addEventListener('change', function (e) {
    seeking = false
    seekTo(Number(e.target.value) / 1000)
  })
  el('volume').addEventListener('input', function () {
    if (gainNode) gainNode.gain.value = volumeWanted()
  })
  el('link').addEventListener('click', function () {
    var url = location.origin + '/?abc=' + encodeURIComponent(el('abc').value)
    if (navigator.clipboard) navigator.clipboard.writeText(url)
    say(url)
  })
  el('save').addEventListener('click', async function () {
    var body = { name: el('name').value, abc: el('abc').value }
    var res = await fetch('/api/melodies', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
    })
    var payload = await res.json()
    say(res.ok ? 'saved ' + payload.name : 'save failed: ' + (payload.error || res.status))
  })

  render()
  loadMelodies()
})()
</script>
</body>
</html>
`
}
