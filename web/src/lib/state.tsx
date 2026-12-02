"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useAccount } from "wagmi";
import { CHAIN_CONFIG, LIVE_CHAIN_ORDER, isDeployed } from "./chain/config";
import { activityOf, pendingOf, syncStats } from "./chain/historyViews";
import { useHistory, type History } from "./chain/useHistory";
import { num18, useOnchain, type Onchain } from "./chain/useOnchain";
import { CHAIN_ORDER, CHAINS, DEMO_ACTIVITY } from "./data/mock";
import type { ActivityItem, ChainKey, LiveChain, PendingRedeem } from "./data/types";
import { IS_DEMO } from "./wagmi";

// App-wide UI state: the chain being viewed, Advanced, toasts, the prototype-state overrides, and the
// account's balances. Demo mode keeps them here; live mode reads them from the chain (`onchain`) and
// the setters only refresh those reads. Per-form stages (pending, success, error) live in their pages.

export type DemoWallet = "none" | "eoa" | "contract" | "wrong";
export type DemoMint = "normal" | "offpeg" | "paused" | "slippage" | "expired";
export type Destination = "wallet" | "custom";

const H = 36e5;

interface PerChain<T> {
  eth: T;
  uni: T;
}

export interface ChainEntry {
  key: ChainKey;
  name: string;
  glyph: string;
  live: boolean;
  testnet: boolean;
}

export interface AppState {
  chainKey: ChainKey;
  chain: LiveChain;
  setChain: (k: ChainKey) => void;
  /** Networks in the menu, deployed or not. */
  chains: ChainEntry[];
  /** Live mode only: raw reads and refetch for transactions; `ready` is false in demo mode. */
  onchain: Onchain;
  /** Live mode: chain history read from logs (fallback until the oracle API serves it). */
  history?: History;
  loading: boolean;
  flashLoading: (ms?: number) => void;
  advanced: boolean;
  toggleAdvanced: () => void;
  toast: string | null;
  showToast: (msg: string) => void;
  // prototype-state overrides (demo dock)
  demoWallet: DemoWallet;
  setDemoWallet: (w: DemoWallet) => void;
  demoMint: DemoMint;
  setDemoMint: (m: DemoMint) => void;
  redeemDelay: boolean;
  setRedeemDelay: (on: boolean) => void;
  usdtRefuses: boolean;
  setUsdtRefuses: (on: boolean) => void;
  // the connected account
  held: number;
  unclaimed: number;
  optedIn: boolean;
  optIn: () => void;
  addHeld: (delta: number) => void;
  addUnclaimed: (delta: number) => void;
  activity: ActivityItem[];
  addActivity: (a: ActivityItem) => void;
  pending: PendingRedeem[];
  setPending: (f: (p: PendingRedeem[]) => PendingRedeem[]) => void;
  // shared form settings
  slippage: string; // "0.1" (%)
  setSlippage: (s: string) => void;
  deadline: string; // minutes
  setDeadline: (s: string) => void;
  dest: Destination;
  setDest: (d: Destination) => void;
  custom: string;
  setCustom: (s: string) => void;
}

const Ctx = createContext<AppState | null>(null);

function perChain<T>(f: (k: "eth" | "uni") => T): PerChain<T> {
  return { eth: f("eth"), uni: f("uni") };
}

