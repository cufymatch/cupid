import type { NextConfig } from "next";
import fs from "fs";
import path from "path";

// Manually load .env.local to resolve Next.js incorrect workspace root inference
const envLocalPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envLocalPath)) {
  const envContent = fs.readFileSync(envLocalPath, "utf-8");
  envContent.split("\n").forEach((line) => {
    const trimmedLine = line.trim();
    if (trimmedLine && !trimmedLine.startsWith("#")) {
      const parts = trimmedLine.split("=");
      const key = parts[0]?.trim();
      const value = parts.slice(1).join("=").trim().replace(/^['"]|['"]$/g, "");
      if (key) {
        process.env[key] = value;
      }
    }
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const nextConfig = {
  turbopack: {
    root: __dirname,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  allowedDevOrigins: [
    '*.serveousercontent.com',
    '*.lhr.life',
    '*.loca.lt',
    'localhost:3000',
    '192.168.1.10:3000',
    '192.168.1.34:3000',
  ],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        port: "",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
  experimental: {
    serverActions: {
      allowedOrigins: ["localhost:3000", "cupidswipe.in", "www.cupidswipe.in", "cupid-swipe.vercel.app", "*.lhr.life", "*.loca.lt"],
    },
  },
  async headers() {
    return [
      {
        source: '/((?!_next/static|_next/image|api|stickers|photos|.*\\.(?:png|jpg|jpeg|webp|svg|ico|woff|woff2|js|css)$).*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
        ],
      },
      {
        source: '/:path*.(png|jpg|jpeg|webp|svg|ico)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=86400, stale-while-revalidate=604800',
          },
        ],
      },
      {
        source: '/stickers/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000, immutable',
          },
        ],
      },
      {
        source: '/photos/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000, immutable',
          },
        ],
      },
    ];
  },
};

export default nextConfig as any;
