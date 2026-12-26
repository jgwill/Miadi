import { writingHostRedirects, writingHostRewrites } from './lib/writing-host.mjs'
import { explorerHostRewrites } from './lib/explorer-host.mjs'
import { chapterRewrites } from './lib/chapter-address.mjs'
import { mediaDoorRewrites } from './lib/media-door.mjs'
import { phonePageFrameHeaders } from './lib/phone-page-frame.mjs'
import { filmBookHeaders } from './lib/film-book.mjs'

/** @type {import('next').NextConfig} */
const nextConfig = {
  // scripts/ops/miadi-refresh.sh builds into .next-build so the .next that the
  // running `next start` serves is never emptied mid-build. Unset, it is .next.
  distDir: process.env.MIADI_NEXT_DIST_DIR || '.next',
  allowedDevOrigins: [
    // The loopback and LAN addresses William types in dev mode. Without them
    // Next 16 blocks the client bundle ("Blocked cross-origin request from
    // 127.0.0.1") and a page in dev mode never hydrates (found 2026-09-05).
    '127.0.0.1',
    '192.168.2.47',
    'miadi.tail3b11eb.ts.net',
    'heartily-optimum-bobcat.ngrok-free.app',
  ],
  turbopack: {
    // Scope the workspace root to THIS repo (was '..', which resolved to
    // /a/src — outside the project — and only ever applied under Turbopack).
    root: import.meta.dirname,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  experimental: {
    // Let the webpack pass resolve the `.js` specifiers inside
    // @miadi/voice-client's SOURCE (its internal imports carry explicit `.js`
    // for its dist/ESM story). This is the exact seam the publish route's
    // header comment names as unset — set now so the app can consume
    // `episodeOf`/`episodeVoices` from the package instead of re-implementing
    // the binding rule (jgwill/Miadi#604). `.js` still resolves to real .js
    // first; only a miss falls through to .ts. Turbopack resolves the TS
    // `.js`→`.ts` convention natively and ignores this key.
    extensionAlias: { '.js': ['.js', '.ts'] },
    // Turbopack's build cache only grew: 11.4 GB by 2026-10-07, 8.5 GB ten days
    // after the reset of 2026-11-22, and a build restores all of it before it
    // compiles (9.25 GB read on 2026-12-02). With this, work no build has
    // reached for three days (the default rootTtlMs) is removed from the cache.
    // Experimental in Next 16.4 (jgwill/Miadi#1178).
    turbopackGc: true,
    // At a start, Next loads the code of all 511 pages and routes before it answers
    // anyone: 7 to 18 s of silence on a busy gaia, after every refresh and every
    // restart (jgwill/Miadi#1021). Each page is loaded at its first visit instead.
    preloadEntriesOnStart: false,
  },
  images: {
    unoptimized: true,
  },
  poweredByHeader: false, // jgwill/Miadi#515
  async headers() {
    // Keep same-origin viewer frames working. Leave sandbox and referrer
    // policies to the routes that serve the content (jgwill/Miadi#1435).
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
      // Nothing unless this host names its phone page, the one other address that frames Miadi.
      ...phonePageFrameHeaders(),
      // The page of a film's book loads no address in a frame. After the line above, whose rule it repeats (jgwill/Miadi#1309).
      ...filmBookHeaders(),
    ]
  },
  async redirects() {
    return [
      // The engineer / ceremony / story readings of one event are perspectives,
      // not universes; the page moved and the old URL keeps working (jgwill/Miadi#676).
      {
        source: '/docs/kids/three-universes',
        destination: '/docs/kids/three-perspectives',
        permanent: true,
      },
      // Nothing unless MIADI_WRITING_HOST names a host (Episode 567, S1).
      ...writingHostRedirects(),
    ]
  },
  async rewrites() {
    // The host rewrites are nothing unless MIADI_WRITING_HOST or MIADI_EXPLORER_HOST names a host (Episode 567, S1; jgwill/Miadi#966).
    // A chapter's address is served by its episode's room (jgwill/Miadi#1347).
    // The media door answers under /media (jgwill/Miadi#1218).
    return { beforeFiles: [...writingHostRewrites(), ...explorerHostRewrites(), ...mediaDoorRewrites()], afterFiles: chapterRewrites(), fallback: [] }
  },
  transpilePackages: [
    '@miadi/inquiry-weave',
    '@miadi/episodic-memory-schema',
    '@miadi/reference-ui',
  ],
  // Read at runtime from node_modules, never bundled: the package finds its
  // packets beside its own module file (import.meta.url), jgwill/Miadi#713.
  serverExternalPackages: ['@miadi/foundations'],

}

export default nextConfig