const CHAIN_LIST: ChainEntry[] = IS_DEMO
  ? CHAIN_ORDER.map((k) => ({ key: k, name: CHAINS[k].name, glyph: CHAINS[k].glyph, live: CHAINS[k].live, testnet: false }))
  : LIVE_CHAIN_ORDER.map((k) => ({ key: k, name: CHAIN_CONFIG[k].name, glyph: CHAIN_CONFIG[k].glyph, live: isDeployed(k), testnet: CHAIN_CONFIG[k].testnet }));

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [chainKey, setChainKey] = useState<ChainKey>(IS_DEMO ? "eth" : (CHAIN_LIST.find((c) => c.live)?.key ?? "arb"));
  const account = useAccount();
  const onchain = useOnchain(chainKey, account.address, !IS_DEMO);
  const [liveActivity, setLiveActivity] = useState<Partial<Record<ChainKey, ActivityItem[]>>>({});
  const hist = useHistory(chainKey, account.address, !IS_DEMO).data;

  // Live mode follows the wallet: when it moves to another network where noUSD is deployed, view that one.
  // Only on a wallet change (state adjusted during render), so picking a network in the header still works
  // and then shows "wrong network".
  const walletChain = account.chainId;
  const [seenWalletChain, setSeenWalletChain] = useState(walletChain);
  if (walletChain !== seenWalletChain) {
    setSeenWalletChain(walletChain);
    const k = IS_DEMO ? undefined : CHAIN_LIST.find((c) => c.live && CHAIN_CONFIG[c.key].chainId === walletChain)?.key;
    if (k) setChainKey(k);
  }
  const [loading, setLoading] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [demoWallet, setDemoWallet] = useState<DemoWallet>("eoa");
  const [demoMint, setDemoMint] = useState<DemoMint>("normal");
  const [redeemDelay, setRedeemDelayRaw] = useState(false);
  const [usdtRefuses, setUsdtRefuses] = useState(false);
  const [held, setHeld] = useState(() => perChain((k) => CHAINS[k].held ?? 0));
  const [unc, setUnc] = useState(() => perChain((k) => CHAINS[k].unc ?? 0));
  const [optedIn, setOptedIn] = useState(false);
  const [activity, setActivity] = useState(() => perChain((k) => DEMO_ACTIVITY[k] ?? []));
  const [pending, setPendingRaw] = useState<PendingRedeem[]>([]);
  const [slippage, setSlippage] = useState("0.1");
  const [deadline, setDeadline] = useState("20");
  const [dest, setDest] = useState<Destination>("wallet");
  const [custom, setCustom] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const loadTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    return () => {
      clearTimeout(toastTimer.current);
      clearTimeout(loadTimer.current);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = setTimeout(() => setToast(null), 2400);
  }, []);

  const flashLoading = useCallback((ms = 800) => {
    setLoading(true);
    clearTimeout(loadTimer.current);
    loadTimer.current = setTimeout(() => setLoading(false), ms);
  }, []);

  const setChain = useCallback(
    (k: ChainKey) => {
      const entry = CHAIN_LIST.find((c) => c.key === k);
      if (!entry?.live) return;
      setChainKey(k);
      flashLoading(800);
      showToast(`Now viewing noUSD on ${entry.name}`);
    },
    [flashLoading, showToast],
  );

  const ck = chainKey === "uni" ? "uni" : "eth";

  const live = !IS_DEMO;
  // Live chain view with what only history knows (last sync, APR), and the account's activity: history
  // plus this session's transactions not indexed yet.
  const liveChain = useMemo(() => {
    if (!hist) return onchain.chain;
    const s = syncStats(hist);
    return {
      ...onchain.chain,
      apr7: s.apr7,
      apr30: s.apr30,
      lastSyncAgoMs: s.lastSyncAgo * 1000,
      earned: num18(s.toHolders + s.toProtocol),
      earnedProtocol: num18(s.toProtocol),
      earnedSince: s.earnedSince * 1000,
    };
  }, [hist, onchain.chain]);
  const histActivity = useMemo(() => {
    if (!hist) return [];
    const cfg = CHAIN_CONFIG[chainKey];
    const tokens = onchain.tokens;
    return activityOf(hist, {
      account: account.address,
      manager: cfg.deployment?.manager ?? "",
      explorer: cfg.explorer,
      sym: (t) => cfg.syms[t],
      decimals: (t) => tokens.find((x) => x.address.toLowerCase() === t)?.decimals ?? 18,
      poolName: (id) => {
        const p = onchain.chain.pools.find((x) => x.id.toLowerCase() === id);
        return p ? p.pair.join(" / ") : undefined;
      },
    });
  }, [hist, chainKey, account.address, onchain.tokens, onchain.chain.pools]);
  const histPending = useMemo(() => (hist ? pendingOf(hist, account.address) : []), [hist, account.address]);
  const value = useMemo<AppState>(
    () => ({
      chainKey,
      chain: live ? liveChain : (CHAINS[chainKey] as LiveChain),
      setChain,
      chains: CHAIN_LIST,
      onchain,
      history: hist,
      // Live numbers aren't known until the first reads land (and never in the server render): skeletons,
      // not zeros, so a reader without JS doesn't take an empty strip for an empty protocol.
      loading: loading || (live && !onchain.ready),
      flashLoading,
      advanced,
      toggleAdvanced: () => setAdvanced((a) => !a),
      toast,
      showToast,
      demoWallet,
      setDemoWallet: (w) => {
        setDemoWallet(w);
        if (w === "contract") setOptedIn(false);
      },
      demoMint,
      setDemoMint,
      redeemDelay: live ? onchain.burnDelay > 0 : redeemDelay,
      setRedeemDelay: (on) => {
        setRedeemDelayRaw(on);
        if (on) {
          setPendingRaw((p) =>
            p.length
              ? p
              : [
                  { id: 1, amt: 250, readyAt: Date.now() + 6 * H + 12 * 6e4, to: "0xB729…93B2" },
                  { id: 2, amt: 120, readyAt: Date.now() - 1, to: "0x3E1a…77F0" },
                ],
          );
        }
      },
      usdtRefuses,
      setUsdtRefuses,
      held: live ? onchain.chain.held : held[ck],
      unclaimed: live ? onchain.chain.unc : unc[ck],
      optedIn: live ? !onchain.account.excluded : optedIn,
      optIn: () => (live ? onchain.refetch() : setOptedIn(true)),
      addHeld: (d) => (live ? onchain.refetch() : setHeld((h) => ({ ...h, [ck]: h[ck] + d }))),
      addUnclaimed: (d) => (live ? onchain.refetch() : setUnc((u) => ({ ...u, [ck]: Math.max(0, u[ck] + d) }))),
      // Live mode lists this session's own transactions; full history is on the explorer.
      activity: live
        ? [...(liveActivity[chainKey] ?? []).filter((x) => !histActivity.some((y) => y.url === x.url)), ...histActivity]
        : activity[ck],
      addActivity: (a) =>
        live ? setLiveActivity((x) => ({ ...x, [chainKey]: [a, ...(x[chainKey] ?? [])] })) : setActivity((x) => ({ ...x, [ck]: [a, ...x[ck]] })),
      pending: live ? histPending : pending,
      setPending: setPendingRaw,
      slippage,
      setSlippage,
      deadline,
      setDeadline,
      dest,
      setDest,
      custom,
      setCustom,
    }),
    [live, liveChain, hist, histActivity, histPending, onchain, liveActivity, chainKey, setChain, loading, flashLoading, advanced, toast, showToast, demoWallet, demoMint, redeemDelay, usdtRefuses, held, unc, ck, optedIn, activity, pending, slippage, deadline, dest, custom],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside AppStateProvider");
  return v;
}

/** A clock that ticks every second, for countdowns and "last sync" times. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);
  return now;
}

/** Time of page load, the anchor for demo countdowns. */
export function useMountedAt(): number {
  const [t0] = useState(() => Date.now());
  return t0;
}
