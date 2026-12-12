import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { DemoBanner, DemoDock, Footer, Toast } from "@/components/Chrome";
import { Analytics } from "@/components/Analytics";
import { Header } from "@/components/Header";
import { SITE_URL } from "@/lib/seo";
import { Providers } from "./providers";

// Space Grotesk (display), Hanken Grotesk (UI), JetBrains Mono (data). Variable latin files kept in the
// repo, not fetched from Google at build time: with Turbopack an undelivered woff2 fails the build
// (stablelp-ui lost six days of builds to one Google 404).
const display = localFont({ src: "./fonts/space-grotesk-latin.woff2", weight: "400 700", display: "swap", variable: "--font-display" });
const sans = localFont({ src: "./fonts/hanken-grotesk-latin.woff2", weight: "100 900", display: "swap", variable: "--font-sans" });
const mono = localFont({ src: "./fonts/jetbrains-mono-latin.woff2", weight: "100 800", display: "swap", variable: "--font-mono" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "noUSD — one stablecoin, backed by Uniswap v4 stable liquidity", template: "%s — noUSD" },
  description:
    "noUSD is an ERC-20 stablecoin that is a share of Uniswap v4 stable/stable liquidity. Deposit any allowed stable, earn the pool fees, redeem for the basket any time, to any address. Hookless v4: flash accounting, singleton, ERC-6909. Live on Ethereum and Arbitrum.",
  alternates: { canonical: "/", types: { "text/plain": "/llms.txt" } },
  openGraph: {
    type: "website",
    siteName: "noUSD",
    url: "/",
    title: "noUSD — one stablecoin, backed by Uniswap v4 stable liquidity",
    description: "The stablecoin is the LP share: swap fees from Uniswap v4 stable pools accrue to every holder. Redeem any time for a slice of every pool.",
  },
  twitter: { card: "summary_large_image" },
};

// Structured summary for search engines and AI agents; the long form is /llms.txt. Only facts the README
// and the contracts support: no yield, TVL or audit-pass claims.
const JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": "https://envelop.is/#org", name: "Envelop", url: "https://envelop.is" },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: "noUSD",
      url: SITE_URL,
      inLanguage: "en",
      publisher: { "@id": "https://envelop.is/#org" },
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/#app`,
      name: "noUSD",
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web, Ethereum, Arbitrum",
      url: SITE_URL,
      description:
        "An ERC-20 stablecoin that is itself a share of Uniswap v4 stable/stable liquidity. Mint and redeem each run inside one PoolManager.unlock; fees accrue to holders and are claimed in stables. No hook: it deepens existing hookless v4 pools. v1 is experimental, with a supply cap.",
      softwareVersion: "1.0.0",
      isAccessibleForFree: true,
      publisher: { "@id": "https://envelop.is/#org" },
      sameAs: ["https://github.com/maxsiz/uhi11-nousd"],
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
  ],
};

export const viewport: Viewport = { themeColor: "#0A0C10", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <body className="flex min-h-screen flex-col bg-bg font-sans text-[14px] text-tx antialiased">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
        <Providers>
          <DemoBanner />
          <Header />
          <main className="mx-auto w-full max-w-content flex-1 px-4 pb-28 md:px-7 md:pb-20">{children}</main>
          <Footer />
          <Toast />
          <DemoDock />
          <Analytics />
        </Providers>
      </body>
    </html>
  );
}
