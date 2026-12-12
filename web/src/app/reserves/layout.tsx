import type { ReactNode } from "react";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/reserves", "Reserves", "Everything that backs noUSD, read on-chain: supply and cap, the stable basket, every Uniswap v4 position, its fee APR and the fees earned, per chain.");

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
