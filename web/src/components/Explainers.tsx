"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { PairChips } from "@/components/ui";
import { useApp } from "@/lib/state";

// The landing's explanations, in the order of the demo video (docs/video-script.md): the problem, why there
// is no hook, where the yield comes from and which pool a deposit goes to, and why it matters. Each figure
// draws the mechanism its sentence claims. Colors are the design tokens (the site is dark only).

const C = {
  box: "#161A22",
  line: "rgba(255,255,255,0.18)",
  tx: "#EAEEF4",
  tx2: "#9AA4B2",
  tx3: "#626C7A",
  accent: "#34E3AC",
  accentSoft: "rgba(52,227,172,0.12)",
  warn: "#FFC76B",
};

function Section({ id, eyebrow, title, lead, children }: { id?: string; eyebrow: string; title: ReactNode; lead?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-20 flex-col gap-[18px] pt-[72px]">
      <div className="flex max-w-[720px] flex-col gap-2">
        <span className="eyebrow">{eyebrow}</span>
        <h2 className="h2 m-0">{title}</h2>
        {lead && <p className="m-0 text-pretty text-[14.5px] leading-[1.55] text-tx2">{lead}</p>}
      </div>
      {children}
    </section>
  );
}

/** A figure that keeps its proportions: scrolls sideways on a phone instead of shrinking text away. */
function Figure({ caption, minWidth, children }: { caption: ReactNode; minWidth: number; children: ReactNode }) {
  return (
    <figure className="m-0 flex flex-col gap-3 rounded-[18px] border border-line bg-[linear-gradient(180deg,#101319,#0C0F14)] p-5 md:p-6">
      <div className="overflow-x-auto">
        <div style={{ minWidth }}>{children}</div>
      </div>
      <figcaption className="text-pretty text-[13px] leading-[1.55] text-tx2">{caption}</figcaption>
    </figure>
  );
}

function Arrow({ id, color = C.tx2 }: { id: string; color?: string }) {
  return (
    <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0 0 L10 5 L0 10 z" fill={color} />
    </marker>
  );
}

function Box({ x, y, w, h = 50, title, sub, tone = "plain" }: { x: number; y: number; w: number; h?: number; title: string; sub?: string; tone?: "plain" | "accent" | "dim" }) {
  const stroke = tone === "accent" ? C.accent : C.line;
  const fill = tone === "accent" ? C.accentSoft : C.box;
  const color = tone === "dim" ? C.tx3 : C.tx;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={fill} stroke={stroke} strokeWidth={1.2} />
      <text x={x + w / 2} y={sub ? y + h / 2 - 3 : y + h / 2 + 5} textAnchor="middle" fontSize={14} fontWeight={600} fill={color}>
        {title}
      </text>
      {sub && (
        <text x={x + w / 2} y={y + h / 2 + 14} textAnchor="middle" fontSize={11.5} fill={tone === "accent" ? C.accent : C.tx2}>
          {sub}
        </text>
      )}
    </g>
  );
}

function Label({ x, y, children, color = C.tx2, anchor = "middle" }: { x: number; y: number; children: ReactNode; color?: string; anchor?: "start" | "middle" | "end" }) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontSize={12} fill={color}>
      {children}
    </text>
  );
}

// ───────────────────────────── 1 · The problem ─────────────────────────────

