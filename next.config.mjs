/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // Allow any origin during development so CLI tools can connect
  allowedDevOrigins: ['*'],

  // Turbopack configuration (Next.js 16+ default bundler)
  turbopack: {},
}

export default nextConfig
