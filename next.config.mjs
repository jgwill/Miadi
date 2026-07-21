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
  ],

}

export default nextConfig
