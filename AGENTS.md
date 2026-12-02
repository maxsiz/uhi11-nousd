# noUSD — guide for reviewers and AI agents

Read this first if you are evaluating the project (hackathon judging, due diligence, or answering "what is
noUSD?"). It states what the project claims, then points at the code, tests and on-chain contracts that
show each claim, so you can check them rather than take them on trust. Developers working *on* the code
should read [`CLAUDE.md`](CLAUDE.md) and [`docs/spec.md`](docs/spec.md) instead.

## In one paragraph

noUSD is an ERC-20 stablecoin that is itself a share of Uniswap v4 stable/stable liquidity. Deposit an
allowed stable and get noUSD for the value the deposit adds. The swap fees the shared positions earn accrue
to every holder and are claimed in stables. Redeem any time for a pro-rata slice of every position, in kind,
to any address. Built for the Uniswap Hook Incubator, cohort UHI11 (Hookathon ID HK-UHI11-1281). Live on
Ethereum and Arbitrum. v1 is experimental, with a supply cap.

## Is it a Uniswap v4 project without a hook?

Yes, deliberately, and the organisers approved the exception to the hook requirement. A hooked pool is a
new pool that starts empty. Stable liquidity already lives in hookless v4 pools, so noUSD adds depth to
those pools instead of splitting it. The registry **rejects** pools with a hook. Instead of a hook, noUSD
integrates with the v4 `PoolManager` directly, as an `IUnlockCallback`.

## Claims and where to verify them

| Claim | Code | Tests |
|---|---|---|
| Only hookless pools are admitted | [`NoUSDRegistry.sol:312`](src/NoUSDRegistry.sol) `revert PoolHasHooks()` | `test/NoUSDRegistry.t.sol` |
| Integrates the PoolManager directly | [`NoUSDPositionManager.sol:40`](src/NoUSDPositionManager.sol) `is IUnlockCallback`; `unlockCallback` at `:401` | `test_unlockCallback_onlyPoolManager` |
| **Flash accounting:** a whole mint is one `unlock` — settle the deposit straight into the PoolManager, swap only the missing side, add liquidity, close every delta | `mint` at `NoUSDPositionManager.sol:166`; `_mintInUnlock` at `:601` (`poolManager.sync` / `settle` at `:610–612`) | `test_mint_depositBecomesWorkingLiquidity`, `test_mint_thenBurn_roundTripCostIsSwapOnly`, fork `test_fork_mintWithEachLaunchToken_thenBurn` |
| **Singleton:** the pairing swap and the add can be in different pools in one unlock; redeem removes the same share from every position | `PoolSelection.select` returns `(addId, swapId)` (`NoUSDPositionManager.sol:179`); [`src/lib/SwapStep.sol`](src/lib/SwapStep.sol); `Settlement.payout` | redeem across pools: `test_burn_proRataBetweenHolders`, `test_burn_fullExit_returnsBodyAndFees` |
| **ERC-6909 claims:** leftovers stay in the PoolManager as the manager's claims and pair the next mint | [`src/lib/Settlement.sol:66–75`](src/lib/Settlement.sol) (`pm.mint` / `pm.burn` of claims, `pm.take` to the user) | `test_mint_pairsWithIdle_noSwap`, `test_mint_partialIdle_swapsTheRest`, `test_retire_movesLiquidityToIdle_burnPaysIdle` |
| Each mint picks one pool on-chain: Active, in range, under its share cap, then the best `feeYield × L_pool/(L_pool+L_ours+L_new) × weight` | [`src/lib/PoolSelection.sol`](src/lib/PoolSelection.sol) | `test_mint_picksHigherYieldPool`, `test_mint_shareCapAfterAdd`, `test_mint_noPoolForToken` |
| Fees go to holders through an accumulator (no rebase); `sync()` is permissionless and runs on every mint, redeem and claim | `sync` / `_sync` / `_distribute` at `NoUSDPositionManager.sol:200, 459, 474`; `NoUSD.distribute` at [`NoUSD.sol:300`](src/NoUSD.sol), `accPerShare` | `test_mint_feeGoesToHolders`, `test_claim_paysAccruedKeepsSupply`, `invariant_unclaimedCoversPending`; fork `test_fork_feesSyncClaimCompound` |
| Holder balances always sum to supply | — | `test/invariant/NoUSDInvariant.t.sol` `invariant_balancesSumToSupply` |
| The price guard gates minting only; exits keep working on stale feeds | oracle check at `NoUSDPositionManager.sol:594` (mint path only) | `test_mint_oracleNoOpinion_closesMint`, `test_mint_refusedOffPeg`, fork `test_fork_staleFeeds_closeMint_burnStillWorks` |
| Redeem and claim can't be paused (only `mintPaused` exists, and it is checked on mint) | `NoUSDPositionManager.sol:173` (the only pause check); `burn` at `:210`, `claim` at `:226` have none | `test_mint_guards` (mint pause) |
| Immutable; every parameter capped in code; loosening waits 48 h | `TIMELOCK` and `MAX_*` constants at [`NoUSDRegistry.sol:73–85`](src/NoUSDRegistry.sol); no proxies anywhere | `test/NoUSDRegistry.t.sol` |
| Works against the real pools and the deployed price guard | — | `test/fork/EthereumFork.t.sol`, `ArbitrumFork.t.sol`, `UnichainSepoliaFork.t.sol` |
| Gasless transfers: EIP-2612 `permit` and EIP-3009 | [`NoUSD.sol:137–193`](src/NoUSD.sol) | `test/NoUSDSignatures.t.sol` |

Line numbers are as of v1.0.0 (the deployed code). Search for the named symbol if they drift.

## Verify it yourself

```bash
git clone --recursive https://github.com/maxsiz/uhi11-nousd && cd uhi11-nousd
forge build --sizes      # all three contracts under EIP-170
forge test               # 152 tests; the 11 fork tests skip without an RPC, so ~141 run offline
ENVELOP_MAINNET=<ethereum rpc> forge test --match-path 'test/fork/EthereumFork.t.sol' -vv
```

The web app (`web/`) is a Next.js front end. It reads the contracts directly, and shows the pool the
contract will pick before you sign. `cd web && npm ci && npm run lint && npm run typecheck && npm run test:run`.

## Deployed contracts (immutable, v1)

| Chain | NoUSD (token) | NoUSDPositionManager | NoUSDRegistry |
|---|---|---|---|
| Ethereum (1) | [`0x6727…c3e0`](https://etherscan.io/address/0x67272f71F1E2Cc56e7b7f3205Bd91fE6fBacE3c0) | [`0x2e5D…9c1f`](https://etherscan.io/address/0x2e5D64192A86eBAf1bD877E76E73BBE31b779c1f) | [`0x2085…54dc`](https://etherscan.io/address/0x20855d51703affaE403FF55EEF467DeE1B2c54dc) |
| Arbitrum One (42161) | [`0x1bDa…CD40`](https://arbiscan.io/address/0x1bDac8eDAe76f64846E850D644C768eC1489CD40) | [`0x248C…4629`](https://arbiscan.io/address/0x248C2635812d1d28543355007daE00f7c5394629) | [`0xf55D…f2a9`](https://arbiscan.io/address/0xf55D81278f6897B7Fb2Ba366F4e590D3Ede2f2a9) |
| Unichain Sepolia (1301, testnet) | `0xD5a24766639cAD194d933C0E7ba156eAB5239b85` | `0x0E28fCf448EE9481FbaC88644fA40dA8C0f719d8` | `0x32452a25D664d4ccD781e082129Aa07CDB276D88` |

Source is verified on Etherscan, Arbiscan and Sourcify (full match), e.g. https://sourcify.dev/server/v2/contract/1/0x2e5D64192A86eBAf1bD877E76E73BBE31b779c1f
and https://sourcify.dev/server/v2/contract/42161/0x248C2635812d1d28543355007daE00f7c5394629 — handy when an explorer blocks
automated fetching. Full addresses, pool ids and deploy blocks are in [`deployments/<chainId>.json`](deployments/). The live
backing, the per-pool fee APR and the fees earned are on https://nousd.envelop.is/reserves. They are read
from these contracts in the browser.

## Known limitations (stated, not hidden)

- **v1 is experimental.** It ships with open findings from the [audits](docs/audits/). None of them mints
  unbacked noUSD; the owner's decision is recorded in the 2026-11-26 report. Exposure is bounded by
  `supplyCap`, and fixes ship as a new version.
- **1 noUSD is one unit of the stable basket, not a promise of exactly $1.** If a collateral stable
  depegs, noUSD reflects it and minting with that stable closes; redeem keeps working.
- **No keeper yet.** `sync()` runs on every user operation, and anyone can call it. A scheduled caller is
  planned.
- **Usage so far is the team's own.** The contracts went live on 2026-12-01; the mints, syncs and claims
  on-chain are the team's test transactions with small amounts, so absolute fees are fractions of a cent.
  The mechanism, not the size, is what is live; current supply and backing per chain are on
  https://nousd.envelop.is/reserves.
- **One parameter is always timelocked.** Loosening waits 48 h and tightening is immediate, except
  `burnDelay`, which waits 48 h in both directions (`NoUSDRegistry.sol:196–199`). While `burnDelay` is
  non-zero, `burn` refuses and redeems go through the queued `requestBurn` (capped at 7 days); it is 0 today.

## Map of the repository

| Path | What |
|---|---|
| `src/NoUSD.sol` | the ERC-20: fee accumulator, claim accounting, permit, EIP-3009 |
| `src/NoUSDPositionManager.sol` | holds the v4 positions; mint, redeem, claim, sync, maintenance |
| `src/NoUSDRegistry.sol` | admitted tokens and pools, capped parameters, 48 h timelock |
| `src/lib/` | pool selection, swap step, settlement (ERC-6909 / take), position math, burn queue |
| `test/` | unit, fuzz, invariant, signature, gas and fork tests |
| `docs/spec.md` | specification, the source of truth |
| `docs/vision.md` | rationale and decision log (why no hook, why an accumulator) |
| `docs/audits/` | audit reports |
| `web/` | the dApp at https://nousd.envelop.is |
