import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Route handlers + multipart uploads (PDFs up to agent limit).
    serverActions: { bodySizeLimit: "10mb" },
    proxyClientMaxBodySize: "10mb",
  },
  turbopack: {
    root: process.cwd(),
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  async redirects() {
    return [
      { source: "/resources/etf-inav", destination: "/etf-tracker", permanent: true },
      { source: "/resources/sgb", destination: "/gold-tracker", permanent: true },
      { source: "/resources/reit-invit", destination: "/reit-invit-tracker", permanent: true },
      { source: "/discover", destination: "/research", permanent: true },
      { source: "/creators", destination: "/resources", permanent: true },
      { source: "/creators/:slug", destination: "/resources", permanent: true },
      { source: "/for-advisors", destination: "/resources", permanent: true },
      { source: "/events", destination: "/news", permanent: true },
      { source: "/events/:slug", destination: "/news", permanent: true },
      { source: "/topics", destination: "/research", permanent: true },
      { source: "/topics/:slug", destination: "/research", permanent: true },
      { source: "/search", destination: "/news", permanent: true },
      { source: "/content/:slug", destination: "/research", permanent: true },
      // Tool cards that pointed at the retired social app (pramaan.pocketedge.in).
      { source: "/guides/markets-overview", destination: "/guides", permanent: true },
      { source: "/guides/business-model-library", destination: "/guides", permanent: true },
      { source: "/guides/explore-stocks", destination: "/guides", permanent: true },
      // Desk heroes moved from public/desk to Supabase Storage; keep old links and shared previews working.
      {
        source: "/desk/:file",
        destination: "https://zweqxjeuwwfrlpbuuayg.supabase.co/storage/v1/object/public/desk-heroes/:file",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
