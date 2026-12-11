import { execSync } from "node:child_process";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// The request's language and messages: src/i18n/request.ts.
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * The commit this build is of, shown in the space's sidebar: the deploy
 * passes it in (APP_VERSION, the Docker build has no .git), a local build
 * reads it from git.
 */
function buildCommit(): string {
  if (process.env.APP_VERSION) return process.env.APP_VERSION.slice(0, 7);
  try {
    return execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "dev";
  }
}

const nextConfig: NextConfig = {
  // Self-contained server for the Docker image: .next/standalone/server.js
  // plus only the traced node_modules it needs.
  output: "standalone",
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_APP_VERSION: buildCommit(),
    NEXT_PUBLIC_APP_BUILT_AT: new Date().toISOString(),
  },
  // Dev only: lets a phone on the local network load the dev server
  // (http://192.168.x.x:3000) with hot reload, and an https tunnel
  // (cloudflared) for what needs one: Meta's Embedded Signup popup.
  allowedDevOrigins: ["192.168.*.*", "*.trycloudflare.com"],
  experimental: {
    // src/proxy.ts sees every /api call, and Next cuts a body it proxies at
    // 10MB by default: an « Analyse de CV » sends all its files in one request.
    proxyClientMaxBodySize: "50mb",
    // …and gives up on it after 30 s by default: an AI draft (two model calls
    // across the fallback chain), a report or a slow upload took longer.
    proxyTimeout: 120_000,
    // The /app pages are thin server shells around client screens that
    // load through React Query: going back to one reuses its shell for 5 min
    // instead of a server round trip. Sign-out and session expiry call
    // router.refresh(), which clears this cache.
    staleTimes: { dynamic: 300 },
  },
  // No other site may frame this one (clickjacking), except a careers page's
  // list (`?embed=1`), which public/embed.js puts on the business's own site.
  // The later rule wins for the same header.
  async headers() {
    return [
      { source: "/:path*", headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self'" }] },
      {
        source: "/careers/:slug",
        has: [{ type: "query", key: "embed", value: "1" }],
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors *" }],
      },
      // Widgets pasted before 2026-12-09 still frame the French address: its
      // redirect (src/proxy.ts) must be allowed in their frame too.
      {
        source: "/carrieres/:slug",
        has: [{ type: "query", key: "embed", value: "1" }],
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors *" }],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
