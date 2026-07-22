/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: [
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
  images: {
    unoptimized: true,
  },
  transpilePackages: [
    '@miadi/inquiry-weave',
    '@miadi/episodic-memory-schema',
  ],

}

export default nextConfig
