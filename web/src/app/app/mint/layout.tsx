import type { ReactNode } from "react";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta("/app/mint", "Mint", "Deposit an allowed stable and receive noUSD for the value it adds. The pool the contract will pick is shown before you sign.", { index: false });

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
