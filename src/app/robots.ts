import type { MetadataRoute } from "next";

import { absoluteUrl } from "@/lib/seo/metadata";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // ByteDance's AI scraper: heavy crawl volume, no search traffic in return.
      { userAgent: "Bytespider", disallow: "/" },
      // APIs are for the app itself, not for crawlers.
      { userAgent: "*", allow: "/", disallow: "/api/" },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
