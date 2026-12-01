"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { decodeEventLog, type Abi, type Address, type Hash, type Log } from "viem";
import { useConfig } from "wagmi";
import { getPublicClient } from "wagmi/actions";
import type { ChainKey } from "../data/types";
import { CHAIN_CONFIG } from "./config";
import { fetchOracleHistory } from "./oracle";
import { noUSDAbi, noUSDPositionManagerAbi } from "./generated";

// noUSD history. Recent blocks come straight from the chain: one eth_getLogs per 10k-block chunk over the
// manager and token addresses (the providers refuse wider ranges), decoded here and kept incrementally — each
// refetch scans only new blocks. When the deployment is older than that window (Arbitrum after a few days),
// the blocks before it come from the Envelop oracle (`oracle.ts`: grabber task 061, apiservice task 020); if
// the oracle doesn't index the chain yet, the window alone is shown and marked truncated.

const CHUNK = 10_000n;
const CONCURRENCY = 4;
const REFRESH_MS = 60_000;
/** Chunks scanned at most from the head back. Arbitrum makes ~4 blocks/s, so its window is the shortest. */
const MAX_CHUNKS: Partial<Record<ChainKey, number>> = { arb: 120 };
const DEFAULT_MAX_CHUNKS = 400;

const ABI = [...noUSDPositionManagerAbi, ...noUSDAbi] as unknown as Abi;

export interface HistEvent {
  name: string;
  args: Record<string, unknown>;
  address: Address;
  block: bigint;
  logIndex: number;
  tx: Hash;
}

export interface History {
  from: bigint; // first block scanned
  to: bigint; // last block scanned
  truncated: boolean; // the deployment is older than the scan window
  headTime: number; // unix seconds of block `to`
  source: "logs" | "oracle"; // where the blocks before the log window came from
  events: HistEvent[]; // ascending
  times: Record<string, number>; // block → unix seconds, for blocks we show or measure
}

function decode(logs: Log[]): HistEvent[] {
  const out: HistEvent[] = [];
  for (const l of logs) {
    try {
      const d = decodeEventLog({ abi: ABI, data: l.data, topics: l.topics });
      out.push({ name: String(d.eventName), args: (d.args ?? {}) as Record<string, unknown>, address: l.address, block: l.blockNumber!, logIndex: l.logIndex!, tx: l.transactionHash! });
    } catch {
      // an event outside the two ABIs: ignore
    }
  }
  return out;
}

/** Blocks whose time the screens need: the account's events, every Synced/Distributed, and the first block. */
function blocksToTime(h: History, account?: string): bigint[] {
  const a = account?.toLowerCase();
  const set = new Set<bigint>([h.from]);
  for (const e of h.events) {
    if (e.name === "Synced" || e.name === "Distributed") set.add(e.block);
    else if (a && Object.values(e.args).some((v) => typeof v === "string" && v.toLowerCase() === a)) set.add(e.block);
  }
  return [...set].filter((b) => h.times[b.toString()] === undefined);
}

async function pool<T>(items: T[], f: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, async () => {
    while (i < items.length) await f(items[i++]);
  }));
}

export function useHistory(key: ChainKey, account: Address | undefined, enabled: boolean) {
  const config = useConfig();
  const qc = useQueryClient();
  const cfg = CHAIN_CONFIG[key];
  const d = cfg.deployment;
  const qk = ["nousd-history", cfg.chainId, d?.manager];

  return useQuery({
    queryKey: [...qk, account?.toLowerCase()],
    enabled: enabled && !!d,
    refetchInterval: REFRESH_MS,
    staleTime: REFRESH_MS / 2,
    queryFn: async (): Promise<History> => {
      const client = getPublicClient(config, { chainId: cfg.chainId as 1 });
      if (!client || !d) throw new Error("no client");
      // Incremental: the previous result of this exact key (chain, account) is extended by new blocks only.
      const prev = qc.getQueryData<History>([...qk, account?.toLowerCase()]);
      const latest = await client.getBlock({ blockTag: "latest" });
      const head = latest.number;
      const deploy = BigInt(d.fromBlock);
      const floor = head - CHUNK * BigInt(MAX_CHUNKS[key] ?? DEFAULT_MAX_CHUNKS);
      let from = prev ? prev.from : deploy > floor ? deploy : floor;
      let start = prev ? prev.to + 1n : from;
      let base: HistEvent[] = prev?.events ?? [];
      let source: History["source"] = prev?.source ?? "logs";
      const times: Record<string, number> = { ...(prev?.times ?? {}) };
      // Older than the log window: the oracle fills [deploy, indexedTo], logs the rest.
      if (!prev && deploy < floor) {
        try {
          const o = await fetchOracleHistory(cfg.chainId, account);
          from = deploy;
          start = o.indexedTo + 1n > floor ? o.indexedTo + 1n : floor;
          if (start > o.indexedTo + 1n) from = floor; // the oracle lags behind the window: keep it honest
          base = o.events;
          Object.assign(times, o.times);
          source = "oracle";
        } catch {
          // not indexed or down: the window alone
        }
      }
      const ranges: [bigint, bigint][] = [];
      for (let b = start; b <= head; b += CHUNK) ranges.push([b, b + CHUNK - 1n > head ? head : b + CHUNK - 1n]);
      const fresh: HistEvent[] = [];
      await pool(ranges, async ([a, b]) => {
        const logs = await client.getLogs({ address: [d.manager, d.token], fromBlock: a, toBlock: b });
        fresh.push(...decode(logs as Log[]));
      });
      fresh.sort((x, y) => (x.block === y.block ? x.logIndex - y.logIndex : x.block < y.block ? -1 : 1));
      const h: History = {
        from,
        to: head,
        truncated: from > deploy,
        headTime: Number(latest.timestamp),
        source,
        events: [...base, ...fresh],
        times,
      };
      await pool(blocksToTime(h, account), async (b) => {
        const blk = await client.getBlock({ blockNumber: b });
        h.times[b.toString()] = Number(blk.timestamp);
      });
      return h;
    },
  });
}
