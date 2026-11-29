import type { NextConfig } from 'next';
import path from 'node:path';

const API_INTERNAL_URL = (process.env.API_INTERNAL_URL || 'http://localhost:4000').replace(
  /\/+$/,
  '',
);

const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: { root: path.resolve(__dirname, '../..') },
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${API_INTERNAL_URL}/api/v1/:path*`,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/bookings',
        destination: '/trips',
        permanent: true,
      },
      {
        source: '/bookings/:id*',
        destination: '/trips/:id*',
        permanent: true,
      },
      {
        source: '/owner/dashboard',
        destination: '/owner',
        permanent: true,
      },
      {
        source: '/owner/bookings',
        destination: '/owner/requests',
        permanent: true,
      },
      {
        source: '/profile/kyc',
        destination: '/kyc',
        permanent: true,
      },
      {
        source: '/admin',
        destination: '/admin/kyc',
        permanent: false,
      },
      {
        source: '/vehicles',
        destination: '/',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
