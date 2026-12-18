import path from "node:path";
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

// NEXT_OUTPUT=standalone builds a self-contained server (server.js plus only
// the node_modules it needs) for the offline school server package. The
// tracing root is the monorepo root, where npm workspaces hoist dependencies.
const standalone = process.env.NEXT_OUTPUT === "standalone";

const nextConfig: NextConfig = {
  // Don't advertise the framework in every response.
  poweredByHeader: false,

  // Basic browser protections for every page: no framing by other sites
  // (clickjacking), no MIME sniffing, a strict referrer, and no access to
  // camera, microphone or location.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },

  ...(standalone && {
    output: "standalone" as const,
    outputFileTracingRoot: path.join(__dirname, "../.."),
  }),

  // Pages that were merged into others. Old links and bookmarks still work.
  async redirects() {
    const moved = (source: string, destination: string) => ({ source, destination, permanent: false });
    return [
      moved("/student/subjects", "/student/progress?tab=subjects"),
      moved("/student/performance", "/student/progress?tab=topics"),
      moved("/student/weak-areas", "/student/progress?tab=topics"),
      moved("/student/profile", "/student/leaderboard"),
      moved("/dashboard/students", "/dashboard/classes"),
      moved("/dashboard/bece-pulse", "/dashboard/bece-pulse/mocks"),
      moved("/dashboard/performance", "/dashboard/reports?tab=topics"),
      moved("/teacher/performance", "/teacher/classes?tab=results"),
      moved("/teacher/profile", "/teacher/settings"),
    ];
  },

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
