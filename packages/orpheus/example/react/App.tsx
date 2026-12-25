/**
 * `@miadi/orpheus/react` in an application component.
 *
 * Two imports, two entry points: the music model comes from the package root
 * (node-safe, no React), the components from the `./react` subpath (React only,
 * peer-dependency). That split is why a node consumer of `@miadi/orpheus` never
 * installs React.
 *
 * Nothing here is styled by the library — `AbcScore` and `AbcPlayer` take
 * `className` / `style` and render bare elements, so the host app owns the look.
 * The prototype could not do this: its renderers were welded to radix, tailwind
 * and `next/script`.
 *
 * Drop this into any React 18/19 app (Vite, CRA, Next.js App Router — the
 * component modules already carry `"use client"`).
 *
 * ## 0.2.0
 *
 * `UseAbcPlayerResult.duration` is now `durationSeconds`, named exactly as
 * `Ava8Player.durationSeconds` one layer down, and the transport grew
 * `pause`/`resume`/`seek`/`setVolume` beside `play`/`stop`/`toggle`. The
 * playback cursor is on by default — `highlightClassName` names the class the
 * sounding notes carry, and the stylesheet below is what makes it visible.
 */

import type { JSX } from 'react'

import { AbcPlayer, Ava8Provider, useGlyphs } from '@miadi/orpheus/react'

/**
 * The one rule that turns the cursor on.
 *
 * The package ships no CSS at all, so `.ava8-cursor` exists on the notes from
 * the first tune and changes nothing until a host says what it means.
 */
const cursorCss = `
  .ava8-cursor, .ava8-cursor * { fill: #5b4bdb; stroke: #5b4bdb; }
`

export default function App(): JSX.Element {
  return (
    <Ava8Provider
      source={{ strategy: 'module' }}
      soundFontUrl="https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/"
    >
      <style>{cursorCss}</style>
      <Cosmology />
    </Ava8Provider>
  )
}

function Cosmology(): JSX.Element {
  // The cosmology is data, not code: swap it with `<Ava8Provider musicData={…}>`
  // and this component keeps working, unchanged, on somebody else's glyphs.
  const { glyph, glyphId, setGlyph, next, prev, ids } = useGlyphs()

  return (
    <main style={{ maxWidth: '52rem', margin: '0 auto', padding: '2rem 1rem' }}>
      <h1 style={{ fontSize: '1.2rem' }}>
        {glyph.emoji} {glyph.name}
      </h1>
      <p style={{ opacity: 0.75 }}>{glyph.description}</p>

      <nav style={{ display: 'flex', gap: '.5rem', margin: '1rem 0' }}>
        <button type="button" onClick={prev}>
          ‹
        </button>
        {ids.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setGlyph(id)}
            aria-current={id === glyphId}
            style={{ fontWeight: id === glyphId ? 700 : 400 }}
          >
            {id}
          </button>
        ))}
        <button type="button" onClick={next}>
          ›
        </button>
      </nav>

      {/*
        With no children, `AbcPlayer` draws the score and a Play/Stop button.
        With a render-prop child it draws the score and hands you the state, so
        the transport UI stays entirely yours.
      */}
      <AbcPlayer
        abc={glyph.abcNotation}
        instrumentId="triangle"
        tempo={108}
        showScore
        highlightClassName="ava8-cursor"
        style={{ background: '#fff', borderRadius: '.5rem', padding: '.5rem' }}
        scoreStyle={{ padding: '.25rem' }}
        onError={(message) => console.error('[orpheus]', message)}
      >
        {({ toggle, pause, resume, seek, setVolume, isPlaying, isPaused, durationSeconds, volume, ready, error }) => (
          <div style={{ display: 'flex', gap: '.75rem', alignItems: 'center', marginTop: '1rem', flexWrap: 'wrap' }}>
            <button type="button" onClick={toggle} disabled={!ready}>
              {isPlaying ? 'Stop' : 'Play'}
            </button>

            <button type="button" onClick={() => (isPaused ? resume() : pause())} disabled={!isPlaying && !isPaused}>
              {isPaused ? 'Resume' : 'Pause'}
            </button>

            {/*
              `currentMs` is a ref-backed getter, deliberately not React state —
              abcjs fires timing on every animation frame and publishing that
              would re-render this subtree sixty times a second. A seek bar that
              only *writes* therefore needs no render loop at all.
            */}
            <input
              type="range"
              min={0}
              max={1000}
              defaultValue={0}
              aria-label="Seek"
              disabled={!isPlaying && !isPaused}
              onChange={(event) => seek(Number(event.target.value) / 1000, 'percent')}
            />

            <label style={{ display: 'flex', gap: '.4rem', alignItems: 'center', fontSize: '.8125rem' }}>
              Volume
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(volume * 100)}
                aria-label="Volume"
                onChange={(event) => setVolume(Number(event.target.value) / 100)}
              />
            </label>

            <span style={{ fontSize: '.8125rem', opacity: 0.7 }}>
              {error ?? `${durationSeconds.toFixed(1)}s · ${glyph.notes.length} notes`}
            </span>
          </div>
        )}
      </AbcPlayer>
    </main>
  )
}
