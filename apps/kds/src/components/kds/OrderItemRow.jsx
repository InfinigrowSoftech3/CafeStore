import { CheckSquare, Square } from 'lucide-react';

export default function OrderItemRow({ item, isChecked, onToggle }) {
  const station = item.kitchenStation || item.station || 'KITCHEN';

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={isChecked}
      onClick={onToggle}
      className={`w-full text-left rounded-xl border p-3 transition-all duration-200 flex items-start gap-3 cursor-pointer select-none ${
        isChecked
          ? 'border-[#DCE8DF]/60 bg-[#F4F8F5]/70 opacity-55 line-through'
          : 'border-[#DCE8DF] bg-white hover:border-[#087443]/40 hover:bg-[#F4F8F5]/60'
      }`}
    >
      <span className="mt-0.5 shrink-0" aria-hidden="true">
        {isChecked ? (
          <CheckSquare size={18} className="text-[#16A34A]" />
        ) : (
          <Square size={18} className="text-[#64748B]" />
        )}
      </span>

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 text-sm font-semibold text-[#102A20] leading-snug">
            <span
              className={`mr-1.5 inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-extrabold tabular-nums ${
                isChecked
                  ? 'bg-[#DCFCE7] text-[#16A34A]'
                  : 'bg-amber-50 text-[#D97706] border border-amber-200/80'
              }`}
            >
              {item.quantity}x
            </span>
            <span>{item.name}</span>
            {item.variant?.name && (
              <span className="ml-1 text-xs font-medium text-[#64748B]">
                ({item.variant.name})
              </span>
            )}
          </div>

          <span className="shrink-0 rounded-md border border-[#22C55E]/25 bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#064E35]">
            {station}
          </span>
        </div>

        {item.description && (
          <p className="text-xs text-[#64748B] line-clamp-2 leading-relaxed">
            {item.description}
          </p>
        )}

        {item.addons?.length > 0 && (
          <div className="text-[11px] font-medium text-[#087443]">
            + {item.addons.map((a) => a.name).join(', ')}
          </div>
        )}

        {item.specialInstructions && (
          <div className="inline-block rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
            &ldquo;{item.specialInstructions}&rdquo;
          </div>
        )}
      </div>
    </button>
  );
}
