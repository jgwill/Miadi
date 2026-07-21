import { resolve } from 'path';

const mwBase = '/workspace/lib/medicine-wheel/src';

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: [
    'miadi.tail3b11eb.ts.net',
    'heartily-optimum-bobcat.ngrok-free.app',
  ],
  turbopack: {
    root: '..',
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  transpilePackages: [
    '@miadi/inquiry-weave',
    '@miadi/episodic-memory-schema',
    'coaia-visualizer',
    'medicine-wheel-ontology-core',
    'medicine-wheel-ceremony-protocol',
    'medicine-wheel-narrative-engine',
    'medicine-wheel-ui-components',
    'medicine-wheel-data-store',
    'medicine-wheel-graph-viz',
    'medicine-wheel-relational-query',
    'medicine-wheel-prompt-decomposition',
    'medicine-wheel-session-reader',
  ],

}

export default nextConfig
