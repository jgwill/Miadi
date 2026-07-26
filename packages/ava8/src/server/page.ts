import { defaultAbcjsCdnUrl } from '@miadi/ava8-abcjs'

/**
 * The `GET /` player page.
 *
 * Self-contained on purpose: one HTML document, no bundler, no build step in the
 * consumer's working directory. That is the substitution the absorption makes —
 * `chaosophia start` ran `next build` in your cwd before it could show you a
 * tune; `ava8 serve` answers on the first request.
 *
 * The score itself is engraved by abcjs, fetched from the pinned CDN build that
 * `@miadi/ava8-abcjs` already resolves for `strategy:'cdn'`. The tune arrives in
 * the query string (`?abc=…`), so nothing is templated into the markup and the
 * page has no escaping surface at all.
 */
export function playerPage(options: { cdnUrl?: string } = {}): string {
  const cdn = options.cdnUrl ?? defaultAbcjsCdnUrl

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ava8 serve</title>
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
  button, select, input { font: inherit; color: inherit; background: transparent;
    border: 1px solid var(--edge); border-radius: .375rem; padding: .4rem .75rem; }
  button { cursor: pointer; border-color: var(--accent); color: var(--accent); }
  button:disabled { opacity: .45; cursor: default; }
  textarea { width: 100%; min-height: 8rem; font: 13px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace;
    color: inherit; background: transparent; border: 1px solid var(--edge); border-radius: .375rem; padding: .6rem; }
  #status { font-size: .8125rem; opacity: .75; min-height: 1.25rem; }
  svg { max-width: 100%; }
</style>
</head>
<body>
<main>
  <h1>ava8 serve</h1>
  <p class="sub">A tune in <code>?abc=</code>, engraved and played. No build step.</p>

  <div class="row">
    <select id="melodies" aria-label="Saved melodies"><option value="">— saved melodies —</option></select>
    <button id="play" type="button" disabled>Play</button>
    <button id="stop" type="button" disabled>Stop</button>
  </div>

  <div id="score" aria-label="Score"></div>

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
  var params = new URLSearchParams(location.search)
  var el = function (id) { return document.getElementById(id) }
  var status = el('status')
  var synth = null
  var visualObj = null

  function say(message) { status.textContent = message }

  function render() {
    if (!window.ABCJS) { say('abcjs did not load — this page needs network access to the CDN.'); return }
    var tunes = ABCJS.renderAbc('score', el('abc').value, {
      responsive: 'resize', add_classes: true, scale: 1,
      paddingtop: 0, paddingright: 0, paddingbottom: 0, paddingleft: 0,
      clickListener: function () {}
    })
    visualObj = tunes && tunes[0]
    el('play').disabled = !visualObj
    say(visualObj ? 'ready' : 'nothing to engrave')
  }

  function stop() {
    if (synth) { try { synth.stop() } catch (e) {} }
    try { if (ABCJS.synth && ABCJS.synth.stopAll) ABCJS.synth.stopAll() } catch (e) {}
    el('stop').disabled = true
  }

  async function play() {
    if (!visualObj) return
    stop()
    say('priming…')
    synth = new ABCJS.synth.CreateSynth()
    await synth.init({ visualObj: visualObj, options: {
      soundFontUrl: 'https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/'
    } })
    await synth.prime()
    await synth.start()
    el('stop').disabled = false
    say('playing')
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
  el('stop').addEventListener('click', stop)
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
