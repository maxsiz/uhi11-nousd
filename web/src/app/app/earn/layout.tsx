import type { ReactNode } from "react";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/app/earn", "Earnings", "Claim the swap fees your noUSD has earned, in stables, and keep holding.", { index: false });

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
