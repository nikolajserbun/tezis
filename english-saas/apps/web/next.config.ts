import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@english-saas/shared", "@english-saas/db", "@english-saas/integrations"],
  typedRoutes: true,
};

export default nextConfig;
