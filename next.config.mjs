/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // Allow any origin during development so CLI tools can connect
  allowedDevOrigins: ['*'],

  // Suppress "Can't resolve 'fs'" warnings in client bundles
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Prevent webpack from attempting to polyfill the Node "fs" module in the browser
      config.resolve.fallback = {
        ...(config.resolve.fallback || {}),
        fs: false,
      }
    }
    return config
  },
}

export default nextConfig
