/**
 * Funnel events for Google Tag Manager → GA4. The container (NEXT_PUBLIC_GTM_ID) maps each event name to a
 * GA4 event tag; names and params here must match the container's spec. Only live mode reports: demo mode
 * simulates transactions, so it would count fake mints. No addresses, hashes or other identifiers are sent.
 */
import { IS_DEMO } from "./wagmi";

export const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID ?? "";

export type AnalyticsEvent =
  | { event: "wallet_connect"; connector: string; chain_id: number }
  | { event: "mint"; chain_id: number; token: string; amount: number }
  | { event: "redeem"; chain_id: number; kind: "instant" | "queued" | "executed"; amount?: number }
  | { event: "claim"; chain_id: number };

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
  }
}

/** Pushes one event to the dataLayer. Never throws: analytics must not break a transaction flow. */
export function track(e: AnalyticsEvent): void {
  if (IS_DEMO || !GTM_ID || typeof window === "undefined") return;
  try {
    (window.dataLayer ??= []).push({ ...e });
  } catch {
    // ignore
  }
}

/** A token amount for reporting: a plain number, rounded to cents (stables are counted at par). */
export function amountOf(raw: bigint, decimals: number): number {
  if (raw <= 0n) return 0;
  const cents = (raw * 100n) / 10n ** BigInt(decimals);
  return Number(cents) / 100;
}
