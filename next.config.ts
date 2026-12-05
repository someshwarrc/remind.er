import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // A stray package-lock.json in a parent folder must not change the workspace root.
  turbopack: { root: process.cwd() },
};

export default nextConfig;
