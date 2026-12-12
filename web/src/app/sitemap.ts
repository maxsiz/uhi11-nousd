import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// Public, indexable pages only. /app/* are wallet screens (noindex); /llms.txt is announced through
// <link rel="alternate"> and robots, not as a page to rank.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { path: "/", priority: 1 },
    { path: "/reserves", priority: 0.8 },
    { path: "/governance", priority: 0.6 },
  ].map(({ path, priority }) => ({ url: `${SITE_URL}${path}`, changeFrequency: "weekly", priority }));
}
