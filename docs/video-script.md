# noUSD — demo video script (≤ 5 min)

Recorded by a person: no AI voice (hackathon rule). Target 4:30, which leaves room to breathe. Screen at
1440 px, browser zoom 110 %. Times are cumulative. **Say** is the voice-over; **Show** is the screen.

Judging weights, to keep the emphasis right: idea 30 %, execution 25 %, impact 20 %, functionality 15 %,
pitch 10 %.

Everything on screen is the live app at nousd.envelop.is against the deployed contracts: real
transactions on **Arbitrum** (cheap, fast blocks), Ethereum shown for scale. No mock states.

## Transition timing

For recording the screen first and laying the voice over it later. Times are for the final cut: wallet
confirmations and loading waits are cut in editing.

| Time | Go to / do |
|---|---|
| 0:00 | Landing hero, nousd.envelop.is |
| 0:10 | Scroll to **The stablecoin is the LP share**: "Today · pick one" |
| 0:20 | Move to "noUSD · both at once" |
| 0:30 | Scroll to **Deeper pools, not more pools** |
| 0:45 | Scroll to **Every mint and redeem is one unlock()**, Mint walkthrough |
| 0:55 | Click step 1, hold |
| 1:05 | Click step 3, hold |
| 1:12 | Click step 5, point at the delta ledger |
| 1:22 | Switch the walkthrough to Redeem, let it play |
| 1:30 | Connect wallet, network Arbitrum, App → Mint |
| 1:40 | USDC, type 5; point at You receive, minimum received, price guard |
| 1:55 | **Pool choice** panel and the "Goes to pool" row |
| 2:10 | Approve → Mint → success |
| 2:30 | The transaction on Arbiscan, 2 s, back |
| 2:40 | Landing: **Swap fees, booked to every holder** |
| 2:48 | "Which pool gets your deposit" card |
| 2:55 | Reserves (Arbitrum): pools table |
| 3:05 | The four earnings tiles → Sync now → confirm |
| 3:15 | Switch network to Ethereum, 3 s |
| 3:20 | App → Earn: unclaimed → Claim → confirm |
| 3:32 | Redeem: type 1, Custom address and back, basket rows → Redeem → success |
| 3:50 | Governance |
| 4:00 | Terminal: `forge test`, 152 passing |
| 4:08 | README gas table |
| 4:15 | Landing **Why it matters** cards |
| 4:30 | Hero, hold to the end (4:40) |

---

## 0:00 – 0:30 · The problem (idea)

**Show:** the landing hero at nousd.envelop.is, then scroll to **The stablecoin is the LP share**: the
"Today · pick one" side, then "noUSD · both at once".

**Say:** "Stable pools on Uniswap earn real fees, but stablecoins in your wallet earn nothing. And an LP
holds an NFT, not money. noUSD merges the two: the stablecoin **is** the LP share. Deposit a stable, get
noUSD, and the pool fees go to whoever holds it."

## 0:30 – 1:30 · Why this is a v4 project (execution, the core)

**Show:** **Deeper pools, not more pools** — the hooked pool that starts empty next to the existing pool
with "+ noUSD" on top. Then scroll to "Every mint and redeem is one unlock()". Let the mint walkthrough
play, pausing on steps 1, 3 and 5 by clicking them. Point at the delta ledger.

**Say:**
- "No hook, on purpose: a hooked pool starts empty, while stable liquidity already lives in hookless
  pools. We deepen those instead. noUSD uses what v4 added: flash accounting, the singleton and ERC-6909."
- Step 1: "Your deposit goes straight into the PoolManager, not to our contract."
- Step 3: "Only the missing part is swapped, as a delta — even in a different pool."
- Step 5: "Every delta is closed. Only **two** transfers touch your wallet: the deposit and the change.
  Leftovers stay as ERC-6909 claims for the next mint."

**Show:** switch the walkthrough to Redeem and let it play a few steps.

**Say:** "Redeem is one unlock too: a slice of every position, paid to any address."

## 1:30 – 2:40 · A real mint (functionality)

**Show:** connect the wallet, network **Arbitrum**. App → Mint, USDC, type **5**. Point at the preview:
"You receive", minimum received, price guard, then the **Pool choice · made by the contract at mint**
panel and the "Goes to pool" row.

**Say:** "This is Arbitrum mainnet. Before I sign, the app shows what the contract will do, including
which pool it picks. The contract decides: best recent fee yield, diluted by our own share, skipping
pools out of range or at their cap."

**Show:** Approve (exact amount) → Mint → success. Open the transaction on Arbiscan for two seconds:
deposit in, noUSD out.

**Say:** "One transaction, and noUSD is in my wallet."

## 2:40 – 3:20 · Where the yield comes from (functionality, impact)

**Show:** on the landing, **Swap fees, booked to every holder** for a few seconds (traders → pools →
sync() → earnings per noUSD → claim / redeem), and the "Which pool gets your deposit" card. Then Reserves on
Arbitrum. Pools table: our share vs cap, price vs par, **Fee APR**, In range. Then
the four tiles **Earned by positions / To holders / Protocol cut / Waiting for sync**. Click **Sync now**
and confirm; the "Waiting for sync" amount moves into "Earned".

**Say:** "Everything that backs noUSD is read on-chain: each pool, its price and what it earns. Fees
accrue in the pools; `sync` books them to holders — anyone can call it, and every operation does. The
amounts are tiny today, but they're real fees from real swaps."

**Show:** switch the network to **Ethereum** for three seconds: the same page, three pools.

**Say:** "Same contracts on Ethereum, with its own pools."

## 3:20 – 3:50 · Claim and redeem (functionality)

**Show:** App → Earn: the unclaimed amount → Claim → confirm. Then Redeem: type **1**, pick
"Custom address" for a moment and back to "My wallet", point at the basket rows → Redeem → success.

**Say:** "Claim pays earnings in stables; you keep your noUSD. Redeem pays your share in kind, to any
address. If a stable depegs, minting closes; exits never do."

## 3:50 – 4:15 · Safety and proof (execution)

**Show:** Governance (parameters with hard caps, owner, timelock), then a terminal: `forge test` —
**152 passing**; the README gas table.

**Say:** "No operator can move funds. The contracts are immutable, every parameter is capped in code,
loosening waits 48 hours, and exits can't be paused. 152 tests, including fuzzing, invariants and
mainnet fork tests."

## 4:15 – 4:40 · Impact and close

**Show:** the landing's **Why it matters** cards, then the hero.

**Say:** "noUSD makes v4 stable pools deeper instead of fragmenting them, and turns LP fees into a
stablecoin anyone can hold, send or pay with. Live on Ethereum and Arbitrum today. noUSD: one stablecoin,
backed by Uniswap v4 stable liquidity. Thanks!"

---

### Recording checklist

- Wallet on Arbitrum with ~10 USDC and a little ETH for gas; the same wallet already holds some noUSD so
  Earn has something to claim.
- Do a dry run first: the approve, mint, sync, claim and redeem each need a wallet confirmation — cut the
  waits in editing, not by skipping steps.
- Don't record right after a sync: "Waiting for sync" is then $0.00 and the Sync now moment shows nothing.
  An hour or more after the last one is fine.
- Mention once that the hook exception was approved, if the judges might ask.
- Keep it under 5:00 — cut the Ethereum switch and the Custom-address detour first if it runs long.
