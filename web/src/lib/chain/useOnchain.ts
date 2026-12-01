"use client";

import { erc20Abi, type Abi, type Address, type Hex } from "viem";
import { useBlock, useReadContracts } from "wagmi";
import type { ChainKey, LiveChain, PoolView, Sym } from "../data/types";
import { CHAIN_CONFIG, type ChainConfig } from "./config";
import { noUSDAbi, noUSDPositionManagerAbi, noUSDRegistryAbi } from "./generated";
import { stateViewAbi, priceOracleAbi } from "./extraAbi";
import type { SelectionPool } from "./selection";
import { amountsForLiquidity } from "./v4math";

// Reads one chain's noUSD deployment and the connected account into the read model the screens render
// (`LiveChain`), plus the raw bigints the transactions need. Everything is valued at par, 18 decimals.

const E18 = 10n ** 18n;
const REFRESH_MS = 30_000;

export interface TokenInfo {
  sym: Sym;
  address: Address;
  decimals: number;
  mintable: boolean;
  balance: bigint; // the account's wallet balance
  allowance: bigint; // the account's allowance to the manager
}

export interface RegistryParams {
  burnDelay: number;
  mintFeeBps: number;
  protocolFeeBps: number;
  depegBps: number;
  maxPoolShareBps: number;
  selectionWindow: number;
  mintPaused: boolean;
  supplyCap: bigint;
  oracle: Address;
  treasury: Address;
}

export interface PoolKeyT {
  currency0: Address;
  currency1: Address;
  fee: number;
  tickSpacing: number;
  hooks: Address;
}

export interface Onchain {
  chain: LiveChain;
  ready: boolean;
  error: boolean;
  burnDelay: number; // seconds
  mintFeeBps: number;
  mintPaused: boolean;
  /** Registry parameters as read; undefined until loaded. */
  params?: RegistryParams;
  owner: Address | undefined;
  registry: Address | undefined;
  denominator: bigint; // D: liabilities + carry
  backing18: bigint;
  tokens: TokenInfo[];
  account: { balance: bigint; accrued: bigint; excluded: boolean };
  /** Inputs of the manager's pool choice on mint (`chain/selection.ts`), and the chain's latest block time. */
  selection: { pools: SelectionPool[]; now: bigint };
  refetch: () => void;
}

/** Display value of an 18-decimals amount; only for rendering, never for transaction arguments. */
export const num18 = (v: bigint) => Number(v) / 1e18;

const toNum = (v: bigint, decimals: number) => Number(v) / 10 ** decimals;

type R<T> = { status: "success"; result: T } | { status: "failure"; error: Error };
const ok = <T,>(r: unknown): T | undefined => ((r as R<T> | undefined)?.status === "success" ? (r as { result: T }).result : undefined);

function empty(cfg: ChainConfig): LiveChain {
  return {
    key: cfg.key,
    chainId: cfg.chainId,
    name: cfg.name,
    live: !!cfg.deployment,
    glyph: cfg.glyph,
    sync: "on every mint, redeem and claim",
    periodMs: NaN,
    lastSyncAgoMs: NaN,
    supply: 0,
    backing: 0,
    unclaimed: 0,
    treasury: 0,
    apr7: NaN,
    apr30: NaN,
    cap: 0,
    token: cfg.deployment?.token ?? "",
    mintable: [],
    closed: [],
    poolOf: {},
    pools: [],
    idle: [],
    basket: [],
    held: 0,
    unc: 0,
    since: "",
    bal: {},
  };
}

const pct = (pips: number) => `${(pips / 1e4).toFixed(4)} %`;
const price = (ticks: number) => Math.pow(1.0001, ticks);
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

