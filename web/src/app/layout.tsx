import type { Metadata } from "next";
import "./globals.css";
import { CurrencyLensProvider } from "@/components/CurrencyLensContext";
import { WatchlistProvider } from "@/components/WatchlistContext";
import { Navbar } from "@/components/Navbar";
import { SessionClockStrip } from "@/components/SessionClockStrip";
import { getSnapshot } from "@/lib/data";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://dalalwall.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "DalalWall — India ↔ US Stock Market Bridge",
    template: "%s | DalalWall",
  },
  description:
    "Track, compare, and screen NSE and US stocks side by side with INR/USD Currency Lens normalization and overnight US-to-India ripple analytics.",
  openGraph: {
    type: "website",
    siteName: "DalalWall",
    title: "DalalWall — India ↔ US Stock Market Bridge",
    description:
      "Track, compare, and screen NSE and US stocks side by side normalized to INR or USD, with holiday-aligned lag-1 ripple & divergence analytics.",
  },
  twitter: {
    card: "summary_large_image",
    title: "DalalWall — India ↔ US Stock Market Bridge",
    description:
      "Unified NSE + US screener with INR ↔ USD Currency Lens and overnight US-to-India ripple tracking.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const snapshot = getSnapshot();

  return (
    <html lang="en">
      <body className="min-h-screen bg-canvas font-sans text-zinc-100 antialiased">
        <CurrencyLensProvider>
          <WatchlistProvider>
          <Navbar />
          <SessionClockStrip />

          {snapshot.meta.is_demo && (
            <div className="border-b border-amber-500/20 bg-amber-500/10 px-4 py-1.5 text-center text-xs text-amber-200">
              Showing deterministic <strong>sample preview data</strong> computed by{" "}
              <code className="rounded bg-amber-500/15 px-1 font-mono text-[11px]">pipeline/analytics.py</code>. Run{" "}
              <code className="rounded bg-amber-500/15 px-1 font-mono text-[11px]">
                python -m pipeline.run_etl
              </code>{" "}
              to load live EOD prices.
            </div>
          )}

          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>

          <footer className="mt-12 border-t border-borderSubtle bg-surface/50">
            <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:px-6">
              <div>
                <span className="font-medium text-zinc-300">DalalWall</span> · India ↔ US Cross-Market Bridge ·
                Snapshot date: <span className="font-mono text-zinc-400">{snapshot.meta.as_of_date}</span>
              </div>
              <div>Educational &amp; portfolio project. Not financial or investment advice.</div>
            </div>
          </footer>
          </WatchlistProvider>
        </CurrencyLensProvider>
      </body>
    </html>
  );
}
