import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    // Astryx ships many client components from one package; keep first
    // load to the components each page actually imports.
    optimizePackageImports: ["@astryxdesign/core"],
  },
};

export default nextConfig;