export function useOnchain(key: ChainKey, account: Address | undefined, enabled: boolean): Onchain {
  const cfg = CHAIN_CONFIG[key];
  const d = cfg.deployment;
  const chainId = cfg.chainId as 1;
  const on = enabled && !!d;
  const query = { enabled: on, refetchInterval: REFRESH_MS };

  // ABIs widened to `Abi`: the results are narrowed by hand below, and full inference over dynamic
  // multicall lists is too deep for the compiler.
  const reg = { address: d?.registry as Address, abi: noUSDRegistryAbi as Abi, chainId };
  const man = { address: d?.manager as Address, abi: noUSDPositionManagerAbi as Abi, chainId };
  const tok = { address: d?.token as Address, abi: noUSDAbi as Abi, chainId };
  const erc = erc20Abi as Abi;

  // Stage 1: parameters, pool and currency lists, supply side.
  const s1 = useReadContracts({
    contracts: [
      { ...reg, functionName: "params" },
      { ...reg, functionName: "poolIds" },
      { ...reg, functionName: "owner" },
      { ...man, functionName: "currencies" },
      { ...man, functionName: "carry" },
      { ...tok, functionName: "totalSupply" },
      { ...tok, functionName: "totalUnclaimed" },
      { ...tok, functionName: "treasuryAccrued" },
      { ...tok, functionName: "liabilities" },
    ],
    query,
  });
  const r1 = s1.data ?? [];
  const params = ok<RegistryParams>(r1[0]);
  const ids = (ok<readonly Hex[]>(r1[1]) ?? []) as Hex[];
  const owner = ok<Address>(r1[2]);
  const currencies = (ok<readonly Address[]>(r1[3]) ?? []) as Address[];
  const carry = ok<bigint>(r1[4]) ?? 0n;
  const supply = ok<bigint>(r1[5]) ?? 0n;
  const unclaimed = ok<bigint>(r1[6]) ?? 0n;
  const treasury = ok<bigint>(r1[7]) ?? 0n;
  const liabilities = ok<bigint>(r1[8]) ?? 0n;

  // Every stable the registry knows: the manager's currencies plus the pools' (a fresh deployment has no
  // currencies until its first mint).
  const sv = { address: cfg.stateView, abi: stateViewAbi as Abi, chainId };
  const s2 = useReadContracts({
    contracts: ids.flatMap((id) => [
      { ...reg, functionName: "pool", args: [id] },
      { ...man, functionName: "positionLiquidity", args: [id] },
      { ...sv, functionName: "getSlot0", args: [id] },
      { ...sv, functionName: "getLiquidity", args: [id] },
      { ...man, functionName: "positions", args: [id] },
      { ...man, functionName: "obs", args: [id] },
      { ...sv, functionName: "getFeeGrowthGlobals", args: [id] },
    ]),
    query: { ...query, enabled: on && ids.length > 0 },
  });
  const r2 = s2.data ?? [];
  const N2 = 7;
  const pools = ids.map((id, i) => {
    const at = (k: number) => r2[N2 * i + k];
    const cfgP = ok<{ key: PoolKeyT; tickLower: number; tickUpper: number; maxShareBps: number; weight: number; status: number }>(at(0));
    const liq = ok<bigint>(at(1)) ?? 0n;
    const slot0 = ok<readonly [bigint, number, number, number]>(at(2));
    const poolLiq = ok<bigint>(at(3)) ?? 0n;
    const pos = ok<readonly [number, number, ...unknown[]]>(at(4));
    const ob = ok<readonly [{ t: bigint; fg0: bigint; fg1: bigint }, unknown]>(at(5));
    const fg = ok<readonly [bigint, bigint]>(at(6));
    // A created position keeps its own range (applyRange may have moved it off the registry preset).
    const created = !!pos && pos[0] !== pos[1];
    const lo = created ? pos[0] : (cfgP?.tickLower ?? 0);
    const hi = created ? pos[1] : (cfgP?.tickUpper ?? 0);
    return { id, cfg: cfgP, liq, sqrtPrice: slot0?.[0] ?? 0n, tick: slot0?.[1] ?? 0, poolLiq, lo, hi, older: ob?.[0], fg };
  });

  const allCurrencies = [...new Set([...currencies, ...pools.flatMap((p) => (p.cfg ? [p.cfg.key.currency0, p.cfg.key.currency1] : []))].map((a) => a.toLowerCase() as Address))];

  // Stage 3: per currency (registry config, idle) and per pool (par tick, price guard).
  const oracle = { address: params?.oracle as Address, abi: priceOracleAbi as Abi, chainId };
  const s3 = useReadContracts({
    contracts: [
      ...allCurrencies.flatMap((c) => [
        { ...reg, functionName: "tokens", args: [c] },
        { ...man, functionName: "idle", args: [c] },
      ]),
      ...pools.flatMap((p) =>
        p.cfg
          ? [
              { ...reg, functionName: "parTick", args: [p.cfg.key] },
              { ...oracle, functionName: "check", args: [p.cfg.key, false, 0n, 0n] },
            ]
          : [],
      ),
    ],
    query: { ...query, enabled: on && allCurrencies.length > 0 && !!params },
  });
  const r3 = s3.data ?? [];
  const cur = allCurrencies.map((address, i) => {
    const tc = ok<{ admitted: boolean; mintable: boolean; decimals: number }>(r3[2 * i]);
    return { address, sym: cfg.syms[address], decimals: tc?.decimals ?? 18, mintable: !!tc?.mintable, idle: ok<bigint>(r3[2 * i + 1]) ?? 0n };
  });
  const base3 = 2 * allCurrencies.length;
  let k3 = 0;
  const guards = pools.map((p) => {
    if (!p.cfg) return { par: 0, guard: "Unknown" };
    const par = ok<number>(r3[base3 + 2 * k3]) ?? 0;
    const chk = r3[base3 + 2 * k3 + 1] as R<boolean> | undefined;
    k3++;
    const guard = !chk ? "Unknown" : chk.status === "failure" ? "Off par" : chk.result ? "Vouched" : "No fresh price";
    return { par, guard };
  });

  // Account: noUSD position and wallet stables.
  const s4 = useReadContracts({
    contracts: account
      ? [
          { ...tok, functionName: "balanceOf", args: [account] },
          { ...tok, functionName: "pendingAccrued", args: [account] },
          { ...tok, functionName: "isExcluded", args: [account] },
          ...cur.flatMap((c) => [
            { address: c.address, abi: erc, chainId, functionName: "balanceOf", args: [account] },
            { address: c.address, abi: erc, chainId, functionName: "allowance", args: [account, d?.manager as Address] },
          ]),
        ]
      : [],
    query: { ...query, enabled: on && !!account && cur.length > 0 },
  });
  const r4 = s4.data ?? [];
  const accBal = ok<bigint>(r4[0]) ?? 0n;
  const accrued = ok<bigint>(r4[1]) ?? 0n;
  const excluded = ok<boolean>(r4[2]) ?? false;

  const scale = (c: { decimals: number }) => 10n ** BigInt(18 - c.decimals);
  const curOf = (a: Address) => cur.find((c) => c.address === a.toLowerCase());

  // Position amounts per currency, 18 decimals.
  const held18 = new Map<string, bigint>();
  const add = (a: string, v: bigint) => held18.set(a, (held18.get(a) ?? 0n) + v);
  const poolViews: PoolView[] = [];
  pools.forEach((p, i) => {
    if (!p.cfg) return;
    const { key: pk, maxShareBps, status } = p.cfg;
    const [tickLower, tickUpper] = [p.lo, p.hi];
    const c0 = curOf(pk.currency0);
    const c1 = curOf(pk.currency1);
    const [a0, a1] = p.liq > 0n && p.sqrtPrice > 0n ? amountsForLiquidity(p.sqrtPrice, tickLower, tickUpper, p.liq) : [0n, 0n];
    const v0 = c0 ? a0 * scale(c0) : 0n;
    const v1 = c1 ? a1 * scale(c1) : 0n;
    add(pk.currency0.toLowerCase(), v0);
    add(pk.currency1.toLowerCase(), v1);
    const s0 = c0?.sym ?? ("USDC" as Sym);
    const s1 = c1?.sym ?? ("USDT" as Sym);
    const { par, guard } = guards[i];
    const inRange = p.liq > 0n && p.tick >= tickLower && p.tick < tickUpper;
    const dev = (price(p.tick - par) - 1) * 1e4;
    poolViews.push({
      pair: [s0, s1],
      fee: pct(pk.fee),
      status: status === 1 ? "Active" : "Withdraw only",
      tvl: "—",
      apr: 0,
      share: p.poolLiq > 0n ? (Number(p.liq) / Number(p.poolLiq)) * 100 : 0,
      cap: maxShareBps / 100,
      pos: num18(v0 + v1),
      inRange,
      bp: `${dev >= 0 ? "+" : "−"}${Math.abs(dev).toFixed(1)} bp`,
      tick: signed(p.tick - par),
      range: p.liq > 0n ? `${price(tickLower - par).toFixed(4)} – ${price(tickUpper - par).toFixed(4)}` : "no position",
      ticks: `${signed(tickLower - par)} → ${signed(tickUpper - par)}`,
      guard,
      compound: "—",
      id: p.id,
      comp: { [s0]: num18(v0), [s1]: num18(v1) },
    });
  });

  const idle18 = cur.map((c) => [c, c.idle * scale(c)] as const);
  for (const [c, v] of idle18) add(c.address, v);
  const backing18 = [...held18.values()].reduce((a, b) => a + b, 0n);
  const D = liabilities + carry;

  const tokens: TokenInfo[] = cur
    .filter((c) => c.sym)
    .map((c) => ({
      sym: c.sym,
      address: c.address,
      decimals: c.decimals,
      mintable: c.mintable,
      balance: ok<bigint>(r4[3 + 2 * cur.indexOf(c)]) ?? 0n,
      allowance: ok<bigint>(r4[4 + 2 * cur.indexOf(c)]) ?? 0n,
    }));

  const chain = empty(cfg);
  if (on && params) {
    const activeVouched = (s: Sym) => poolViews.some((p) => p.status === "Active" && p.pair.includes(s) && p.guard === "Vouched");
    const mintable = tokens.filter((t) => t.mintable).map((t) => t.sym);
    Object.assign(chain, {
      supply: num18(supply),
      backing: num18(backing18),
      unclaimed: num18(unclaimed),
      treasury: num18(treasury),
      cap: num18(params.supplyCap),
      mintable,
      closed: mintable.filter((s) => !activeVouched(s)),
      poolOf: Object.fromEntries(mintable.map((s) => [s, Math.max(0, poolViews.findIndex((p) => p.status === "Active" && p.pair.includes(s)))])),
      pools: poolViews,
      // Dust under a cent stays in backing but is not listed.
      idle: idle18.filter(([c, v]) => c.sym && v >= 10n ** 16n).map(([c, v]) => [c.sym, num18(v)]),
      // One noUSD redeems D⁻¹ of everything: per token, its share of the backing.
      basket: D > 0n ? [...held18.entries()].filter(([a, v]) => v > 0n && cfg.syms[a]).map(([a, v]) => [cfg.syms[a], Number((v * E18) / D) / 1e18]) : [],
      held: num18(accBal),
      unc: num18(accrued),
      bal: Object.fromEntries(tokens.map((t) => [t.sym, toNum(t.balance, t.decimals)])),
    });
  }

  const block = useBlock({ chainId, query: { enabled: on, refetchInterval: REFRESH_MS } });
  const selectionPools: SelectionPool[] = pools.flatMap((p) => {
    if (!p.cfg) return [];
    const c0 = curOf(p.cfg.key.currency0);
    const c1 = curOf(p.cfg.key.currency1);
    return [
      {
        id: p.id,
        status: p.cfg.status,
        currency0: p.cfg.key.currency0,
        currency1: p.cfg.key.currency1,
        fee: p.cfg.key.fee,
        weight: p.cfg.weight,
        maxShareBps: p.cfg.maxShareBps,
        lo: p.lo,
        hi: p.hi,
        sqrtPrice: p.sqrtPrice,
        tick: p.tick,
        lPool: p.poolLiq,
        lOurs: p.liq,
        older: p.older ?? { t: 0n, fg0: 0n, fg1: 0n },
        fg0: p.fg?.[0] ?? 0n,
        fg1: p.fg?.[1] ?? 0n,
        scale0: c0 ? scale(c0) : 1n,
        scale1: c1 ? scale(c1) : 1n,
      },
    ];
  });

  const all = [s1, s2, s3, s4];
  return {
    chain,
    ready: on && !!params && !s1.isLoading && !s2.isLoading && !s3.isLoading,
    error: all.some((s) => s.isError),
    burnDelay: params?.burnDelay ?? 0,
    mintFeeBps: params?.mintFeeBps ?? 0,
    mintPaused: params?.mintPaused ?? false,
    params,
    owner,
    registry: d?.registry,
    denominator: D,
    backing18,
    tokens,
    account: { balance: accBal, accrued, excluded },
    selection: { pools: selectionPools, now: block.data?.timestamp ?? 0n },
    refetch: () => all.forEach((s) => void s.refetch()),
  };
}
