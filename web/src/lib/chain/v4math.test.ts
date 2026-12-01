import { describe, expect, it } from "vitest";
import { amountsForLiquidity, sqrtPriceAtTick } from "./v4math";

describe("v4 math", () => {
  it("matches TickMath at known ticks", () => {
    expect(sqrtPriceAtTick(0)).toBe(1n << 96n);
    expect(sqrtPriceAtTick(1)).toBe(79232123823359799118286999568n);
    expect(sqrtPriceAtTick(-1)).toBe(79224201403219477170569942574n);
    expect(sqrtPriceAtTick(-887272)).toBe(4295128739n);
    expect(sqrtPriceAtTick(887272)).toBe(1461446703485210103287273052203988822378723970342n);
  });

  it("splits liquidity by where the price sits", () => {
    const L = 10n ** 18n;
    const [below0, below1] = amountsForLiquidity(sqrtPriceAtTick(-20), -10, 10, L);
    expect(below0 > 0n && below1 === 0n).toBe(true);
    const [above0, above1] = amountsForLiquidity(sqrtPriceAtTick(20), -10, 10, L);
    expect(above0 === 0n && above1 > 0n).toBe(true);
    const [mid0, mid1] = amountsForLiquidity(1n << 96n, -10, 10, L);
    // Symmetric range at par: equal amounts up to rounding.
    expect(Number(mid0 - mid1)).toBeLessThanOrEqual(1);
    expect(Number(mid1 - mid0)).toBeLessThanOrEqual(1);
  });
});
