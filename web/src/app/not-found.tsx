import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-xl border border-borderSubtle bg-surface px-6 py-16 text-center">
      <div className="font-mono text-5xl font-bold text-zinc-700">404</div>
      <h1 className="mt-3 text-xl font-semibold text-zinc-100">Symbol or page not found</h1>
      <p className="mt-2 text-sm text-zinc-400">
        That ticker isn&apos;t in the curated India ↔ US bridge universe yet, or the URL moved.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Bridge
        </Link>
        <Link
          href="/screener"
          className="inline-flex items-center gap-1.5 rounded-lg border border-borderSubtle bg-elevated px-4 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-500"
        >
          <Search className="h-3.5 w-3.5" /> Browse Screener
        </Link>
      </div>
    </div>
  );
}
