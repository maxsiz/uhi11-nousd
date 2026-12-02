# Arbitrum (42161) v1 — Standard JSON inputs for explorer verification

Generated with `forge verify-contract … --show-standard-json-input` from the deployed build (solc 0.8.26,
optimizer 200 runs, EVM cancun). The five library addresses are already set in each file's
`settings.libraries`. Sourcify already holds a full match for all eight; these files are for explorers
whose API queue doesn't process submissions (Arbiscan on 2026-12-01/02).

| Contract | Address | File | Constructor arguments (ABI-encoded) |
|---|---|---|---|
| BurnQueue | `0xb75e79Cfc92f25F37d5Ab7C1Fc89a101F8ccF47E` | `BurnQueue.json` | — |
| PoolSelection | `0x9171780889e386840076Bf9338E3650afCb33Fd0` | `PoolSelection.json` | — |
| PositionMath | `0x537aE0AA738bE422bee7346F2f552435B11e8d04` | `PositionMath.json` | — |
| Settlement | `0xd64b4e490Af10d65Ac3B1613d5c6B1Bcc9d672a4` | `Settlement.json` | — |
| SwapStep | `0xA8A623A21DE242F44f2D028d9e3E5C3F24e93128` | `SwapStep.json` | — |
| NoUSDRegistry | `0xf55D81278f6897B7Fb2Ba366F4e590D3Ede2f2a9` | `NoUSDRegistry.json` | `00000000000000000000000013b9cbcb46ad79878af8c9faa835bee19b977d3d` |
| NoUSDPositionManager | `0x248C2635812d1d28543355007daE00f7c5394629` | `NoUSDPositionManager.json` | `0000000000000000000000001bdac8edae76f64846e850d644c768ec1489cd40000000000000000000000000f55d81278f6897b7fb2ba366f4e590d3ede2f2a9000000000000000000000000360e68faccca8ca495c1b759fd9eee466db9fb32` |
| NoUSD | `0x1bDac8eDAe76f64846E850D644C768eC1489CD40` | `NoUSD.json` | `000000000000000000000000248c2635812d1d28543355007dae00f7c5394629` |
