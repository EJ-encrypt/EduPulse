import type { NextConfig } from "next";

/**
 * When API_PROXY_TARGET is set (e.g. https://edupulse-api.onrender.com), the
 * browser calls the API through this app at /api/*, so the API's refresh
 * cookie is first-party to the site's own domain. Without this, browsers
 * treat it as a third-party cookie and block it when the web app and API are
 * on different domains. Set NEXT_PUBLIC_API_URL=/api alongside it.
 *
 * Locally, leave API_PROXY_TARGET unset and point NEXT_PUBLIC_API_URL at the
 * API directly (http://localhost:3000).
 */
const apiProxyTarget = process.env.API_PROXY_TARGET?.replace(/\/+$/, "");

const nextConfig: NextConfig = {
  async rewrites() {
    if (!apiProxyTarget) return [];

    return [
      {
        source: "/api/:path*",
        destination: `${apiProxyTarget}/:path*`,
      },
    ];
  },
};

export default nextConfig;
