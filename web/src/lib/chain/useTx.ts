"use client";

import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError, parseUnits, type Abi, type Address, type Hash } from "viem";
import { useQueryClient } from "@tanstack/react-query";
import { useAccount, useConfig } from "wagmi";
import { simulateContract, waitForTransactionReceipt, writeContract } from "wagmi/actions";
import { amountOf, track } from "../analytics";
import type { Sym } from "../data/types";
import { shortAddr } from "../format";
import { useApp } from "../state";
import { CHAIN_CONFIG, explorerTx } from "./config";
import { approveAbi, faucetAbi } from "./extraAbi";
import { noUSDAbi, noUSDPositionManagerAbi } from "./generated";

// Every transaction the app sends: simulate first (so a revert shows as a readable error before the wallet
// opens), send, wait for the receipt, refresh the reads.

export class TxError extends Error {
  constructor(
    message: string,
    readonly errorName?: string,
  ) {
    super(message);
  }
}

/** Contract errors as people read them; anything else falls back to viem's short message. */
const READABLE: Record<string, string> = {
  MintPaused: "Minting is paused by governance.",
  TokenNotMintable: "This token can't be minted with here.",
  SupplyCapExceeded: "This mint would pass the supply cap.",
  CapExceeded: "This mint would pass a pool's share cap. Try a smaller amount.",
  PegCheckFailed: "A pool is off par; minting is closed until it returns.",
  OracleNoOpinion: "The price guard has no fresh price; minting is closed for now.",
  Slippage: "Price moved; you would get less than your minimum.",
  Expired: "Took too long; the deadline passed. Try again.",
  PayoutFailed: "A token refused to send to this address. Redeem to another address.",
  RequestTooSmall: "A redeem request must be at least 1 noUSD.",
  UseRequestBurn: "Redeem has a delay now: request it instead.",
  UseBurn: "Redeem has no delay: redeem directly.",
  NotMatured: "This request isn't ready yet.",
  AlreadyDone: "This request was already executed or cancelled.",
  ZeroAmount: "Enter an amount.",
  ERC20InsufficientBalance: "Not enough balance.",
  ERC20InsufficientAllowance: "Approve the token first.",
};

export function toTxError(e: unknown): TxError {
  if (e instanceof TxError) return e;
  if (e instanceof BaseError) {
    if (e.walk((x) => x instanceof UserRejectedRequestError)) return new TxError("Cancelled in wallet.", "UserRejected");
    const rev = e.walk((x) => x instanceof ContractFunctionRevertedError) as ContractFunctionRevertedError | null;
    const name = rev?.data?.errorName;
    if (name) return new TxError(READABLE[name] ?? `The contract refused: ${name}.`, name);
    return new TxError(e.shortMessage || e.message);
  }
  return new TxError((e as Error)?.message ?? "Transaction failed.");
}

interface Call {
  address: Address;
  abi: Abi;
  functionName: string;
  args?: readonly unknown[];
}

export interface Sent<T = unknown> {
  hash: Hash;
  url: string;
  short: string;
  result: T;
}

const deadlineOf = (minutes: string) => BigInt(Math.floor(Date.now() / 1000) + 60 * Math.max(1, Number(minutes) || 20));

/** Slippage "0.1" (%) applied to an 18-decimals amount, rounding down. */
export const minOutOf = (v: bigint, slippagePct: string) => (v * BigInt(Math.round((100 - (Number(slippagePct) || 0)) * 100))) / 10_000n;

