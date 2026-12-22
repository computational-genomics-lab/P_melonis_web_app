/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,

  // Ensure Next.js behaves correctly behind a reverse proxy
  poweredByHeader: false,

  // Production builds are written to NEXT_DIST_DIR (.next-prod under PM2, see
  // ecosystem.config.js) so building never disturbs a running `next dev`,
  // which keeps using .next.
  distDir: process.env.NEXT_DIST_DIR || '.next',

  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: '/api/:path*',
      },
    ]
  },
}

module.exports = nextConfig
