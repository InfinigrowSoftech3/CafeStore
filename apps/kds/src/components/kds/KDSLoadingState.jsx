import { Loader2 } from 'lucide-react';

export default function KDSLoadingState() {
  return (
    <div className="col-span-full space-y-6 py-8">
      <div className="flex flex-col items-center justify-center gap-3 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#064E35]" />
        <p className="text-sm font-semibold text-[#64748B]">
          Connecting to real-time kitchen stream...
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {[1, 2, 3].map((slot) => (
          <div
            key={slot}
            className="animate-pulse overflow-hidden rounded-[20px] border border-[#DCE8DF] bg-white"
          >
            <div className="h-12 bg-[#064E35]/15" />
            <div className="space-y-3 p-4">
              <div className="h-4 w-2/3 rounded bg-[#DCE8DF]/70" />
              <div className="h-14 rounded-xl bg-[#F4F8F5]" />
              <div className="h-14 rounded-xl bg-[#F4F8F5]" />
              <div className="h-11 rounded-xl bg-[#DCFCE7]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
