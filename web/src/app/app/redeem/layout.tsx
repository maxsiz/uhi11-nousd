import type { ReactNode } from "react";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/app/redeem", "Redeem", "Redeem noUSD for a pro-rata slice of every position, in kind, to any address.", { index: false });

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
