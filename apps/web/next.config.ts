import type { NextConfig } from 'next';
export default {
  transpilePackages: ['@zelare/db', '@zelare/domain'], serverExternalPackages: ['@electric-sql/pglite', 'pg'], poweredByHeader: false,
  headers: async () => [{ source: '/:path*', headers: [
    { key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'same-origin' }, { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }, { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' }] }],
} satisfies NextConfig;
