import type { NextConfig } from "next";

/**
 * EVENTORA production configuration.
 *
 * Security headers are applied globally. `X-Frame-Options: SAMEORIGIN` keeps
 * the app embeddable from its own origin (preview shells) while blocking
 * third-party clickjacking. A strict Content-Security-Policy is intentionally
 * NOT set because Next.js requires 'unsafe-inline' styles and hashed inline
 * scripts that change per build; if you add one later, use the nonce-based
 * middleware approach documented by Next.js.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  // Type errors must fail production builds.
  typescript: {
    ignoreBuildErrors: false,
  },
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
