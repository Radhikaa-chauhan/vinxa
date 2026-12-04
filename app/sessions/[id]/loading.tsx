export default function SessionLoading() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse space-y-6 px-4 py-8 sm:px-6" aria-label="Loading session">
      <div className="h-10 w-72 max-w-full rounded bg-zinc-800" />
      <div className="h-20 rounded-2xl border border-zinc-800 bg-zinc-900" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-96 rounded-2xl border border-zinc-800 bg-zinc-900 lg:col-span-7" />
        <div className="h-96 rounded-2xl border border-zinc-800 bg-zinc-900 lg:col-span-5" />
      </div>
    </div>
  );
}
