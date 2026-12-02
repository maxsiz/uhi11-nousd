import type { MetadataRoute } from "next";

// Open to every crawler, AI agents included: the site explains a public protocol. /llms.txt is the
// plain-text summary for language models.
export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://nousd.envelop.is";
  return { rules: [{ userAgent: "*", allow: "/", disallow: "/api/" }], sitemap: `${base}/sitemap.xml`, host: base };
}
