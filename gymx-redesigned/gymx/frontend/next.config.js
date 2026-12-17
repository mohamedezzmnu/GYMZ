/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    return [
      { source: '/calculators', destination: '/tools', permanent: false },
    ];
  },
  async headers() {
    return [
      // ملفات التمارين الثابتة بس (فيديوهات/صور مصغّرة/صور عضلات) — مش صفحات /exercises نفسها
      {
        source: '/exercises/videos/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        // الصور المصغّرة: كاش قصير مقصود — لو صورة ناقصة أو مسار غلط، المتصفح
        // ميعملش كاش للـ404 سنة كاملة (اللي حصل مع ثامبنيلز الـ17 الجديدة)
        source: '/exercises/thumbs/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=3600, stale-while-revalidate=86400' },
        ],
      },
      {
        source: '/exercises/muscles/:path*',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        // صور التمارين جوه مجلد كل تمرين: /exercises/<Folder>/0.jpg
        source: '/exercises/:folder/:file',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=31536000, immutable' },
        ],
      },
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
          { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
          { key: 'Content-Security-Policy', value: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; media-src 'self' https://qabfqkvcsbcnerqwcllm.supabase.co; connect-src 'self' https://world.openfoodfacts.org https://qabfqkvcsbcnerqwcllm.supabase.co wss://qabfqkvcsbcnerqwcllm.supabase.co; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'" },
        ],
      },
    ];
  },
};
module.exports = nextConfig;
