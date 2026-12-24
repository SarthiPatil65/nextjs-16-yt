import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  turbopack: {
    root: process.cwd(),
  },
  images: {
    unoptimized: process.env.NODE_ENV === "development",
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: [
      {
        hostname: "images.unsplash.com",
        protocol: "https",
        port: "",
      },
      {
        hostname: "grateful-mosquito-699.convex.cloud",
        protocol: "https",
        port: "",
      },
      {
        hostname: "lovable-bloodhound-237.convex.cloud",
        protocol: "https",
        port: "",
      },
      {
        hostname: "posh-mandrill-411.convex.cloud",
        protocol: "https",
        port: "",
      },
      {
        hostname: "127.0.0.1",
        port: "3210",
        protocol: "http",
      },
      {
        hostname: "127.0.0.1",
        port: "9000",
        protocol: "http",
      },
      {
        hostname: "localhost",
        port: "9000",
        protocol: "http",
      },
    ],
  },
};

export default nextConfig;
