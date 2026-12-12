import type { ReactNode } from "react";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/governance", "Governance", "noUSD parameters, the hard cap on each in code, and the 48 h timelock queue for changes that loosen them.");

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
