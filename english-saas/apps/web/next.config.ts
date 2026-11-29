import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@english-saas/shared", "@english-saas/db", "@english-saas/integrations", "@english-saas/bot"],
  typedRoutes: true,
};

export default nextConfig;
