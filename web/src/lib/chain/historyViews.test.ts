import { describe, expect, it } from "vitest";
import type { Hash } from "viem";
import { activityOf, pendingOf, syncStats } from "./historyViews";
import type { HistEvent, History } from "./useHistory";

const ME = "0xB72993EbB94dc20E4140AFc99A4BC5E42D3d93B2";
const MAN = "0x2e5D64192A86eBAf1bD877E76E73BBE31b779c1f";
const USDT = "0xdac17f958d2ee523a2206206994597c13d831ec7";
const E18 = 10n ** 18n;
let li = 0;
const ev = (name: string, block: number, args: Record<string, unknown>): HistEvent => ({
  name,
  args,
  address: MAN,
  block: BigInt(block),
  logIndex: li++,
  tx: `0x${String(block).padStart(64, "0")}` as Hash,
});

const ctx = { account: ME, manager: MAN, explorer: "https://etherscan.io", sym: () => "USDT" as const, decimals: () => 6, poolName: () => "DAI / USDT" };

describe("history views", () => {
  it("lists the account's mints, sends and claims, newest first, without mint/escrow transfers", () => {
    const h: History = {
      from: 1n, to: 10n, truncated: false, source: "logs", headTime: 1000, times: { "2": 100, "3": 200 },
      events: [
        ev("Minted", 2, { minter: ME, to: ME, token: USDT, amountIn: 6_000_000n, out: 6n * E18, addPool: "0xab" }),
        ev("Transfer", 2, { from: "0x0000000000000000000000000000000000000000", to: ME, value: 6n * E18 }),
        ev("Transfer", 3, { from: ME, to: "0x3E1a00000000000000000000000000000000077F0", value: 2n * E18 }),
        ev("Claimed", 3, { holder: ME, to: ME, value: E18 / 10n }),
        ev("Minted", 3, { minter: "0x1111111111111111111111111111111111111111", to: "0x1111111111111111111111111111111111111111", token: USDT, amountIn: 1n, out: 1n, addPool: "0xab" }),
      ],
    };
    const a = activityOf(h, ctx);
    expect(a.map((x) => x.type)).toEqual(["Claim", "Transfer", "Mint"]);
    expect(a[2].detail).toBe("6.00 USDT in DAI / USDT");
    expect(a[2].amt).toBe("+6.00");
    expect(a[1].amt).toBe("−2.00");
    expect(a[2].url).toContain("https://etherscan.io/tx/0x");
  });

  it("keeps only open redeem requests of the account", () => {
    const h: History = {
      from: 1n, to: 10n, truncated: false, source: "logs", headTime: 0, times: {},
      events: [
        ev("BurnRequested", 2, { id: 0n, owner: ME, to: ME, x: E18, readyAt: 50n }),
        ev("BurnRequested", 2, { id: 1n, owner: ME, to: ME, x: 2n * E18, readyAt: 60n }),
        ev("BurnExecuted", 3, { id: 0n }),
      ],
    };
    expect(pendingOf(h, ME).map((p) => [p.id, p.amt, p.readyAt])).toEqual([[1, 2, 60_000]]);
  });

  it("annualizes the accumulator and needs enough history", () => {
    const day = 86_400;
    const h: History = {
      from: 1n, to: 10n, truncated: false, source: "logs", headTime: 10 * day, times: { "1": 0, "5": 9 * day },
      // 0.001 noUSD earned per noUSD in the last 7 days (the whole growth happened inside them)
      events: [ev("Synced", 5, { value: 1n, cut: 0n }), ev("Distributed", 5, { value: 1n, distributed: 1n, accPerShare: E18 / 1000n })],
    };
    const s = syncStats(h);
    expect(s.lastSyncAgo).toBe(day);
    expect(s.apr7).toBeCloseTo(0.001 * (365 / 7) * 100, 6);
    expect(s.apr30).toBeCloseTo(0.001 * (365 / 10) * 100, 6);
    expect(s.toHolders).toBe(1n);
    expect(s.toProtocol).toBe(0n);
    expect(s.earnedSince).toBeNaN();
    expect(syncStats({ ...h, headTime: 3600, times: { "1": 0, "5": 1800 } }).apr7).toBeNaN();
  });
});
