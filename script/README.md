### Unichain Sepolia: deploy
```shell
forge script script/testnet/DeployTestnet.s.sol --rpc-url unichain-sepolia --account 0xthree --broadcast --verify --slow
```
### Unichain Sepolia: price feed seed, 
from oracle owner 
0x97ba7778dD9CE27bD4953c136F3B3b7b087E14c1. 
```shell
forge script script/testnet/WireTestFeeds.s.sol --rpc-url unichain-sepolia --account env_deploy_2025 --broadcast 
```
### Unichain Sepolia: check (faucet, mint each token, redeem half)
```shell
forge script script/testnet/Smoke.s.sol --rpc-url unichain-sepolia --account env_deploy_2025 --broadcastArbitrum
```
### Arbitrum
```shell
forge script script/Deploy.s.sol --rpc-url arbitrum --account env_deploy_2025 --broadcast --verify --slow
```
### Ethereum
```shell
forge script script/Deploy.s.sol --rpc-url mainnet --account env_deploy_2025 --broadcast --verify --slow
```
### After deploy registry owner and (treasury) will at env_deploy_2025. 2 Tx for  Safe:
transferOwnership(safe), then Safe call acceptOwnership();
setTreasury(safe). timelock 48 hour.