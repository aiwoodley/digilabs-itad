import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Turbopack's persistent build cache snapshots the build environment,
    // including server-only secrets such as ITAD_INTAKE_SECRET, into
    // .next/cache. Netlify saves that cache between builds and its secrets
    // scanner (correctly) fails the deploy when it finds the values there.
    // Keeping the build cache off means secret values never get written to disk.
    turbopackFileSystemCacheForBuild: false,
  },
};

export default nextConfig;
