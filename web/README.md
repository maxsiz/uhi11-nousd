# noUSD web app

Next.js front end for noUSD, built from the Claude Design handoff (landing, Portfolio, Mint, Redeem,
Earnings, Reserves, Governance; desktop and 390 px phone).

```bash
nvm use            # Node 24
npm ci
npm run dev        # http://localhost:3000
npm run lint && npm run typecheck && npm run test:run && npm run build
```

## Demo mode

The app runs in demo mode by default (`NEXT_PUBLIC_DEMO` unset or anything but `0`):

- the wallet is wagmi's `mock` connector with a fixed demo address;
- every number comes from `src/lib/data/mock.ts` (the design's own data), previews from `src/lib/preview.ts`;
- transactions are simulated (`src/lib/tx.ts`), and the **Prototype states** dock switches wallet kind,
  mint outcome, redeem delay and a frozen-USDT recipient.

## Live mode (`NEXT_PUBLIC_DEMO=0`)

The app reads the deployed contracts and sends real transactions from the injected wallet. Networks
and their addresses: `src/lib/chain/config.ts` (Arbitrum, Unichain Sepolia; Ethereum turns on once
`deployments/1.json` exists). After a deploy or a contract change:

```bash
forge build                  # in the repo root
npm run sync-contracts       # ABIs + deployments/*.json → src/lib/chain/generated.ts
```

| Screen data | Source |
|---|---|
| balance, unclaimed, earning on/off | `NoUSD.balanceOf`, `pendingAccrued`, `isExcluded` |
| supply, cap, backing, basket | `NoUSD` totals, `Registry.params`, positions (`positionLiquidity` × `StateView.getSlot0`, `chain/v4math.ts`) + `idle` |
| pools, price vs par, share | `Registry.pool`, `parTick`, `StateView` |
| price guard | deployed unisafe `IPriceOracle.check(key, false, 0, 0)` |
| mint quote | `eth_call` of `mint` once balance and allowance cover it; before that, deposit at par minus the mint fee |
| redeem / claim minimum | (x + accrued) / D of the backing, minus slippage |
| governance | `Registry.params`, `owner`; the timelock queue links to the registry on the explorer |

History (activity, open redeem requests, last sync, 7 / 30 day APR) is read from the manager and token
logs in 10k-block chunks (`chain/useHistory.ts`, `historyViews.ts`); Arbitrum keeps a recent window. It moves
to the Envelop oracle API once grabber task 061 and apiservice task 020 are live. Not wired yet: ENS
recipients (live mode takes a 0x address). Testnet stables have a "Get 1,000 test …" faucet button on Mint.

`NEXT_PUBLIC_E2E_ACCOUNT=0x…` (dev only) connects the mock connector as that address in live mode, to
check the screens against a funded account; it cannot sign.

## RPC

wagmi talks to the same-origin proxy `/api/rpc/<chainId>` (`src/app/api/rpc`). The proxy reads the
upstream URL from a server-only variable (`MAINNET_RPC_URL`, `UNICHAIN_RPC_URL`, `ARBITRUM_RPC_URL`,
`BASE_RPC_URL`, `UNICHAIN_SEPOLIA_RPC_URL`, each with an optional `<VAR>_FALLBACK` used on 429; Arbitrum and
Unichain Sepolia fall back to their public endpoints when unset), refuses broadcasting and debug
methods, caps body and batch size and rate-limits per client (`src/lib/server/rpc.ts`).

## Analytics and SEO

`NEXT_PUBLIC_GTM_ID` (build time) loads a Google Tag Manager container after the page is interactive; GA4 is
configured inside the container. Live mode only: demo mode and an unset id load nothing. `src/lib/analytics.ts`
pushes the funnel events to the dataLayer after a transaction is confirmed: `wallet_connect` (`connector`,
`chain_id`), `mint` (`chain_id`, `token`, `amount`), `redeem` (`chain_id`, `kind`: instant / queued / executed,
`amount` in noUSD), `claim` (`chain_id`). No addresses or hashes are sent. Renaming an event means changing the
container too.

Each public page sets its own title, description and canonical through `pageMeta` (`src/lib/seo.ts`); the
wallet screens under `/app` are `noindex, follow`. The sitemap lists `/`, `/reserves` and `/governance`; the
social card is `src/app/opengraph-image.tsx`. Structured data (Organization, WebSite, SoftwareApplication) is
in `src/app/layout.tsx`: keep it to what the README states.

## Production

`.github/workflows/deploy-prod.yml` builds a standalone bundle on push to `main` (paths `web/**`) and
ships it over SSH. Host details live only in the `production` environment's secrets; RPC URLs live only
on the host.
