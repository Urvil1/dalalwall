import React from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  ArrowRight,
  BookOpen,
  GitCompare,
  Layers,
  Scale,
  Search,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { getSnapshot } from "@/lib/data";

export default function LandingPage() {
  const snapshot = getSnapshot();
  const adrCount = snapshot.adr_spreads?.length ?? 5;

  const pillars = [
    {
      icon: Scale,
      accent: "bg-amber-500/15 text-amber-300",
      title: "Fair Currency View",
      body: "Most apps let you compare ₹ gains against $ gains without adjusting for exchange rates. DalalWall lets you switch INR ↔ USD once and converts every price, chart, and return honestly.",
    },
    {
      icon: Sparkles,
      accent: "bg-sky-500/15 text-sky-300",
      title: "Overnight US → India Clues",
      body: "US markets close hours before India opens. We track how closely NSE leaders follow their linked US peers so you can see the morning context without juggling five tabs.",
    },
    {
      icon: ArrowLeftRight,
      accent: "bg-violet-500/15 text-violet-300",
      title: "Price Gaps & Dual Listings",
      body: "Spot when closely linked companies drift unusually far apart — and check exact ratio-adjusted price differences between New York (NYSE) and Mumbai (NSE) for major Indian ADRs.",
    },
  ];

  const tabs = [
    {
      href: "/bridge",
      label: "Bridge",
      tag: "Start here",
      tagStyle: "bg-sky-500/15 text-sky-300 border-sky-500/30",
      icon: Sparkles,
      desc: "See last night's US market mood, Indian stocks to watch today, out-of-sync pairs, and which sectors won this month.",
    },
    {
      href: "/screener",
      label: "Screener",
      tag: `${snapshot.meta.symbol_count} symbols`,
      tagStyle: "bg-elevated text-zinc-300 border-borderSubtle",
      icon: Search,
      desc: "Search and filter Indian and US stocks in one unified table — with trend sparklines, shareable filters, CSV export, and a watchlist.",
    },
    {
      href: "/pairs",
      label: "Pairs",
      tag: `${snapshot.meta.link_count} links`,
      tagStyle: "bg-elevated text-zinc-300 border-borderSubtle",
      icon: Layers,
      desc: "Explore every curated global relationship (peers, customers, suppliers, macro drivers) with an interactive map highlighting outliers.",
    },
    {
      href: "/adr",
      label: "ADRs",
      tag: `${adrCount} dual-listed`,
      tagStyle: "bg-amber-500/15 text-amber-300 border-amber-500/30",
      icon: ArrowLeftRight,
      desc: "Check live NYSE vs. NSE price gaps for Infosys, HDFC Bank, ICICI Bank, Wipro, and Dr. Reddy's — adjusted for share ratios and USD/INR.",
    },
    {
      href: "/compare",
      label: "Compare",
      tag: "Up to 4 stocks",
      tagStyle: "bg-elevated text-zinc-300 border-borderSubtle",
      icon: GitCompare,
      desc: "Put any mix of Indian and US stocks on one clean chart normalized to the same starting point, in either rupees or dollars.",
    },
    {
      href: "/about",
      label: "About",
      tag: "Plain English",
      tagStyle: "bg-elevated text-zinc-300 border-borderSubtle",
      icon: BookOpen,
      desc: "Understand how DalalWall links stocks and compares currencies — with optional collapsible math if you want to check the formulas.",
    },
  ];

  return (
    <div className="space-y-14 py-2 sm:py-6">
      {/* Hero Section — Calm, Spacious, Zero Data Overload */}
      <section className="relative overflow-hidden rounded-2xl border border-borderSubtle bg-gradient-to-br from-surface via-canvas to-elevated px-6 py-12 text-center sm:px-12 sm:py-20">
        <div className="pointer-events-none absolute -top-32 left-1/4 h-72 w-72 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 right-1/4 h-72 w-72 rounded-full bg-sky-500/10 blur-3xl" />

        <div className="relative mx-auto max-w-3xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-borderSubtle bg-canvas/80 px-3.5 py-1 text-xs font-medium text-zinc-300">
            <TrendingUp className="h-3.5 w-3.5 text-sky-400" />
            India (NSE) ↔ US (NYSE / NASDAQ) · Updated twice every weekday
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-zinc-50 sm:text-5xl sm:leading-[1.12]">
            One clear lens for{" "}
            <span className="bg-gradient-to-r from-amber-300 via-zinc-100 to-sky-300 bg-clip-text text-transparent">
              Wall Street &amp; Dalal Street.
            </span>
          </h1>

          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-lg">
            Most stock websites keep Indian and US markets in separate silos.{" "}
            <strong className="text-zinc-200">DalalWall</strong> specializes in bridging both —
            showing how global moves connect, converting every return into one fair currency, and
            surfacing real price gaps without the clutter.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/bridge"
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-100 px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-white"
            >
              Open the Bridge <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#explore-tabs"
              className="inline-flex items-center gap-2 rounded-lg border border-borderSubtle bg-elevated px-5 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-zinc-500"
            >
              See What&apos;s Inside ↓
            </a>
          </div>

          {/* Calm 3-Stat Trust Row */}
          <div className="mx-auto grid max-w-xl grid-cols-3 gap-4 border-t border-borderSubtle/80 pt-8 text-center">
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums text-zinc-100">
                {snapshot.meta.symbol_count}
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-500">Tracked Symbols</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums text-sky-300">
                {snapshot.meta.link_count}
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-500">Global Stock Links</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold tabular-nums text-amber-300">
                {adrCount}
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-500">Dual-Listed ADRs</div>
            </div>
          </div>
        </div>
      </section>

      {/* What We Specialize In */}
      <section className="space-y-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-xl font-bold tracking-tight text-zinc-50 sm:text-2xl">
            What We Specialize In
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Three focused ideas built specifically for investors watching both India and the US.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {pillars.map((p) => {
            const Icon = p.icon;
            return (
              <div
                key={p.title}
                className="rounded-xl border border-borderSubtle bg-surface p-6 transition hover:border-zinc-600"
              >
                <div className={`inline-flex h-10 w-10 items-center justify-center rounded-lg ${p.accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-semibold text-zinc-100">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">{p.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Explore the Tabs */}
      <section id="explore-tabs" className="scroll-mt-20 space-y-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-xl font-bold tracking-tight text-zinc-50 sm:text-2xl">
            Explore the Tabs
          </h2>
          <p className="mt-2 text-sm text-zinc-400">
            Use the navigation bar at the top — or jump straight into any section below.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className="group flex flex-col justify-between rounded-xl border border-borderSubtle bg-surface p-5 transition hover:border-sky-500/50 hover:bg-elevated/60"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-canvas text-zinc-200 ring-1 ring-borderSubtle group-hover:text-sky-300">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${tab.tagStyle}`}>
                      {tab.tag}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-zinc-100 group-hover:text-white">
                      {tab.label}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{tab.desc}</p>
                  </div>
                </div>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-sky-400 group-hover:text-sky-300">
                  Open {tab.label} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Subtle Bottom Strip */}
      <section className="rounded-xl border border-borderSubtle bg-surface/60 px-6 py-5 text-center text-xs text-zinc-400">
        Prices refresh automatically twice every weekday around <strong className="text-zinc-200">04:00 AM IST</strong> (US close) and{" "}
        <strong className="text-zinc-200">04:30 PM IST</strong> (NSE close). Toggle <strong className="text-zinc-200">₹ INR / $ USD</strong> in the top bar anytime.
        <span className="mt-1 block text-zinc-500">
          Built for learning and cross-market research — not financial or investment advice.
        </span>
      </section>
    </div>
  );
}
