// Screens' views of the chain history (`useHistory`): the account's activity, its open redeem requests, and
// the protocol's last sync and holder APR. Pure, so the tests check them without a network.

import type { ActivityItem, PendingRedeem, Sym } from "../data/types";
import { fmt, shortAddr } from "../format";
import type { History } from "./useHistory";

const ZERO = "0x0000000000000000000000000000000000000000";
const DAY = 86_400;

export interface HistCtx {
  account?: string;
  manager: string;
  explorer: string; // https://etherscan.io
  sym: (token: string) => Sym | undefined;
  decimals: (token: string) => number;
  poolName: (id: string) => string | undefined;
}

const lc = (v: unknown) => String(v ?? "").toLowerCase();
const n18 = (v: unknown) => Number(v as bigint) / 1e18;

export function timeLabel(sec: number | undefined): string {
  if (sec === undefined) return "";
  const d = new Date(sec * 1000);
  const mon = d.toLocaleString("en-US", { month: "short" });
  return `${mon} ${d.getDate()} · ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** The account's mints, redeems, claims, requests and transfers, newest first. */
export function activityOf(h: History, c: HistCtx): ActivityItem[] {
  const a = lc(c.account);
  if (!a) return [];
  const man = lc(c.manager);
  const out: ActivityItem[] = [];
  for (const e of h.events) {
    const g = e.args;
    const base = { time: timeLabel(h.times[e.block.toString()]), tx: shortAddr(e.tx), url: `${c.explorer}/tx/${e.tx}` };
    if (e.name === "Minted" && (lc(g.minter) === a || lc(g.to) === a)) {
      const token = lc(g.token);
      const amtIn = Number(g.amountIn as bigint) / 10 ** c.decimals(token);
      const pool = c.poolName(lc(g.addPool));
      out.push({ ...base, type: "Mint", detail: `${fmt(amtIn)} ${c.sym(token) ?? "tokens"}${pool ? ` in ${pool}` : ""}`, amt: lc(g.to) === a ? `+${fmt(n18(g.out))}` : fmt(n18(g.out)) });
    } else if (e.name === "Burned" && (lc(g.owner) === a || lc(g.to) === a)) {
      const mine = lc(g.owner) === a;
      out.push({ ...base, type: "Redeem", detail: mine ? `Basket to ${shortAddr(String(g.to))}` : `Basket from ${shortAddr(String(g.owner))}`, amt: mine ? `−${fmt(n18(g.x))}` : fmt(n18(g.x)) });
    } else if (e.name === "Claimed" && (lc(g.holder) === a || lc(g.to) === a)) {
      out.push({ ...base, type: "Claim", detail: `Earnings to ${lc(g.to) === a ? "my wallet" : shortAddr(String(g.to))}`, amt: fmt(n18(g.value)) });
    } else if (e.name === "BurnRequested" && lc(g.owner) === a) {
      out.push({ ...base, type: "Redeem", detail: `Requested · basket to ${shortAddr(String(g.to))}`, amt: `−${fmt(n18(g.x))}` });
    } else if (e.name === "Transfer") {
      const from = lc(g.from);
      const to = lc(g.to);
      // Mint, burn and escrow moves are shown by their own events above.
      if (from === ZERO || to === ZERO || from === man || to === man) continue;
      if (from === a) out.push({ ...base, type: "Transfer", detail: `Sent to ${shortAddr(String(g.to))}`, amt: `−${fmt(n18(g.value))}` });
      else if (to === a) out.push({ ...base, type: "Transfer", detail: `Received from ${shortAddr(String(g.from))}`, amt: `+${fmt(n18(g.value))}` });
    }
  }
  return out.reverse();
}

/** The account's delayed redeems not yet executed or cancelled. */
export function pendingOf(h: History, account?: string): PendingRedeem[] {
  const a = lc(account);
  if (!a) return [];
  const done = new Set(h.events.filter((e) => e.name === "BurnExecuted" || e.name === "BurnCancelled").map((e) => String(e.args.id)));
  return h.events
    .filter((e) => e.name === "BurnRequested" && lc(e.args.owner) === a && !done.has(String(e.args.id)))
    .map((e) => ({ id: Number(e.args.id as bigint), amt: n18(e.args.x), readyAt: Number(e.args.readyAt as bigint) * 1000, to: shortAddr(String(e.args.to)) }));
}

export interface SyncStats {
  lastSyncAgo: number;
  apr7: number;
  apr30: number;
  /** Fees booked to holders (Σ Distributed.distributed) and to the protocol (Σ Synced.cut), 18 decimals. */
  toHolders: bigint;
  toProtocol: bigint;
  /** Unix seconds the sums start at when the history doesn't reach the deployment; NaN when they cover it all. */
  earnedSince: number;
}

/**
 * Seconds since the last Synced event, the holder APR over 7 and 30 days from the accumulator
 * (`Distributed.accPerShare`: value-wei earned per noUSD, so Δ / 1e18 is the period's yield), and what the
 * positions earned in all. An APR needs at least a day of history for 7 d and a week for 30 d, else NaN.
 * Each sync books `fees + old carry` as `distributed + cut + new carry`, so the two sums are the fees
 * earned less the last carry (a few wei).
 */
export function syncStats(h: History): SyncStats {
  const t = (b: bigint) => h.times[b.toString()];
  const syncs = h.events.filter((e) => e.name === "Synced" && t(e.block) !== undefined);
  const lastSyncAgo = syncs.length ? h.headTime - t(syncs[syncs.length - 1].block)! : NaN;
  const points = h.events.filter((e) => e.name === "Distributed" && t(e.block) !== undefined).map((e) => ({ t: t(e.block)!, acc: e.args.accPerShare as bigint }));
  const start = t(h.from);
  const apr = (days: number, minDays: number) => {
    if (start === undefined) return NaN;
    const cutoff = h.headTime - days * DAY;
    // Before the first distribution the accumulator is 0 — known only when the scan reaches the deployment.
    let accCut: bigint | undefined = h.truncated ? undefined : 0n;
    for (const p of points) if (p.t <= cutoff) accCut = p.acc;
    if (accCut === undefined) accCut = points[0]?.acc;
    const accNow = points.length ? points[points.length - 1].acc : 0n;
    const elapsed = h.headTime - Math.max(cutoff, start);
    if (accCut === undefined || elapsed < minDays * DAY) return NaN;
    return (Number(accNow - accCut) / 1e18) * ((365 * DAY) / elapsed) * 100;
  };
  let toHolders = 0n;
  let toProtocol = 0n;
  for (const e of h.events) {
    if (e.name === "Distributed") toHolders += (e.args.distributed as bigint) ?? 0n;
    else if (e.name === "Synced") toProtocol += (e.args.cut as bigint) ?? 0n;
  }
  const earnedSince = h.truncated ? (start ?? NaN) : NaN;
  return { lastSyncAgo, apr7: apr(7, 1), apr30: apr(30, 7), toHolders, toProtocol, earnedSince };
}

