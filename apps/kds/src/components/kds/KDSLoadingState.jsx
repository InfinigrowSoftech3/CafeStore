import { Loader2 } from 'lucide-react';

export default function KDSLoadingState() {
  return (
    <div className="col-span-full space-y-6 py-8">
      <div className="flex flex-col items-center justify-center gap-3 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-theme-primary" />
        <p className="text-sm font-semibold text-theme-text-secondary">
          Connecting to real-time kitchen stream...
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {[1, 2, 3].map((slot) => (
          <div
            key={slot}
            className="animate-pulse overflow-hidden rounded-[20px] border border-theme-border bg-theme-card"
          >
            <div className="h-12 bg-theme-primary-subtle" />
            <div className="space-y-3 p-4">
              <div className="h-4 w-2/3 rounded bg-theme-border" />
              <div className="h-14 rounded-xl bg-theme-surface-muted" />
              <div className="h-14 rounded-xl bg-theme-surface-muted" />
              <div className="h-11 rounded-xl bg-theme-primary-subtle" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
