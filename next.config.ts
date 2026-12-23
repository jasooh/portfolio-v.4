import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

const dirname = path.dirname(fileURLToPath(import.meta.url))

const nextConfig: NextConfig = {
  // The browser suite builds a second copy of the site for its sparse-content tests.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'cdn.sanity.io' }],
    deviceSizes: [640, 1080, 1920],
    imageSizes: [96, 384],
  },
  async headers() {
    return [
      {
        source: '/studio/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
      },
      {
        // Every *.vercel.app address stays out of search engines (main is public before launch).
        source: '/:path*',
        has: [{ type: 'host', value: '.+\\.vercel\\.app' }],
        headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
      },
    ]
  },
  experimental: {
    // A 404 page for addresses outside every layout (there are two root layouts).
    globalNotFound: true,
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default nextConfig
