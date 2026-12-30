import type { MetadataRoute } from "next";

import { absoluteUrl } from "@/lib/seo/metadata";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // ByteDance's AI scraper: heavy crawl volume, no search traffic in return.
      { userAgent: "Bytespider", disallow: "/" },
      // Meta's AI crawlers: about a fifth of all requests, no search traffic in return.
      // (facebookexternalhit, which builds link previews, stays allowed.)
      { userAgent: ["meta-webindexer", "meta-externalagent"], disallow: "/" },
      // APIs are for the app itself, not for crawlers.
      { userAgent: "*", allow: "/", disallow: "/api/" },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
