/**
 * `@miadi/ava8/react` in an application component.
 *
 * Two imports, two entry points: the music model comes from the package root
 * (node-safe, no React), the components from the `./react` subpath (React only,
 * peer-dependency). That split is why a node consumer of `@miadi/ava8` never
 * installs React.
 *
 * Nothing here is styled by the library — `AbcScore` and `AbcPlayer` take
 * `className` / `style` and render bare elements, so the host app owns the look.
 * The prototype could not do this: its renderers were welded to radix, tailwind
 * and `next/script`.
 *
 * Drop this into any React 18/19 app (Vite, CRA, Next.js App Router — the
 * component modules already carry `"use client"`).
 */

import type { JSX } from 'react'

import { AbcPlayer, Ava8Provider, useGlyphs } from '@miadi/ava8/react'

export default function App(): JSX.Element {
  return (
    <Ava8Provider
      source={{ strategy: 'module' }}
      soundFontUrl="https://paulrosen.github.io/midi-js-soundfonts/FluidR3_GM/"
    >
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
        style={{ background: '#fff', borderRadius: '.5rem', padding: '.5rem' }}
        onError={(message) => console.error('[ava8]', message)}
      >
        {({ toggle, isPlaying, duration, ready, error }) => (
          <div style={{ display: 'flex', gap: '.75rem', alignItems: 'center', marginTop: '1rem' }}>
            <button type="button" onClick={toggle} disabled={!ready}>
              {isPlaying ? 'Stop' : 'Play'}
            </button>
            <span style={{ fontSize: '.8125rem', opacity: 0.7 }}>
              {error ?? `${duration.toFixed(1)}s · ${glyph.notes.length} notes`}
            </span>
          </div>
        )}
      </AbcPlayer>
    </main>
  )
}
