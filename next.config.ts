import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // the leaderboard reads bench data from disk at request time — force-include
  // it in the serverless bundle (dynamic fs paths aren't auto-traced)
  outputFileTracingIncludes: {
    "/": ["./bench/results/**", "./bench/roster.json"],
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
