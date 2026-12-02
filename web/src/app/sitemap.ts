import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://nousd.envelop.is";
  return ["", "/reserves", "/governance", "/app", "/llms.txt"].map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly" }));
}
