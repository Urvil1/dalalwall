"use client";

import React, { useEffect } from "react";
import Link from "next/link";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("DalalWall route error:", error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-lg flex-col items-center justify-center rounded-xl border border-rose-500/30 bg-surface px-6 py-16 text-center">
      <div className="rounded-full bg-rose-500/15 px-3 py-1 text-xs font-semibold text-rose-300">
        Something went wrong
      </div>
      <h1 className="mt-4 text-lg font-semibold text-zinc-100">Unable to render this view</h1>
      <p className="mt-2 text-xs text-zinc-400">
        {error.message || "An unexpected client error occurred while loading market data."}
      </p>
      <div className="mt-6 flex gap-3">
        <button
          onClick={() => reset()}
          className="rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-white"
        >
          Try again
        </button>
        <Link
          href="/"
          className="rounded-lg border border-borderSubtle bg-elevated px-4 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-500"
        >
          Go home
        </Link>
      </div>
    </div>
  );
}
