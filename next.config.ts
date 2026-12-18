import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  images: {
    unoptimized: process.env.NODE_ENV === "development",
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
    ],
  },
};

export default nextConfig;
