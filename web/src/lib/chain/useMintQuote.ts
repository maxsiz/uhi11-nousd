"use client";

import { BaseError, ContractFunctionRevertedError, maxUint256, type Abi, type Address } from "viem";
import { useAccount, useSimulateContract } from "wagmi";
import type { Sym } from "../data/types";
import { useApp } from "../state";
import { CHAIN_CONFIG } from "./config";
import { noUSDPositionManagerAbi } from "./generated";

export interface MintQuote {
  /** noUSD out from an eth_call of mint, when the account can already pay (balance and allowance). */
  out?: bigint;
  /** The contract error the simulation hit, e.g. "OracleNoOpinion". */
  errorName?: string;
  /** Value at par of the deposit, minus the mint fee: the estimate before a simulation is possible. */
  estimate: bigint;
  loading: boolean;
}

/** Quotes a mint of `amount` (token units) by simulating it from the connected account. */
export function useMintQuote(sym: Sym, amount: bigint, enabled: boolean): MintQuote {
  const app = useApp();
  const { address } = useAccount();
  const cfg = CHAIN_CONFIG[app.chainKey];
  const t = app.onchain.tokens.find((x) => x.sym === sym);
  const canPay = !!t && amount > 0n && t.balance >= amount && t.allowance >= amount;
  const sim = useSimulateContract({
    address: cfg.deployment?.manager as Address,
    abi: noUSDPositionManagerAbi as Abi,
    functionName: "mint",
    // No deadline for the quote: the transaction sets its own.
    args: [t?.address, amount, 0n, address, maxUint256],
    account: address,
    chainId: cfg.chainId as 1,
    query: { enabled: enabled && canPay && !!address, refetchInterval: 15_000 },
  });
  const scale = t ? 10n ** BigInt(18 - t.decimals) : 1n;
  const estimate = ((amount * scale) * BigInt(10_000 - app.onchain.mintFeeBps)) / 10_000n;
  let errorName: string | undefined;
  if (sim.error instanceof BaseError) {
    const rev = sim.error.walk((x) => x instanceof ContractFunctionRevertedError) as ContractFunctionRevertedError | null;
    errorName = rev?.data?.errorName;
  }
  return { out: sim.data?.result as bigint | undefined, errorName, estimate, loading: sim.isLoading };
}
