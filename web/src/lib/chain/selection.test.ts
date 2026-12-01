import { describe, expect, it } from "vitest";
import type { Address, Hex } from "viem";
import { selectPool, type SelectionPool } from "./selection";

const A = "0x00000000000000000000000000000000000000aa" as Address; // USDC-like
const B = "0x00000000000000000000000000000000000000bb" as Address; // USDT-like
const C = "0x00000000000000000000000000000000000000cc" as Address; // DAI-like
const Q96 = 1n << 96n;

function pool(id: string, over: Partial<SelectionPool> = {}): SelectionPool {
  return {
    id: id.padEnd(66, "0") as Hex,
    status: 1,
    currency0: A,
    currency1: B,
    fee: 10,
    weight: 1,
    maxShareBps: 3000,
    lo: -100,
    hi: 100,
    sqrtPrice: Q96,
    tick: 0,
    lPool: 10n ** 18n,
    lOurs: 0n,
    older: { t: 0n, fg0: 0n, fg1: 0n },
    fg0: 0n,
    fg1: 0n,
    scale0: 10n ** 12n,
    scale1: 10n ** 12n,
    ...over,
  };
}

describe("pool selection (PoolSelection.select)", () => {
  it("without fee history picks the lower index among candidates", () => {
    const s = selectPool([pool("0x01", { currency1: C }), pool("0x02")], B, 10n ** 6n, 1000n);
    expect(s.addId?.startsWith("0x02")).toBe(true); // 0x01 has no B
    const t = selectPool([pool("0x01"), pool("0x02")], B, 10n ** 6n, 1000n);
    expect(t.addId?.startsWith("0x01")).toBe(true);
  });

  it("prefers the pool that earned more fees per liquidity", () => {
    const older = { t: 100n, fg0: 0n, fg1: 0n };
    const s = selectPool([pool("0x01", { older, fg0: 10n ** 30n }), pool("0x02", { older, fg0: 5n * 10n ** 30n })], A, 10n ** 6n, 1000n);
    expect(s.addId?.startsWith("0x02")).toBe(true);
  });

  it("explains why a pool is not a candidate", () => {
    const pools = [pool("0x01", { status: 2 }), pool("0x02", { tick: 200 }), pool("0x03", { lOurs: 4n * 10n ** 17n }), pool("0x04", { currency1: C })];
    const s = selectPool(pools, B, 10n ** 6n, 1000n);
    expect(s.addId).toBeUndefined();
    expect([...s.verdicts.values()].map((v) => (v.ok ? "ok" : v.reason))).toEqual(["not active", "out of range", "at share cap", "no such token"]);
  });

  it("swaps in the cheapest active pool of the same pair", () => {
    const s = selectPool([pool("0x01", { fee: 10 }), pool("0x02", { fee: 5, tick: 500 })], A, 10n ** 6n, 1000n);
    expect(s.addId?.startsWith("0x01")).toBe(true);
    expect(s.swapId?.startsWith("0x02")).toBe(true); // out of range for adding, still the cheaper swap
  });
});
