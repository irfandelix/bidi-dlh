import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    '/api/generate': ['./src/templates/**/*'],
  },
};

export default nextConfig;
