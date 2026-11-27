import type { NextConfig } from "next";

// Cache Components is off on purpose: almost every page here depends on the
// signed-in user and live headcounts, so plain dynamic rendering is simpler.
const nextConfig: NextConfig = {};

export default nextConfig;
