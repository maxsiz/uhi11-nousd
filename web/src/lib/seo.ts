import type { Metadata } from "next";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://nousd.envelop.is").replace(/\/$/, "");

/**
 * Per-page metadata: own title, description and canonical. Next replaces a parent's `openGraph` and
 * `twitter` objects instead of merging them, so the shared fields and the card image (app/opengraph-image.tsx)
 * are repeated here. The title is absolute: a nested layout would otherwise drop the root's "%s — noUSD".
 */
const IMAGE = { url: "/opengraph-image", width: 1200, height: 630, alt: "noUSD — one stablecoin, backed by Uniswap v4 stable liquidity" };

export function pageMeta(path: string, title: string, description: string, opts: { index?: boolean } = {}): Metadata {
  return {
    title: { absolute: `${title} — noUSD` },
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: "noUSD", url: path, title: `${title} — noUSD`, description, images: [IMAGE] },
    twitter: { card: "summary_large_image", title: `${title} — noUSD`, description, images: [IMAGE] },
    ...(opts.index === false ? { robots: { index: false, follow: true } } : {}),
  };
}
