import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StockDetailClient } from "@/components/StockDetailClient";
import { getLinksForSymbol, getSymbol } from "@/lib/data";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ symbol: string }>;
}): Promise<Metadata> {
  const { symbol: rawSymbol } = await params;
  const sym = getSymbol(rawSymbol);
  if (!sym) return { title: "Symbol Not Found" };
  return {
    title: `${sym.ticker} — ${sym.name}`,
    description: `Compare ${sym.name} (${sym.exchange}) against mapped cross-border twins in INR or USD with 90D correlation, lag-1 beta, and 20D divergence tracking.`,
  };
}

export default async function StockPage({
  params,
}: {
  params: Promise<{ symbol: string }>;
}) {
  const { symbol: rawSymbol } = await params;
  const sym = getSymbol(rawSymbol);
  if (!sym) notFound();

  const twins = getLinksForSymbol(sym.ticker);
  return <StockDetailClient symbol={sym} twins={twins} />;
}
