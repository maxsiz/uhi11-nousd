// The manager's pool choice on mint (PoolSelection.select, spec §8), ported one to one so the app shows
// where a deposit will go before it is sent: among Active pools holding the deposit token, in range and
// under their share cap, the best `feeYield × L_pool / (L_pool + L_ours + L_new) × weight`, ties to the
// lower index; the swap pool is the cheapest Active pool of the same pair.

import type { Address, Hex } from "viem";
import { sqrtPriceAtTick } from "./v4math";

const Q96 = 1n << 96n;
const MOD = 1n << 256n;

export interface SelectionPool {
  id: Hex;
  status: number; // 1 Active, 2 WithdrawOnly
  currency0: Address;
  currency1: Address;
  fee: number;
  weight: number;
  maxShareBps: number;
  /** The position's range once created, else the registry preset (as `_snapshot`). */
  lo: number;
  hi: number;
  sqrtPrice: bigint;
  tick: number;
  lPool: bigint;
  lOurs: bigint;
  older: { t: bigint; fg0: bigint; fg1: bigint };
  fg0: bigint; // pool's feeGrowthGlobal0 now
  fg1: bigint;
  scale0: bigint; // 10^(18 - decimals)
  scale1: bigint;
}

export type Verdict =
  | { ok: true; score: bigint }
  | { ok: false; reason: "not active" | "no such token" | "out of range" | "at share cap" };

export interface Selection {
  addId?: Hex;
  swapId?: Hex;
  verdicts: Map<Hex, Verdict>;
}

function liquidityForAmount0(sa: bigint, sb: bigint, amount: bigint): bigint {
  if (sa > sb) [sa, sb] = [sb, sa];
  if (sb === sa) return 0n;
  return (amount * ((sa * sb) / Q96)) / (sb - sa);
}

function liquidityForAmount1(sa: bigint, sb: bigint, amount: bigint): bigint {
  if (sa > sb) [sa, sb] = [sb, sa];
  if (sb === sa) return 0n;
  return (amount * Q96) / (sb - sa);
}

/** Fee growth per unit of liquidity per second since the older point, both tokens at par (`_yield`). */
function feeYield(p: SelectionPool, now: bigint): bigint {
  const t0 = p.older.t;
  if (t0 === 0n || now <= t0) return 0n;
  // Solidity `unchecked`: growth deltas and the sum wrap modulo 2^256.
  const d0 = (((p.fg0 - p.older.fg0) % MOD) + MOD) % MOD;
  const d1 = (((p.fg1 - p.older.fg1) % MOD) + MOD) % MOD;
  return ((d0 * p.scale0 + d1 * p.scale1) % MOD) / (now - t0);
}

export function selectPool(pools: SelectionPool[], token: Address, amount: bigint, now: bigint): Selection {
  const t = token.toLowerCase();
  const verdicts = new Map<Hex, Verdict>();
  let best: { id: Hex; score: bigint } | undefined;
  for (const p of pools) {
    let v: Verdict;
    const tIs0 = p.currency0.toLowerCase() === t;
    if (p.status !== 1) v = { ok: false, reason: "not active" };
    else if (!tIs0 && p.currency1.toLowerCase() !== t) v = { ok: false, reason: "no such token" };
    else if (!(p.tick >= p.lo && p.tick < p.hi)) v = { ok: false, reason: "out of range" };
    else if (p.lOurs * 10_000n >= p.lPool * BigInt(p.maxShareBps)) v = { ok: false, reason: "at share cap" };
    else {
      const lNew = tIs0
        ? liquidityForAmount0(p.sqrtPrice, sqrtPriceAtTick(p.hi), amount)
        : liquidityForAmount1(sqrtPriceAtTick(p.lo), p.sqrtPrice, amount);
      const denom = p.lPool + p.lOurs + lNew;
      const score = denom === 0n ? 0n : ((feeYield(p, now) * p.lPool) / denom) * BigInt(p.weight);
      v = { ok: true, score };
      if (!best || score > best.score) best = { id: p.id, score };
    }
    verdicts.set(p.id, v);
  }
  if (!best) return { verdicts };
  const add = pools.find((p) => p.id === best.id)!;
  let swap = add;
  for (const p of pools) {
    if (p.status === 1 && p.currency0.toLowerCase() === add.currency0.toLowerCase() && p.currency1.toLowerCase() === add.currency1.toLowerCase() && p.fee < swap.fee) swap = p;
  }
  return { addId: add.id, swapId: swap.id, verdicts };
}
