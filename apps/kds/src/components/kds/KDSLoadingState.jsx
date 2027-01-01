import { Loader2 } from 'lucide-react';

export default function KDSLoadingState() {
  return (
    <div className="col-span-full space-y-6 py-8">
      <div className="flex flex-col items-center justify-center gap-3 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--color-primary,#047857)]" />
        <p className="text-sm font-semibold text-[var(--color-text-secondary,#64748B)]">
          Connecting to real-time kitchen stream...
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {[1, 2, 3].map((slot) => (
          <div
            key={slot}
            className="animate-pulse overflow-hidden rounded-[20px] border border-[var(--color-border,#E5E7EB)] bg-[var(--color-card,#FFFFFF)]"
          >
            <div className="h-12 bg-[var(--color-primary-soft,#DCFCE7)]" />
            <div className="space-y-3 p-4">
              <div className="h-4 w-2/3 rounded bg-[var(--color-border,#E5E7EB)]" />
              <div className="h-14 rounded-xl bg-[var(--color-background,#F8FAF9)]" />
              <div className="h-14 rounded-xl bg-[var(--color-background,#F8FAF9)]" />
              <div className="h-11 rounded-xl bg-[var(--color-primary-soft,#DCFCE7)]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