export function ProblemSection() {
  const claim = "Today a stable in your wallet earns nothing and an LP position earns fees but is not money. noUSD is one ERC-20 that is a share of the pooled stable positions, so holding it earns the fees.";
  return (
    <Section
      eyebrow="THE IDEA"
      title="The stablecoin is the LP share"
      lead="Stable/stable pools on Uniswap earn real fees, but the stablecoins in them earn nothing for the people who hold them. And an LP holds an NFT position, not money they can spend. noUSD merges the two."
    >
      <Figure minWidth={760} caption={claim}>
        <svg viewBox="0 0 1000 250" role="img" aria-label={claim} className="block h-auto w-full">
          <defs>
            <Arrow id="pa" />
            <Arrow id="pa-acc" color={C.accent} />
          </defs>
          <Label x={0} y={16} anchor="start" color={C.tx2}>
            TODAY · PICK ONE
          </Label>
          {/* a stable in a wallet */}
          <Box x={0} y={45} w={170} title="USDC in your wallet" sub="spendable" />
          <line x1={172} y1={70} x2={262} y2={70} stroke={C.tx3} strokeWidth={1.4} markerEnd="url(#pa)" />
          <Label x={217} y={62}>
            earns
          </Label>
          <Box x={265} y={45} w={110} title="0 %" tone="dim" />
          <Label x={390} y={66} anchor="start">
            money,
          </Label>
          <Label x={390} y={82} anchor="start">
            no yield
          </Label>
          {/* an LP position */}
          <Box x={0} y={150} w={170} title="v4 stable pool" sub="traders swap here" />
          <line x1={172} y1={175} x2={262} y2={175} stroke={C.tx2} strokeWidth={1.4} markerEnd="url(#pa)" />
          <Label x={217} y={167}>
            fees
          </Label>
          <Box x={265} y={150} w={110} title="LP NFT" sub="your position" />
          <Label x={390} y={171} anchor="start">
            yield,
          </Label>
          <Label x={390} y={187} anchor="start">
            not money
          </Label>

          <line x1={480} y1={0} x2={480} y2={250} stroke={C.line} strokeDasharray="3 5" />

          <Label x={520} y={16} anchor="start" color={C.accent}>
            NOUSD · BOTH AT ONCE
          </Label>
          <Box x={520} y={100} w={190} h={56} title="v4 stable pools" sub="one shared set of positions" />
          <Box x={800} y={100} w={200} h={56} title="noUSD in your wallet" sub="ERC-20 · send · pay · earn" tone="accent" />
          {/* mint: the stable becomes liquidity */}
          <path d="M 860 98 C 830 40, 690 40, 660 96" fill="none" stroke={C.tx2} strokeWidth={1.4} markerEnd="url(#pa)" />
          <Label x={760} y={44}>
            mint · your stable becomes liquidity
          </Label>
          {/* fees */}
          <line x1={712} y1={128} x2={796} y2={128} stroke={C.accent} strokeWidth={2} markerEnd="url(#pa-acc)" />
          <Label x={755} y={121} color={C.accent}>
            fees
          </Label>
          {/* redeem: the slice comes back */}
          <path d="M 660 160 C 690 220, 830 220, 860 160" fill="none" stroke={C.tx2} strokeWidth={1.4} markerEnd="url(#pa)" />
          <Label x={760} y={224}>
            redeem · your slice of every pool, in kind
          </Label>
        </svg>
      </Figure>
    </Section>
  );
}

// ───────────────────────────── 2 · Why there is no hook ─────────────────────────────

