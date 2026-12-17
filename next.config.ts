import type { NextConfig } from "next";

/**
 * The app is served under a sub-path (https://wizard.systechusa.com/chronos).
 * Override with APP_BASE_PATH at build time; set it to "" to serve from root.
 * basePath is baked in at build time, so changing it requires a rebuild.
 */
const basePath = process.env.APP_BASE_PATH ?? "/chronos";

const nextConfig: NextConfig = {
  basePath,
  env: {
    // Exposed so hand-built URLs (fetch, Auth.js redirects) can be prefixed;
    // <Link>, router.push and redirect() already add basePath on their own.
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
};

export default nextConfig;
