// Route-segment loading state for every dashboard screen: an instant skeleton
// instead of a frozen page while the server component fetches. Pure CSS pulse.
export default function DashboardLoading() {
  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-10 pt-8 pb-16 animate-pulse" aria-busy="true" aria-live="polite">
      <div className="h-8 w-56 rounded-xl bg-soft mb-3" />
      <div className="h-4 w-80 max-w-full rounded-lg bg-soft mb-8" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[88px] rounded-2xl bg-surface border border-border" />
        ))}
      </div>
      <div className="flex flex-col gap-2.5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-[56px] rounded-xl bg-surface border border-border" />
        ))}
      </div>
    </div>
  );
}