export function NoHookSection() {
  const claim = "A hook means a new pool that starts empty, while traders keep swapping in the deep pool that already exists. noUSD adds its deposits to the existing hookless pool, so the same swaps meet more depth and pay fees from the first block.";
  const base = 200;
  const bar = (x: number, h: number, fill: string, stroke = "none") => <rect x={x} y={base - h} width={90} height={h} rx={6} fill={fill} stroke={stroke} />;
  const depth = "rgba(154,164,178,0.16)"; // liquidity already in the pool
  return (
    <Section
      eyebrow="NO HOOK — ON PURPOSE"
      title="Deeper pools, not more pools"
      lead="Stable liquidity already lives in hookless v4 pools. A hook would mean a new, empty pool next to them. noUSD goes into the pools traders already use and builds on what v4 itself added: flash accounting, the singleton and ERC-6909."
    >
      <Figure minWidth={760} caption={claim}>
        <svg viewBox="0 0 1000 250" role="img" aria-label={claim} className="block h-auto w-full">
          <defs>
            <Arrow id="ha" />
            <Arrow id="ha-acc" color={C.accent} />
            <Arrow id="ha-dim" color={C.tx3} />
          </defs>
          <Label x={0} y={16} anchor="start">
            A HOOKED PRODUCT
          </Label>
          <Box x={0} y={60} w={110} h={44} title="Traders" />
          <line x1={112} y1={82} x2={196} y2={120} stroke={C.tx2} strokeWidth={1.4} markerEnd="url(#ha)" />
          <Label x={150} y={88}>
            swaps
          </Label>
          {bar(200, 130, depth, C.line)}
          <Label x={245} y={base + 20}>
            existing pool
          </Label>
          <Label x={245} y={base - 140}>
            deep
          </Label>
          {bar(330, 8, C.box, C.warn)}
          <Label x={375} y={base + 20} color={C.warn}>
            new hooked pool
          </Label>
          <Label x={375} y={base - 18} color={C.warn}>
            starts empty
          </Label>
          <path d="M 375 40 L 375 172" stroke={C.tx3} strokeWidth={1.4} strokeDasharray="4 4" markerEnd="url(#ha-dim)" />
          <Label x={375} y={34} color={C.tx3}>
            deposits
          </Label>

          <line x1={480} y1={0} x2={480} y2={250} stroke={C.line} strokeDasharray="3 5" />

          <Label x={520} y={16} anchor="start" color={C.accent}>
            NOUSD
          </Label>
          <Box x={520} y={60} w={110} h={44} title="Traders" />
          <line x1={632} y1={82} x2={716} y2={110} stroke={C.tx2} strokeWidth={1.4} markerEnd="url(#ha)" />
          <Label x={670} y={86}>
            swaps
          </Label>
          {bar(720, 130, depth, C.line)}
          <rect x={720} y={base - 175} width={90} height={45} rx={6} fill={C.accentSoft} stroke={C.accent} />
          <Label x={765} y={base - 147} color={C.accent}>
            + noUSD
          </Label>
          <Label x={765} y={base + 20}>
            same existing pool
          </Label>
          <Label x={830} y={base - 100} anchor="start">
            more depth,
          </Label>
          <Label x={830} y={base - 84} anchor="start">
            same traders,
          </Label>
          <Label x={830} y={base - 68} anchor="start" color={C.accent}>
            fees from day one
          </Label>
        </svg>
      </Figure>
    </Section>
  );
}

// ───────────────────────────── 3 · Where the yield comes from ─────────────────────────────

