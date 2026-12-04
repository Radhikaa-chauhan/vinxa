export default function DashboardLoading() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse space-y-8 px-4 py-8 sm:px-6" aria-label="Loading dashboard">
      <div className="space-y-4 border-b border-zinc-800 pb-8">
        <div className="h-3 w-32 rounded bg-zinc-800" />
        <div className="h-10 w-64 rounded bg-zinc-800" />
        <div className="h-4 w-96 max-w-full rounded bg-zinc-900" />
      </div>
      <div className="h-11 max-w-xl rounded-xl bg-zinc-900" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="h-32 rounded-2xl border border-zinc-800 bg-zinc-900" />)}
      </div>
      <div className="h-64 rounded-2xl border border-zinc-800 bg-zinc-900" />
    </div>
  );
}
