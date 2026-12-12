import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// Open to every crawler, AI agents included: the site explains a public protocol. /llms.txt is the
// plain-text summary for language models.
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: "/api/" }], sitemap: `${SITE_URL}/sitemap.xml`, host: SITE_URL };
}
