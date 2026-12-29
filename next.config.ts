import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  async redirects() {
    return [
      { source: "/admin", destination: "/gestion_foryou", permanent: false },
      { source: "/admin/:path*", destination: "/gestion_foryou/:path*", permanent: false },
    ];
  },
  async rewrites() {
    return [
      { source: "/gestion_foryou", destination: "/admin" },
      { source: "/gestion_foryou/:path*", destination: "/admin/:path*" },
    ];
  },
  experimental: {
    agentFeedback: true,
    // Photo personnelle (5 Mo max, validée côté serveur) envoyée via Server Action.
    serverActions: {
      bodySizeLimit: "6mb",
    },
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
