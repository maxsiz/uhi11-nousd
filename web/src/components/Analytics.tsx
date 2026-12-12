"use client";

import Script from "next/script";
import { useAccountEffect } from "wagmi";
import { GTM_ID, track } from "@/lib/analytics";
import { IS_DEMO } from "@/lib/wagmi";

/**
 * Google Tag Manager (GA4 lives inside the container) plus the wallet_connect event. Loaded after the page
 * is interactive so it never competes with the first paint. Nothing loads in demo mode or without an id.
 */
export function Analytics() {
  useAccountEffect({
    onConnect({ connector, chainId, isReconnected }) {
      if (!isReconnected) track({ event: "wallet_connect", connector: connector?.name ?? "unknown", chain_id: chainId });
    },
  });
  if (IS_DEMO || !/^GTM-[A-Z0-9]+$/.test(GTM_ID)) return null;
  return (
    <Script id="gtm" strategy="afterInteractive">
      {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');`}
    </Script>
  );
}
