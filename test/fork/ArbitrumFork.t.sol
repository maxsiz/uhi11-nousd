// SPDX-License-Identifier: MIT
pragma solidity 0.8.26;

import {Test} from "forge-std/Test.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {IPoolManager} from "@uniswap/v4-core/src/interfaces/IPoolManager.sol";
import {StateLibrary} from "@uniswap/v4-core/src/libraries/StateLibrary.sol";
import {Currency} from "@uniswap/v4-core/src/types/Currency.sol";
import {PoolIdLibrary} from "@uniswap/v4-core/src/types/PoolId.sol";
import {PoolKey} from "@uniswap/v4-core/src/types/PoolKey.sol";
import {NoUSD} from "../../src/NoUSD.sol";
import {NoUSDPositionManager} from "../../src/NoUSDPositionManager.sol";
import {NoUSDRegistry} from "../../src/NoUSDRegistry.sol";
import {Deploy} from "../../script/Deploy.s.sol";

/// @notice Arbitrum One fork: the launch configuration of script/config/42161.json against the real
/// USDC/USDT0 pool and the deployed unisafe price guard. Needs WEB3_QUICKNODE_ARB (read from .env by forge,
/// used by the `arbitrum` rpc endpoint); skipped without it.
contract ArbitrumForkTest is Test {
    using SafeERC20 for IERC20;
    using StateLibrary for IPoolManager;
    using PoolIdLibrary for PoolKey;

    uint256 internal constant BLOCK = 529_130_000; // pinned: reproducible and cached
    uint256 internal constant DEADLINE = type(uint256).max;

    address internal constant USDC = 0xaf88d065e77c8cC2239327C5EDb3A432268e5831;
    address internal constant USDT0 = 0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9;

    Deploy internal script;
    IPoolManager internal pm;
    NoUSDRegistry internal reg;
    NoUSDPositionManager internal mgr;
    NoUSD internal token;
    PoolKey internal key;

    function setUp() public {
        if (bytes(vm.envOr("WEB3_QUICKNODE_ARB", string(""))).length == 0) {
            vm.skip(true);
            return;
        }
        vm.createSelectFork("arbitrum", BLOCK);
        script = new Deploy();
        Deploy.Config memory cfg = script.loadConfig(42161, makeAddr("treasury"));
        Deploy.Deployment memory d = script.deploy(address(script), cfg);
        reg = d.registry;
        mgr = d.manager;
        token = d.token;
        key = script.poolKey(cfg.pools[0]);
        pm = cfg.poolManager;
    }

    function _mint(address who, address t, uint256 n) internal returns (uint256 out) {
        uint256 amount = n * 1e6;
        deal(t, who, amount);
        vm.startPrank(who);
        IERC20(t).forceApprove(address(mgr), amount);
        out = mgr.mint(Currency.wrap(t), amount, 0, who, DEADLINE);
        vm.stopPrank();
    }

    function _valueOf(address who) internal view returns (uint256) {
        return (IERC20(USDC).balanceOf(who) + IERC20(USDT0).balanceOf(who)) * 1e12;
    }

    function test_fork_launchConfig() public view {
        assertEq(reg.params().supplyCap, 50_000e18);
        (uint160 sp, int24 tick,,) = pm.getSlot0(key.toId());
        assertGt(sp, 0, "pool initialized");
        NoUSDRegistry.PoolConfig memory p = reg.pool(key.toId());
        assertGe(tick, p.tickLower, "inside preset");
        assertLt(tick, p.tickUpper, "inside preset");
    }

    function test_fork_mintWithEachLaunchToken_thenBurn() public {
        address[2] memory tokens = [USDC, USDT0];
        for (uint256 i; i < 2; ++i) {
            address who = makeAddr(string.concat("minter", vm.toString(i)));
            uint256 out = _mint(who, tokens[i], 1_000);
            assertGe(out, 995e18, "at least 99.5 % of the deposit works");
            assertApproxEqRel(out + _valueOf(who), 1_000e18, 0.003e18, "only the swap costs");
            vm.prank(who);
            mgr.burn(out, who, out * 99 / 100, DEADLINE);
            assertApproxEqRel(_valueOf(who), 1_000e18, 0.005e18, "round trip");
        }
    }

    function test_fork_supplyCap() public {
        _mint(makeAddr("whale"), USDC, 40_000);
        deal(USDC, address(this), 20_000e6);
        IERC20(USDC).forceApprove(address(mgr), 20_000e6);
        vm.expectRevert(NoUSDPositionManager.SupplyCapExceeded.selector);
        mgr.mint(Currency.wrap(USDC), 20_000e6, 0, address(this), DEADLINE);
    }
}
