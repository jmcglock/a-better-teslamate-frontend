import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  agentRules: false,
  async redirects() {
    return [
      { source: "/stress", destination: "/battery/stress", permanent: false },
      { source: "/efficiency", destination: "/stats/efficiency", permanent: false },
    ];
  },
}

export default nextConfig;
