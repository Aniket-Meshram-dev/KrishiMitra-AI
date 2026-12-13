const isCloudflarePages =
  process.env.CF_PAGES === '1' || process.env.NEXT_STATIC_EXPORT === '1'

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: isCloudflarePages ? 'export' : 'standalone',
  images: {
    unoptimized: true,
  },
  ...(isCloudflarePages
    ? {}
    : {
        allowedDevOrigins: [
          '*.pinggy.link',
          '*.a.free.pinggy.link',
          '*.pinggy.io',
          '10.*.*.*',
          '192.168.*.*',
        ],
        async rewrites() {
          const backendOrigin = (
            process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:8000'
          ).replace(/\/$/, '')
          return [
            {
              source: '/api/v1/:path*',
              destination: `${backendOrigin}/api/v1/:path*`,
            },
          ]
        },
      }),
}

export default nextConfig
