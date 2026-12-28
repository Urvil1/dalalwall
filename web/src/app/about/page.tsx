import React from "react";

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-50 sm:text-3xl">
          Methodology &amp; Data Disclaimer
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          DalalWall is an open portfolio project exploring cross-market relationships between Indian (NSE) and US (NYSE / NASDAQ) equities.
        </p>
      </div>

      <section className="space-y-4 rounded-xl border border-borderSubtle bg-surface p-6 text-sm text-zinc-300">
        <h2 className="text-base font-semibold text-zinc-100">1. Global Currency Lens (FX Normalization)</h2>
        <p className="leading-relaxed text-zinc-400">
          Comparing +15% in INR against +12% in USD hides currency depreciation. Every historical price bar is
          normalized on its matching date using forward-filled <code className="font-mono text-zinc-200">USD/INR</code>:
        </p>
        <pre className="overflow-x-auto rounded-lg bg-canvas p-3 font-mono text-xs text-sky-300">
          Price_USD(t) = Close_INR(t) / USDINR(t)
          {"\n"}Price_INR(t) = Close_USD(t) * USDINR(t)
        </pre>
      </section>

      <section className="space-y-4 rounded-xl border border-borderSubtle bg-surface p-6 text-sm text-zinc-300">
        <h2 className="text-base font-semibold text-zinc-100">2. Holiday-Aligned Lag-1 Ripple (US → India)</h2>
        <p className="leading-relaxed text-zinc-400">
          Because US markets close around 02:30–03:30 AM IST, each Indian session <code className="font-mono text-zinc-200">tᵢ</code> is paired with the{" "}
          <strong>latest strictly prior US close</strong> <code className="font-mono text-zinc-200">tᵤ &lt; tᵢ</code> (skipping gaps over 5 calendar days).
          Over the trailing 90 aligned sessions we compute Pearson correlation and OLS beta:
        </p>
        <pre className="overflow-x-auto rounded-lg bg-canvas p-3 font-mono text-xs text-sky-300">
          lag1_beta = Cov(r_US, r_IN) / Var(r_US)
          {"\n"}implied_IN_move = r_US(last) * lag1_beta
        </pre>
      </section>

      <section className="space-y-4 rounded-xl border border-borderSubtle bg-surface p-6 text-sm text-zinc-300">
        <h2 className="text-base font-semibold text-zinc-100">3. 20D Divergence Z-Score</h2>
        <p className="leading-relaxed text-zinc-400">
          Measures whether an Indian stock has moved unusually far from its mapped global twin over the past 20 overlapping trading days (in USD terms),
          standardized against up to 180 trailing spreads:
        </p>
        <pre className="overflow-x-auto rounded-lg bg-canvas p-3 font-mono text-xs text-sky-300">
          spread_20d = R_target_20d_USD - R_source_20d_USD
          {"\n"}divergence_z = (spread_20d - mean(spread_hist)) / std(spread_hist)
        </pre>
        <p className="text-xs text-zinc-500">
          Pairs with <code className="font-mono">|z| ≥ 1.8</code> are surfaced as notable cross-border divergences.
        </p>
      </section>

      <section className="space-y-3 rounded-xl border border-amber-500/25 bg-amber-500/10 p-6 text-xs leading-relaxed text-amber-200/90">
        <h2 className="text-sm font-semibold text-amber-200">Educational &amp; Non-Advisory Notice</h2>
        <p>
          DalalWall uses delayed / end-of-day (EOD) data pipelines scheduled via GitHub Actions twice daily (04:00 AM IST after US close and 04:30 PM IST after NSE close).
          Historical correlations, lag-1 betas, and statistical divergences do not guarantee future performance. Nothing on this site constitutes financial, tax, or investment advice.
        </p>
      </section>
    </div>
  );
}
