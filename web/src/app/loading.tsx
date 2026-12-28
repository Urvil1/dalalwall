export default function Loading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-40 rounded-xl border border-borderSubtle bg-surface" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-36 rounded-xl border border-borderSubtle bg-surface" />
        <div className="h-36 rounded-xl border border-borderSubtle bg-surface" />
        <div className="h-36 rounded-xl border border-borderSubtle bg-surface" />
      </div>
      <div className="h-64 rounded-xl border border-borderSubtle bg-surface" />
    </div>
  );
}
