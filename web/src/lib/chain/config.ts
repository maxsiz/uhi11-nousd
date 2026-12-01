import type { Address } from "viem";
import type { ChainKey, Sym } from "../data/types";
import { DEPLOYMENTS } from "./generated";

// Where noUSD is deployed and what the app needs to know about each chain that the contracts don't say:
// the Uniswap StateView (pool prices), the explorer, and the display symbol of each stable.

export interface Deployment {
  chainId: number;
  fromBlock: number;
  manager: Address;
  registry: Address;
  token: Address;
  oracle: Address;
  poolManager: Address;
}

export interface ChainConfig {
  key: ChainKey;
  chainId: number;
  name: string;
  glyph: string;
  testnet: boolean;
  explorer: string;
  stateView: Address;
  /** Stable by address (lowercase). Unlisted tokens are not shown in the app. */
  syms: Record<string, Sym>;
  /** Testnet stables with an open `faucet(to, amount)`. */
  faucet: boolean;
  deployment?: Deployment;
}

const dep = (chainId: number): Deployment | undefined => (DEPLOYMENTS as Record<number, Deployment | undefined>)[chainId];

const lower = (m: Record<string, Sym>) => Object.fromEntries(Object.entries(m).map(([a, s]) => [a.toLowerCase(), s]));

export const CHAIN_CONFIG: Record<ChainKey, ChainConfig> = {
  arb: {
    key: "arb",
    chainId: 42161,
    name: "Arbitrum",
    glyph: "linear-gradient(135deg,#28A0F0,#1B4ADD)",
    testnet: false,
    explorer: "https://arbiscan.io",
    stateView: "0x76fd297e2d437cd7f76d50f01afe6160f86e9990",
    syms: lower({
      "0xaf88d065e77c8cC2239327C5EDb3A432268e5831": "USDC",
      "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9": "USDT", // USDT0
    }),
    faucet: false,
    deployment: dep(42161),
  },
  eth: {
    key: "eth",
    chainId: 1,
    name: "Ethereum",
    glyph: "linear-gradient(135deg,#A9B6FF,#627EEA)",
    testnet: false,
    explorer: "https://etherscan.io",
    stateView: "0x7ffe42c4a5deea5b0fec41c94c136cf115597227",
    syms: lower({
      "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48": "USDC",
      "0xdAC17F958D2ee523a2206206994597C13D831ec7": "USDT",
      "0x6B175474E89094C44Da98b954EedeAC495271d0F": "DAI",
      "0x4c9EDD5852cd905f086C759E8383e09bff1E68B3": "USDe",
      "0xdC035D45d973E3EC169d2276DDab16f1e407384F": "USDS",
      "0x8292Bb45bf1Ee4d140127049757C2E0fF06317eD": "RLUSD",
    }),
    faucet: false,
    deployment: dep(1),
  },
  usep: {
    key: "usep",
    chainId: 1301,
    name: "Unichain Sepolia",
    glyph: "linear-gradient(135deg,#FFB3EC,#B86BFF)",
    testnet: true,
    explorer: "https://sepolia.uniscan.xyz",
    stateView: "0xc199f1072a74d4e905aba1a84d9a45e2546b6222",
    syms: lower({
      "0x460187CB79C416ECE094d24f8dDaFe60B6B7e99e": "USDC", // tUSDC
      "0x7c5a6F732035E1552643F061FDAA22cFEbe84179": "USDT", // tUSDT
      "0x8A910C12fC12cb32f1e9611978df60d0c1dD180B": "DAI", // tDAI
    }),
    faucet: true,
    deployment: dep(1301),
  },
  uni: {
    key: "uni",
    chainId: 130,
    name: "Unichain",
    glyph: "linear-gradient(135deg,#FF4FD8,#FF8A3D)",
    testnet: false,
    explorer: "https://uniscan.xyz",
    stateView: "0x86e8631a016f9068c3f085faf484ee3f5fdee8f2",
    syms: {},
    faucet: false,
  },
  base: {
    key: "base",
    chainId: 8453,
    name: "Base",
    glyph: "linear-gradient(135deg,#3C7BFF,#0052FF)",
    testnet: false,
    explorer: "https://basescan.org",
    stateView: "0xa3c0c9b65bad0b08107aa264b0f3db444b867a71",
    syms: {},
    faucet: false,
  },
};

/** Network menu order in live mode: mainnets first, then the testnet. */
export const LIVE_CHAIN_ORDER: ChainKey[] = ["arb", "eth", "uni", "base", "usep"];

export const isDeployed = (k: ChainKey) => !!CHAIN_CONFIG[k].deployment;

export const explorerTx = (k: ChainKey, hash: string) => `${CHAIN_CONFIG[k].explorer}/tx/${hash}`;
export const explorerAddr = (k: ChainKey, a: string) => `${CHAIN_CONFIG[k].explorer}/address/${a}`;
