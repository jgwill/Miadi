import { resolve } from 'path';

const mwBase = '/workspace/lib/medicine-wheel/src';

/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  transpilePackages: [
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
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      'medicine-wheel-ontology-core': resolve(mwBase, 'ontology-core'),
      'medicine-wheel-ceremony-protocol': resolve(mwBase, 'ceremony-protocol'),
      'medicine-wheel-narrative-engine': resolve(mwBase, 'narrative-engine'),
      'medicine-wheel-ui-components': resolve(mwBase, 'ui-components'),
      'medicine-wheel-data-store': resolve(mwBase, 'data-store'),
      'medicine-wheel-graph-viz': resolve(mwBase, 'graph-viz'),
      'medicine-wheel-relational-query': resolve(mwBase, 'relational-query'),
      'medicine-wheel-prompt-decomposition': resolve(mwBase, 'prompt-decomposition'),
      'medicine-wheel-session-reader': resolve(mwBase, 'session-reader'),
    };
    config.resolve.symlinks = true;
    return config;
  },
}

export default nextConfig
