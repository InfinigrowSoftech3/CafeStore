import { AlertTriangle, CheckCircle2, Clock } from 'lucide-react';

export default function KDSStatistics({ counts }) {
  return (
    <section aria-label="Kitchen ticket summary" className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#102A20] sm:text-3xl">
          Kitchen Tickets
        </h1>
        <p className="mt-1 text-xs font-medium text-[#64748B] sm:text-sm">
          Manage and track all kitchen orders in real time.
        </p>
      </div>

      {/* Three Dynamic Statistic Badges */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors duration-200 ${
            counts.delayed > 0
              ? 'border-red-200 bg-red-50 text-[#EF4444]'
              : 'border-red-100 bg-red-50/60 text-[#EF4444]'
          }`}
        >
          <AlertTriangle size={14} className="text-[#EF4444] shrink-0" />
          <span className="tabular-nums">{counts.delayed}</span>
          <span>Delayed (&gt;20m)</span>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-bold text-[#F59E0B]">
          <Clock size={14} className="text-[#F59E0B] shrink-0" />
          <span className="tabular-nums">{counts.active}</span>
          <span>Active</span>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-[#22C55E]/30 bg-[#DCFCE7] px-3.5 py-1.5 text-xs font-bold text-[#16A34A]">
          <CheckCircle2 size={14} className="text-[#16A34A] shrink-0" />
          <span className="tabular-nums">{counts.ready}</span>
          <span>Ready</span>
        </div>
      </div>
    </section>
  );
}
