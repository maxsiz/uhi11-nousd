# CLAUDE.md — uhi11-nousd

noUSD: an ERC-20 stablecoin backed by one shared pool of stable/stable liquidity, held by `NoUSDPositionManager`, on hookless
Uniswap v4 pools. Hackathon project UHI11, personal GitHub remote `maxsiz/uhi11-nousd` (use `gh`,
not `glab`). Lives in the `ev2` workspace next to the unisafe repos but does not depend on their code.

## Read first

- `docs/spec.md` — **the source of truth for the contracts.** Implement exactly this; if something in it
  is wrong or impossible, write down why and ask the owner before deviating.
- `docs/vision.md` — rationale and decision log. Do not reopen decided items without a new fact.
- `docs/nousd-model.ru.html` — the same with diagrams (Russian).

## Hard rules

- Contracts are **immutable** (no proxies). Every tunable is a registry parameter with a hard cap in code.
- Nobody can move funds: maintenance calls are permissionless and condition-checked. No operator role.
- Burn and claim can never be paused or blocked (burn may only be delayed within its cap).
- The only external contract dependency is the deployed unisafe price guard, through
  `IPriceOracle` (copied interface from `uniswap-smart-wallet/src/interfaces/IPriceOracle.sol`). Do not
  add `uniswap-smart-wallet` as a submodule.
- Check contract size (`forge build --sizes`, EIP-170) before and after each change.
- No infrastructure details (hosts, keys, servers) in this public repo.

## Commands (once the Foundry project exists)

```bash
git submodule update --init --recursive
forge fmt --check && forge build --sizes && forge test -vvv
```

## Deployment: 3 contracts + 5 linked libraries

A deployment is **8 contracts**, not 3. `NoUSDPositionManager` would exceed EIP-170 on its own, so
`Settlement`, `PoolSelection`, `SwapStep`, `PositionMath` and `BurnQueue` are external libraries with
`public` functions: the manager `DELEGATECALL`s them (they run on the manager's storage and have no state
of their own). `script/Deploy.s.sol` never mentions them — **`forge script` deploys and links them
itself**, first, through the CREATE2 deployer `0x4e59b44847b379578588920cA78FbF26c0B4956C` (salt 0), then
writes their addresses into the manager's bytecode. They are listed under `libraries` in
`broadcast/Deploy.s.sol/<chainId>/run-latest.json` (and are the extra 5 in explorer verification).

- Order on a fresh run: 5 × CREATE2 libraries → registry (+ config calls) → manager → token →
  `registry.setManager`.
- A library's address is a function of its exact init code, so it changes with any byte of the build
  (sources, comments via the metadata hash, compiler version or settings, remappings). Ethereum and
  Arbitrum v1 have different library addresses for this reason.
- If a library with identical code already exists at its CREATE2 address, forge **reuses it** and sends no
  transaction (checked on an Arbitrum fork: a second run deployed only registry, manager and token). If
  the build differs, new libraries are deployed; old ones just stay unused.
- To see in advance: a dry run (no `--broadcast`) lists the CREATE2 library transactions it would send.
- The three main contracts are bound to each other for good: the manager is built with the registry and
  the token's precomputed address, the token with the manager's, and `registry.setManager` is one-shot
  (it ends the setup phase). So "redeploying one of them" means deploying a whole new set.

Fork tests are env-gated by the variables behind `foundry.toml` `[rpc_endpoints]` (`WEB3_QUICKNODE_ETH` for
Ethereum, `WEB3_QUICKNODE_ARB` / `_UNI_SEP` likewise) — forge reads them from the git-ignored `.env` — and skip without RPC.
