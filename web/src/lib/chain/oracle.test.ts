import { afterEach, describe, expect, it, vi } from "vitest";
import { activityOf } from "./historyViews";
import { fetchOracleHistory } from "./oracle";

const ME = "0xb72993ebb94dc20e4140afc99a4bc5e42d3d93b2";
// Shapes as apiservice task 020 implemented them (MR 113).
const history = {
  chain_id: 1,
  address: ME,
  indexed_to_block: 26536546,
  items: [
    {
      type: "Minted",
      txhash: "0x9b6e90df6f27d6979456bae1e36c1817f62b4dc1b2275bc70a76fba63efe21cb",
      logindex: 376,
      block_number: 26536479,
      time: 1796160951,
      contract: "0x2e5d64192a86ebaf1bd877e76e73bbe31b779c1f",
      actor: ME,
      to: ME,
      counterparty: ME,
      request_id: null,
      token: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
      amounts: { amountIn: "20000000", value: "19999396793676709904", fee: "0", out: "19999396793676709904" },
      args: { addPool: "0x56fc29b86900aa0afa6e20b020429bffba1105cfb45070492c67529b46eb48c1", swapPool: "0x56fc29b86900aa0afa6e20b020429bffba1105cfb45070492c67529b46eb48c1" },
    },
  ],
};
const syncs = {
  chain_id: 1,
  indexed_to_block: 26536550,
  items: [
    { time: 1796160747, block_number: 26536462, txhash: "0x3e4b8406f27305c49aa36211dc1d063446b3b064363364ec3042f14084e02cf9", logindex: 322, manager: "0x2e5d64192a86ebaf1bd877e76e73bbe31b779c1f", token: "0x67272f71f1e2cc56e7b7f3205bd91fe6fbace3c0", value: "130169386438", cut: "0", distributed: "130169386434", accPerShare: "21704363833" },
  ],
};

afterEach(() => vi.unstubAllGlobals());

describe("oracle history", () => {
  it("maps the API onto log-shaped events the views read", async () => {
    const fetchMock = vi.fn(async (url: string) => new Response(JSON.stringify(url.includes("/syncs") ? syncs : history)));
    vi.stubGlobal("fetch", fetchMock);
    const o = await fetchOracleHistory(1, ME);
    expect(o.indexedTo).toBe(26536546n); // the lower of the two endpoints
    expect(o.events.map((e) => e.name)).toEqual(["Synced", "Distributed", "Minted"]);
    expect(o.times["26536479"]).toBe(1796160951);
    const a = activityOf({ from: 1n, to: o.indexedTo, truncated: false, headTime: 0, source: "oracle", events: o.events, times: o.times }, {
      account: ME,
      manager: "0x2e5d64192a86ebaf1bd877e76e73bbe31b779c1f",
      explorer: "https://etherscan.io",
      sym: () => "USDC",
      decimals: () => 6,
      poolName: () => "USDe / USDC",
    });
    expect(a).toHaveLength(1);
    expect(a[0].detail).toBe("20.00 USDC in USDe / USDC");
    expect(a[0].amt).toBe("+20.00");
    expect(fetchMock.mock.calls[1][0]).toContain(`/v2/nousd/1/account/${ME}/history?page=1&size=100`);
  });

  it("throws on a chain the oracle doesn't index, so the logs are used", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ detail: "Chain 42161 carries no noUSD history" }), { status: 400 })));
    await expect(fetchOracleHistory(42161, ME)).rejects.toThrow("oracle 400");
  });
});
