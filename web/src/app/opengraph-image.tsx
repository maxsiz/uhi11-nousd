import { ImageResponse } from "next/og";

// Social card for every page (Open Graph and X). Rendered once at build time; same palette as the site.
export const alt = "noUSD — one stablecoin, backed by Uniswap v4 stable liquidity";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: "linear-gradient(160deg, #121722 0%, #0A0C10 65%)",
          color: "#E8ECF2",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 44, fontWeight: 700 }}>
          <div style={{ width: 30, height: 30, background: "#34E3AC", transform: "rotate(45deg)", borderRadius: 4 }} />
          noUSD
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
          <div style={{ fontSize: 66, fontWeight: 700, lineHeight: 1.08, letterSpacing: -1.5 }}>
            One stablecoin, backed by Uniswap v4 stable liquidity.
          </div>
          <div style={{ fontSize: 32, color: "#9AA4B2" }}>
            Swap fees accrue to holders. Redeem any time for a slice of every pool.
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "#9AA4B2" }}>
          <span style={{ color: "#34E3AC" }}>nousd.envelop.is</span>
          <span>Experimental v1 · Ethereum · Arbitrum</span>
        </div>
      </div>
    ),
    size,
  );
}
