# noUSD — demo video script (≤ 5 min)

Recorded by a person: no AI voice (hackathon rule). Target 4:30, which leaves room to breathe. Screen at
1440 px, browser zoom 110 %. Times are cumulative. **Say** is the voice-over; **Show** is the screen.

Judging weights, to keep the emphasis right: idea 30 %, execution 25 %, impact 20 %, functionality 15 %,
pitch 10 %.

Everything on screen is the live app at nousd.envelop.is against the deployed contracts: real
transactions on **Arbitrum** (cheap, fast blocks), Ethereum shown for scale. No mock states.

---

## 0:00 – 0:30 · The problem (idea)

**Show:** the landing hero at nousd.envelop.is, then scroll to **The stablecoin is the LP share**: the
"Today · pick one" side, then "noUSD · both at once".

**Say:** "Stable/stable pools on Uniswap earn real fees, but the stablecoins in them earn nothing for the
people who hold them. And if you're an LP, you hold an NFT position instead of money you can spend. noUSD
merges the two: the stablecoin **is** the LP share. You deposit any allowed stable, get noUSD, and the pool
fees go to whoever holds it."

## 0:30 – 1:30 · Why this is a v4 project (execution, the core)

**Show:** **Deeper pools, not more pools** — the hooked pool that starts empty next to the existing pool
with "+ noUSD" on top. Then scroll to "Every mint and redeem is one unlock()". Let the mint walkthrough
play, pausing on steps 1, 3 and 5 by clicking them. Point at the delta ledger.

**Say:**
- "noUSD has no hook, and that's deliberate: a hooked pool starts empty, while stable liquidity already
  lives in hookless v4 pools. We add depth to those pools instead of splitting it. noUSD lives inside
  v4's PoolManager and uses what v4 added: flash accounting, the singleton and ERC-6909."
- Step 1: "Your deposit goes straight into the PoolManager — not to our contract. The manager gets a
  credit."
- Step 3: "Only the missing part is swapped — as a delta, never past the depeg limit. Thanks to the
  singleton, the swap and the add can be in different pools."
- Step 5: "Then every delta is closed. In the whole mint only **two** token transfers touch your wallet —
  the deposit and the change. Leftovers stay in the PoolManager as ERC-6909 claims and pair the next
  mint."

**Show:** switch the walkthrough to Redeem and let it play a few steps.

**Say:** "Redeem is one unlock too: a slice of every position and of the leftovers, paid straight to any
address you choose."

## 1:30 – 2:40 · A real mint (functionality)

**Show:** connect the wallet, network **Arbitrum**. App → Mint, USDC, type **5**. Point at the preview:
"You receive", minimum received, price guard, then the **Pool choice · made by the contract at mint**
panel and the "Goes to pool" row.

**Say:** "This is mainnet Arbitrum, the deployed contracts. Before I sign, the app shows exactly what the
contract will do — including which pool it picks. The choice isn't ours: the contract scores every active
pool by its recent fee yield, diluted by our own share, and skips any pool that's out of range or at its
share cap."

**Show:** Approve (exact amount) → Mint → success. Open the transaction on Arbiscan for two seconds:
deposit in, noUSD out.

**Say:** "Exact approval, one transaction, and noUSD is in my wallet."

## 2:40 – 3:20 · Where the yield comes from (functionality, impact)

**Show:** on the landing, **Swap fees, booked to every holder** for a few seconds (traders → pools →
sync() → earnings per noUSD → claim / redeem), and the "Which pool gets your deposit" card. Then Reserves on
Arbitrum. Pools table: our share vs cap, price vs par, **Fee APR**, In range. Then
the four tiles **Earned by positions / To holders / Protocol cut / Waiting for sync**. Click **Sync now**
and confirm; the "Waiting for sync" amount moves into "Earned".

**Say:** "Everything that backs noUSD is read on-chain. Each pool shows our position, how far its price
is from par and what it earns. Fees accrue in the pools; `sync` — which anyone can call, and every mint,
redeem and claim calls anyway — books them to holders. Our positions are tiny today, so the numbers are
fractions of a cent, but they're real fees from real swaps."

**Show:** switch the network to **Ethereum** for three seconds: the same page, three pools.

**Say:** "Same contracts on Ethereum, with its own set of stable pools."

## 3:20 – 3:50 · Claim and redeem (functionality)

**Show:** App → Earn: the unclaimed amount → Claim → confirm. Then Redeem: type **1**, pick
"Custom address" for a moment and back to "My wallet", point at the basket rows → Redeem → success.

**Say:** "Earnings are claimed in stables while you keep your noUSD. Redeem pays in kind — your share of
every position — to any address. If a stable depegs, minting with it closes; exits never close."

## 3:50 – 4:15 · Safety and proof (execution)

**Show:** Governance (parameters with hard caps, owner, timelock), then a terminal: `forge test` —
**152 passing**; the README gas table.

**Say:** "No operator can move funds, every maintenance call is permissionless. The contracts are
immutable, every parameter has a hard cap in code, loosening waits 48 hours, and redeem and claim can
never be paused. 152 tests — fuzzing, invariants and mainnet fork tests against the real pools. A full
mint costs about 600k gas."

## 4:15 – 4:40 · Impact and close

**Show:** the landing's **Why it matters** cards, then the hero.

**Say:** "noUSD makes existing v4 stable pools deeper instead of fragmenting liquidity. It turns LP fees
into a stablecoin yield anyone can hold, transfer or pay with — it even supports gasless EIP-3009
transfers. It's live on Ethereum and Arbitrum today. noUSD: one stablecoin, backed by Uniswap v4 stable
liquidity. Thanks!"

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
