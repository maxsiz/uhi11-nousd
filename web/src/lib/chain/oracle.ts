// noUSD history from the Envelop oracle API (`/v2/nousd/{chain}/…`, apiservice task 020, indexed by grabber
// task 061). Returned as the same events `useHistory` decodes from logs, so the views don't care where they
// came from. A chain the oracle doesn't index answers 400; any failure means "use the logs".

import type { Address, Hash } from "viem";
import type { HistEvent } from "./useHistory";

export const ORACLE_BASE = (process.env.NEXT_PUBLIC_ENVELOP_API_URL || "https://api.envelop.is").replace(/\/+$/, "");
const TIMEOUT_MS = 8_000;
const PAGE = 100;
const MAX_PAGES = 10;

interface Item {
  type: string;
  txhash: Hash;
  logindex: number;
  block_number: number;
  time: number | null;
  contract: Address;
  actor: string | null;
  to: string | null;
  request_id: string | number | null;
  token?: string | null;
  amounts?: Record<string, string>;
  args?: Record<string, unknown>;
}

interface SyncItem {
  time: number | null;
  block_number: number;
  txhash: Hash;
  logindex: number;
  manager: Address;
  token: Address | null;
  value: string;
  cut: string;
  distributed: string | null;
  accPerShare: string | null;
}

export interface OracleHistory {
  events: HistEvent[];
  times: Record<string, number>;
  indexedTo: bigint;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${ORACLE_BASE}${path}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new Error(`oracle ${res.status}`);
  return (await res.json()) as T;
}

const big = (v: unknown) => BigInt(String(v ?? "0"));

/** One history row as the event the logs would have given (same names and argument names). */
export function itemToEvent(it: Item): HistEvent | undefined {
  const a = it.amounts ?? {};
  const x = it.args ?? {};
  const id = it.request_id === null ? undefined : big(it.request_id);
  let args: Record<string, unknown>;
  switch (it.type) {
    case "Minted":
      args = { minter: it.actor, to: it.to, token: it.token, amountIn: big(a.amountIn), value: big(a.value), fee: big(a.fee), out: big(a.out), addPool: x.addPool, swapPool: x.swapPool };
      break;
    case "Burned":
      args = { owner: it.actor, to: it.to, x: big(a.x), accruedPaid: big(a.accruedPaid), fractionWad: big(a.fractionWad) };
      break;
    case "Claimed":
      args = { holder: it.actor, to: it.to, value: big(a.value), fractionWad: big(a.fractionWad) };
      break;
    case "BurnRequested":
      args = { id, owner: it.actor, to: it.to, x: big(a.x), readyAt: big(x.readyAt), minOut: big(a.minOut) };
      break;
    case "BurnExecuted":
    case "BurnCancelled":
    case "BurnSkipped":
      args = { id };
      break;
    default:
      return undefined;
  }
  return { name: it.type, args, address: it.contract, block: BigInt(it.block_number), logIndex: it.logindex, tx: it.txhash };
}

/** The account's history and the protocol's syncs up to the oracle's indexed block, or throws. */
export async function fetchOracleHistory(chainId: number, account: string | undefined): Promise<OracleHistory> {
  const syncs = await get<{ indexed_to_block: number; items: SyncItem[] }>(`/v2/nousd/${chainId}/syncs`);
  let indexedTo = BigInt(syncs.indexed_to_block);
  const events: HistEvent[] = [];
  const times: Record<string, number> = {};
  for (const s of syncs.items) {
    const block = BigInt(s.block_number);
    if (s.time !== null) times[block.toString()] = s.time;
    events.push({ name: "Synced", args: { value: big(s.value), cut: big(s.cut) }, address: s.manager, block, logIndex: s.logindex, tx: s.txhash });
    if (s.accPerShare !== null && s.token) {
      events.push({ name: "Distributed", args: { value: big(s.value), distributed: big(s.distributed), accPerShare: big(s.accPerShare) }, address: s.token, block, logIndex: s.logindex + 1, tx: s.txhash });
    }
  }
  if (account) {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const r = await get<{ indexed_to_block: number; items: Item[] }>(`/v2/nousd/${chainId}/account/${account}/history?page=${page}&size=${PAGE}`);
      const idx = BigInt(r.indexed_to_block);
      if (idx < indexedTo) indexedTo = idx; // the lower of the two: logs fill everything after it
      for (const it of r.items) {
        const e = itemToEvent(it);
        if (!e) continue;
        events.push(e);
        if (it.time !== null) times[e.block.toString()] = it.time;
      }
      if (r.items.length < PAGE) break;
    }
  }
  events.sort((p, q) => (p.block === q.block ? p.logIndex - q.logIndex : p.block < q.block ? -1 : 1));
  return { events: events.filter((e) => e.block <= indexedTo), times, indexedTo };
}