export function useChainTx() {
  const app = useApp();
  const config = useConfig();
  const qc = useQueryClient();
  const { address } = useAccount();
  const cfg = CHAIN_CONFIG[app.chainKey];
  const d = cfg.deployment;
  const chainId = cfg.chainId as 1;

  async function send<T = unknown>(call: Call): Promise<Sent<T>> {
    if (!d) throw new TxError(`noUSD is not deployed on ${cfg.name}.`);
    if (!address) throw new TxError("Connect a wallet first.");
    try {
      const sim = await simulateContract(config, { ...call, account: address, chainId } as never);
      const hash = await writeContract(config, sim.request as never);
      const receipt = await waitForTransactionReceipt(config, { hash, chainId });
      if (receipt.status !== "success") throw new TxError("The transaction reverted on-chain.");
      app.onchain.refetch();
      void qc.invalidateQueries({ queryKey: ["nousd-history"] });
      return { hash, url: explorerTx(app.chainKey, hash), short: shortAddr(hash), result: sim.result as T };
    } catch (e) {
      throw toTxError(e);
    }
  }

  const tokenOf = (sym: Sym) => {
    const t = app.onchain.tokens.find((x) => x.sym === sym);
    if (!t) throw new TxError(`${sym} is not listed on ${cfg.name}.`);
    return t;
  };
  const man = { address: d?.manager as Address, abi: noUSDPositionManagerAbi as Abi };

  return {
    /** Token amount typed by the user ("10,000.5") in the token's own decimals; 0 when unparsable. */
    units(sym: Sym, typed: string): bigint {
      try {
        return parseUnits(typed.replace(/,/g, "") || "0", tokenOf(sym).decimals);
      } catch {
        return 0n;
      }
    },
    /** Approves exactly `amount` to the manager. USDT refuses a non-zero to non-zero change, so a stale
     * allowance is reset to zero first (one more wallet confirmation). */
    async approve(sym: Sym, amount: bigint) {
      const t = tokenOf(sym);
      const call = { address: t.address, abi: approveAbi as Abi, functionName: "approve" };
      if (sym === "USDT" && t.allowance > 0n) await send({ ...call, args: [d?.manager, 0n] });
      return send({ ...call, args: [d?.manager, amount] });
    },
    async mint(sym: Sym, amount: bigint, minOut: bigint) {
      const t = tokenOf(sym);
      const sent = await send<bigint>({ ...man, functionName: "mint", args: [t.address, amount, minOut, address, deadlineOf(app.deadline)] });
      track({ event: "mint", chain_id: chainId, token: sym, amount: amountOf(amount, t.decimals) });
      return sent;
    },
    async burn(x: bigint, to: Address, minOut: bigint) {
      const sent = await send({ ...man, functionName: "burn", args: [x, to, minOut, deadlineOf(app.deadline)] });
      track({ event: "redeem", chain_id: chainId, kind: "instant", amount: amountOf(x, 18) });
      return sent;
    },
    async requestBurn(x: bigint, to: Address, minOut: bigint) {
      const sent = await send<bigint>({ ...man, functionName: "requestBurn", args: [x, to, minOut] });
      track({ event: "redeem", chain_id: chainId, kind: "queued", amount: amountOf(x, 18) });
      return sent;
    },
    async executeBurn(id: bigint) {
      const sent = await send({ ...man, functionName: "executeBurn", args: [id] });
      track({ event: "redeem", chain_id: chainId, kind: "executed" });
      return sent;
    },
    cancelBurn: (id: bigint) => send({ ...man, functionName: "cancelBurn", args: [id] }),
    async claim(to: Address, minOut: bigint) {
      const sent = await send<bigint>({ ...man, functionName: "claim", args: [to, minOut, deadlineOf(app.deadline)] });
      track({ event: "claim", chain_id: chainId });
      return sent;
    },
    /** Permissionless: books every position's new fees into holders' earnings (spec §9.4). */
    sync: () => send({ ...man, functionName: "sync", args: [] }),
    optIn: () => send({ address: d?.token as Address, abi: noUSDAbi as Abi, functionName: "configureAccrual", args: [true] }),
    /** Testnet only: 1,000 of the stable from its open faucet. */
    faucet: (sym: Sym) => {
      const t = tokenOf(sym);
      return send({ address: t.address, abi: faucetAbi as Abi, functionName: "faucet", args: [address, 1000n * 10n ** BigInt(t.decimals)] });
    },
  };
}
