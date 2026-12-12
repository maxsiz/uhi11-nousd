import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { pageMeta } from "@/lib/seo";

// Wallet screens: their content depends on the connected account, so they stay out of the index (the
// landing, Reserves and Governance carry the public content). Links are still followed.
export const metadata = pageMeta("/app", "Portfolio", "Your noUSD balance, unclaimed earnings and activity, read from the contracts.", { index: false });

export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