export function YieldSection() {
  const app = useApp();
  const c = app.chain;
  const claim = "Traders pay swap fees in the stable pools. sync() books the fees our positions earned to every holder at par. Holders claim them in stables and keep their noUSD, or redeem for their slice.";
  const pools = c.pools.filter((p) => p.status === "Active");
  return (
    <Section
      id="yield"
      eyebrow="WHERE THE YIELD COMES FROM"
      title="Swap fees, booked to every holder"
      lead="Fees accrue in the pools. sync() turns them into earnings per noUSD. Anyone can call it, and every mint, redeem and claim runs it anyway — no keeper, no operator."
    >
      <Figure minWidth={780} caption={claim}>
        <svg viewBox="0 0 1000 190" role="img" aria-label={claim} className="block h-auto w-full">
          <defs>
            <Arrow id="ya" />
            <Arrow id="ya-acc" color={C.accent} />
          </defs>
          <Box x={0} y={70} w={110} title="Traders" />
          <line x1={112} y1={95} x2={176} y2={95} stroke={C.tx2} strokeWidth={1.4} markerEnd="url(#ya)" />
          <Label x={144} y={87}>
            swap
          </Label>
          <Box x={180} y={70} w={170} title="v4 stable pools" sub="our positions" />
          <line x1={352} y1={95} x2={436} y2={95} stroke={C.accent} strokeWidth={2} markerEnd="url(#ya-acc)" />
          <Label x={394} y={87} color={C.accent}>
            fees
          </Label>
          <Box x={440} y={70} w={120} title="sync()" sub="anyone · every op" tone="accent" />
          <line x1={562} y1={95} x2={626} y2={95} stroke={C.accent} strokeWidth={2} markerEnd="url(#ya-acc)" />
          <Label x={594} y={87} color={C.accent}>
            at par
          </Label>
          <Box x={630} y={70} w={170} title="earnings per noUSD" sub="every holder, pro rata" />
          <path d="M 802 85 C 820 60, 830 45, 846 42" fill="none" stroke={C.tx2} strokeWidth={1.4} markerEnd="url(#ya)" />
          <path d="M 802 105 C 820 130, 830 145, 846 148" fill="none" stroke={C.tx2} strokeWidth={1.4} markerEnd="url(#ya)" />
          <Box x={850} y={20} w={150} h={44} title="claim" sub="stables · keep noUSD" />
          <Box x={850} y={126} w={150} h={44} title="redeem" sub="slice of every pool" />
        </svg>
      </Figure>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-[14px] md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="card flex flex-col gap-3 p-5">
          <span className="font-display text-[16px] font-semibold">Which pool gets your deposit — the contract decides</span>
          <span className="text-[13px] leading-[1.55] text-tx2">
            Every mint goes to one pool. The contract keeps only pools that are active, priced in range and under their share cap,
            then picks the best recent fee yield, diluted by our own share:
          </span>
          <code className="num block overflow-x-auto whitespace-nowrap rounded-[11px] bg-s2 px-3 py-[10px] text-[12px] text-tx">
            fee yield (7–14 d) × L<sub>pool</sub> / (L<sub>pool</sub> + L<sub>ours</sub> + L<sub>new</sub>) × weight
          </code>
          <span className="text-[12.5px] leading-[1.5] text-tx2">The app shows this choice before you sign.</span>
        </div>
        <div className="card flex flex-col gap-2 p-5">
          <span className="label">Fee APR of our positions · {c.name}</span>
          {pools.length === 0 && <span className="text-[13px] text-tx2">—</span>}
          {pools.map((p) => (
            <div key={p.id} className="flex items-center gap-[10px] border-t border-line py-[9px]">
              <PairChips pair={p.pair} />
              <span className="flex-1 pl-1 text-[13.5px] font-semibold">{p.pair.join(" / ")}</span>
              <span className={`num text-[13px] ${p.apr > 0 ? "text-accent" : "text-tx2"}`}>{Number.isFinite(p.apr) ? `${p.apr.toFixed(p.apr < 1 ? 2 : 1)} %` : "—"}</span>
            </div>
          ))}
          <Link href="/reserves" className="pt-1 text-[13px] font-semibold">
            Earnings and every pool, live →
          </Link>
        </div>
      </div>
    </Section>
  );
}

// ───────────────────────────── 4 · Why it matters ─────────────────────────────

export function ImpactSection() {
  const app = useApp();
  const live = app.chains.filter((x) => x.live && x.key !== "usep").map((x) => x.name);
  const cards: [string, string][] = [
    ["Deeper v4 stable pools", "Deposits add depth to the pools traders already use, instead of splitting liquidity into new ones."],
    ["LP yield as a stablecoin", "Anyone can hold, send or pay with it — permit and gasless EIP-3009 transfers included — and the fees keep accruing."],
    [`Live on ${live.join(" and ") || "mainnet"}`, "Immutable contracts, every parameter capped in code, exits that can't be paused."],
  ];
  return (
    <Section eyebrow="WHY IT MATTERS" title="One stablecoin, backed by Uniswap v4 stable liquidity">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-[14px] md:grid-cols-3">
        {cards.map(([title, body], i) => (
          <div key={title} className="card flex flex-col gap-[10px] p-5">
            <span className="num text-[11px] text-accent">{String(i + 1).padStart(2, "0")}</span>
            <span className="font-display text-[16px] font-semibold leading-[1.3]">{title}</span>
            <span className="text-[13px] leading-normal text-tx2">{body}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-[10px]">
        <Link href="/app" className="btn-primary px-5 py-[13px] text-[15px] hover:text-ink hover:no-underline">
          Open the app
        </Link>
        <Link href="/reserves" className="btn-secondary px-5 py-[13px] text-[15px] hover:no-underline">
          See the reserves
        </Link>
      </div>
    </Section>
  );
}
