import React from "react";
import Link from "next/link";
import { getSnapshot } from "@/lib/data";

export default function AboutPage() {
  const snapshot = getSnapshot();

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="space-y-3">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-50 sm:text-3xl">
          How DalalWall Works (In Plain English)
        </h1>
        <p className="text-sm leading-relaxed text-zinc-400">
          Most stock apps keep Indian and US markets in separate boxes. DalalWall puts them side by side so you can
          spot connections, compare returns fairly, and understand overnight clues without opening five tabs.
        </p>

        <div className="grid grid-cols-3 gap-3 pt-2 text-center">
          <div className="rounded-lg border border-borderSubtle bg-surface p-3">
            <div className="font-mono text-xl font-bold text-zinc-100">{snapshot.meta.symbol_count}</div>
            <div className="text-[11px] text-zinc-400">NSE, US &amp; Macro Symbols</div>
          </div>
          <div className="rounded-lg border border-borderSubtle bg-surface p-3">
            <div className="font-mono text-xl font-bold text-sky-300">{snapshot.meta.link_count}</div>
            <div className="text-[11px] text-zinc-400">Linked Global Pairs</div>
          </div>
          <div className="rounded-lg border border-borderSubtle bg-surface p-3">
            <div className="font-mono text-xl font-bold text-amber-300">{snapshot.adr_spreads?.length ?? 5}</div>
            <div className="text-[11px] text-zinc-400">Dual-Listed ADRs</div>
          </div>
        </div>
      </div>

      {/* Section 1 */}
      <section className="space-y-3 rounded-xl border border-borderSubtle bg-surface p-6 text-sm text-zinc-300">
        <h2 className="text-base font-semibold text-zinc-100">1. Fair Currency View (₹ INR ↔ $ USD)</h2>
        <p className="leading-relaxed text-zinc-400">
          A stock up +15% in rupees isn&apos;t automatically better than one up +12% in dollars if the rupee weakened
          that year. Flipping the currency toggle at the top converts <strong className="text-zinc-200">every price, chart, and return</strong> into the
          same currency using the actual <code className="font-mono text-zinc-200">USD/INR</code> rate on each date.
        </p>
        <details className="rounded-lg bg-canvas p-3 text-xs text-zinc-400">
          <summary className="cursor-pointer font-medium text-sky-300">Show the math</summary>
          <pre className="mt-2 overflow-x-auto font-mono text-sky-300">
            Price_USD(t) = Close_INR(t) / USDINR(t)
            {"\n"}Price_INR(t) = Close_USD(t) * USDINR(t)
          </pre>
        </details>
      </section>

      {/* Section 2 */}
      <section className="space-y-3 rounded-xl border border-borderSubtle bg-surface p-6 text-sm text-zinc-300">
        <h2 className="text-base font-semibold text-zinc-100">2. Last Night&apos;s US Clue</h2>
        <p className="leading-relaxed text-zinc-400">
          US stock markets close early in the morning IST — hours before NSE opens. When a US giant moves sharply
          (like Accenture or Nvidia), related Indian companies (like Infosys or Persistent) often react the next morning.
          We measure how closely each Indian stock followed its US partner over the past 90 trading days (skipping holidays accurately).
        </p>
        <details className="rounded-lg bg-canvas p-3 text-xs text-zinc-400">
          <summary className="cursor-pointer font-medium text-sky-300">Show the math</summary>
          <pre className="mt-2 overflow-x-auto font-mono text-sky-300">
            Pair each India session t_i with the latest US close t_u &lt; t_i (gap &lt;= 5 days)
            {"\n"}lag1_beta = Cov(r_US, r_IN) / Var(r_US)
            {"\n"}typical_next_day_reaction = r_US(last) * lag1_beta
          </pre>
        </details>
      </section>

      {/* Section 3 */}
      <section className="space-y-3 rounded-xl border border-borderSubtle bg-surface p-6 text-sm text-zinc-300">
        <h2 className="text-base font-semibold text-zinc-100">3. &ldquo;Out of Sync&rdquo; Gap Alerts</h2>
        <p className="leading-relaxed text-zinc-400">
          When two linked stocks normally move together, a sudden 1-month gap between them is worth noticing.
          We flag any pair whose recent gap is much wider than usual so you can click <strong className="text-zinc-200">Chart</strong> and see who ran ahead or fell behind.
        </p>
        <details className="rounded-lg bg-canvas p-3 text-xs text-zinc-400">
          <summary className="cursor-pointer font-medium text-sky-300">Show the math</summary>
          <pre className="mt-2 overflow-x-auto font-mono text-sky-300">
            spread_20d = R_target_20d_USD - R_source_20d_USD
            {"\n"}divergence_z = (spread_20d - mean(spread_hist)) / std(spread_hist)
            {"\n"}Flagged when |divergence_z| &gt;= 1.8
          </pre>
        </details>
      </section>

      {/* Section 4 */}
      <section className="space-y-3 rounded-xl border border-borderSubtle bg-surface p-6 text-sm text-zinc-300">
        <h2 className="text-base font-semibold text-zinc-100">4. US vs. India Price Gap (ADRs)</h2>
        <p className="leading-relaxed text-zinc-400">
          A few major Indian companies trade on <strong className="text-zinc-200">both</strong> NSE and New York (NYSE) — like Infosys, HDFC Bank, ICICI Bank, Wipro, and Dr. Reddy&apos;s.
          On the <Link href="/adr" className="text-amber-300 hover:underline">ADRs page</Link>, we convert the New York price back into rupees per share (accounting for share ratios like HDFC Bank&apos;s 1:3) so you can see whether foreign investors are paying more or less than Mumbai.
        </p>
        <details className="rounded-lg bg-canvas p-3 text-xs text-zinc-400">
          <summary className="cursor-pointer font-medium text-sky-300">Show the math</summary>
          <pre className="mt-2 overflow-x-auto font-mono text-sky-300">
            implied_inr_per_share = (ADR_USD * USDINR) / nse_shares_per_adr
            {"\n"}premium_pct = ((implied_inr_per_share / NSE_INR) - 1) * 100
          </pre>
        </details>
      </section>

      {/* Disclaimer */}
      <section className="space-y-2 rounded-xl border border-amber-500/25 bg-amber-500/10 p-6 text-xs leading-relaxed text-amber-200/90">
        <h2 className="text-sm font-semibold text-amber-200">Data Schedule &amp; Educational Notice</h2>
        <p>
          Prices update automatically twice every weekday via GitHub Actions — around <strong>04:00 AM IST</strong> (after the US close) and <strong>04:30 PM IST</strong> (after the NSE close).
          These are end-of-day figures for learning and research only. Past patterns do not guarantee future moves, and nothing on DalalWall is financial or investment advice.
        </p>
      </section>
    </div>
  );
}
