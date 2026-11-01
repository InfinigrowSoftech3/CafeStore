import { useState } from 'react';
import {
  QrCode,
  Clock,
  CheckCircle,
  AlertCircle,
  TrendingUp,
  Receipt,
  Layers,
  Sparkles,
  Wifi,
  ChevronRight,
  ShieldCheck,
  CreditCard,
  ChefHat,
  Smartphone,
  Store,
} from 'lucide-react';

/**
 * Authentic recreated interfaces matching real Infinidine apps
 */

export function QrOrderingMockup({ className = '' }) {
  return (
    <div className={`w-full max-w-[320px] mx-auto rounded-2xl border-4 border-[#252A27] bg-[#FBF6EF] shadow-2xl overflow-hidden font-inter text-[#252A27] ${className}`}>
      {/* Mobile Frame Header */}
      <div className="bg-[#193C32] text-[#F5F2E9] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-[#C47B51] flex items-center justify-center text-[10px] font-bold">
            04
          </div>
          <div>
            <div className="text-xs font-bold leading-tight">Indiranagar Flagship</div>
            <div className="text-[10px] text-[#A7B6A6]">Table 04 &middot; Dine-in</div>
          </div>
        </div>
        <span className="text-[9px] font-semibold uppercase px-2 py-0.5 rounded-full bg-[#3D7A66] text-[#F5F2E9]">
          Connected
        </span>
      </div>

      {/* Menu Categories */}
      <div className="flex gap-2 px-3 pt-3 overflow-x-hidden border-b border-[#E5E0D5] pb-2 text-[11px]">
        <span className="px-2.5 py-1 rounded-full bg-[#193C32] text-[#F5F2E9] font-semibold">
          Artisanal Coffee
        </span>
        <span className="px-2.5 py-1 rounded-full bg-[#E5E0D5] text-[#252A27] font-medium">
          Gourmet Bakes
        </span>
        <span className="px-2.5 py-1 rounded-full bg-[#E5E0D5] text-[#252A27] font-medium">
          All-Day Breakfast
        </span>
      </div>

      {/* Items List */}
      <div className="p-3 space-y-2.5 text-xs">
        <div className="p-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D5] shadow-xs flex justify-between items-start gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 border border-emerald-600 flex items-center justify-center p-0.5 rounded-xs">
                <span className="w-1.5 h-1.5 bg-emerald-600 rounded-full" />
              </span>
              <span className="font-semibold text-[#193C32]">Single-Origin Flat White</span>
            </div>
            <p className="text-[10px] text-[#69726E]">Oat milk, double ristretto</p>
            <span className="text-xs font-bold text-[#C47B51]">₹240</span>
          </div>
          <span className="px-2 py-1 bg-[#193C32] text-[#FFFFFF] rounded-md font-bold text-[10px]">
            1 Added
          </span>
        </div>

        <div className="p-2.5 rounded-xl bg-[#FFFFFF] border border-[#E5E0D5] shadow-xs flex justify-between items-start gap-2">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 border border-emerald-600 flex items-center justify-center p-0.5 rounded-xs">
                <span className="w-1.5 h-1.5 bg-emerald-600 rounded-full" />
              </span>
              <span className="font-semibold text-[#193C32]">Avocado Sourdough Toast</span>
            </div>
            <p className="text-[10px] text-[#69726E]">Chilli flakes, poached eggs</p>
            <span className="text-xs font-bold text-[#C47B51]">₹320</span>
          </div>
          <button className="px-2.5 py-1 bg-[#FAF8F3] border border-[#A7B6A6]/60 text-[#193C32] rounded-md font-bold text-[10px] hover:bg-[#193C32] hover:text-[#FFFFFF]">
            + Add
          </button>
        </div>
      </div>

      {/* Live Order Status Sticky Bar */}
      <div className="bg-[#193C32] text-[#F5F2E9] p-3 border-t border-[#132F27] flex items-center justify-between">
        <div>
          <div className="text-[10px] text-[#A7B6A6]">Order #1042 &middot; 2 Items</div>
          <div className="text-xs font-bold">Total ₹560 &middot; UPI Paid</div>
        </div>
        <div className="flex items-center gap-1.5 px-2 py-1 bg-[#2A5C4D] rounded-md text-[10px] font-semibold text-[#F5F2E9]">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>In Kitchen (03m)</span>
        </div>
      </div>
    </div>
  );
}

export function PosRegisterMockup({ className = '' }) {
  return (
    <div className={`w-full max-w-[420px] rounded-xl border border-[#A7B6A6]/40 bg-[#FFFFFF] shadow-xl overflow-hidden font-inter text-[#252A27] ${className}`}>
      {/* Top POS Header */}
      <div className="bg-[#193C32] text-[#F5F2E9] px-4 py-2.5 flex items-center justify-between border-b border-[#132F27]">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
          <span className="text-xs font-bold tracking-tight">INFINIDINE POS &middot; Terminal 01</span>
        </div>
        <div className="flex items-center gap-2 text-[10px]">
          <span className="px-2 py-0.5 rounded bg-[#2A5C4D] text-[#F5F2E9] font-medium flex items-center gap-1">
            <Wifi size={10} /> Online Synced
          </span>
          <span className="px-1.5 py-0.5 rounded bg-[#C47B51] text-[#FFFFFF] font-bold">
            2 Held
          </span>
        </div>
      </div>

      {/* Register Body */}
      <div className="grid grid-cols-5 text-xs">
        {/* Quick Grid (Left 3 cols) */}
        <div className="col-span-3 p-3 border-r border-[#E5E0D5] bg-[#FBF6EF] space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#69726E]">
            Quick Favorites
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="p-2 rounded-lg bg-[#FFFFFF] border border-[#E5E0D5] hover:border-[#193C32] cursor-pointer">
              <div className="font-semibold text-[#193C32] truncate">Flat White</div>
              <div className="text-[10px] font-bold text-[#C47B51]">₹240</div>
            </div>
            <div className="p-2 rounded-lg bg-[#FFFFFF] border border-[#E5E0D5] hover:border-[#193C32] cursor-pointer">
              <div className="font-semibold text-[#193C32] truncate">Cold Brew Tonic</div>
              <div className="text-[10px] font-bold text-[#C47B51]">₹220</div>
            </div>
            <div className="p-2 rounded-lg bg-[#FFFFFF] border border-[#E5E0D5] hover:border-[#193C32] cursor-pointer">
              <div className="font-semibold text-[#193C32] truncate">Croissant Butter</div>
              <div className="text-[10px] font-bold text-[#C47B51]">₹180</div>
            </div>
            <div className="p-2 rounded-lg bg-[#FFFFFF] border border-[#E5E0D5] hover:border-[#193C32] cursor-pointer">
              <div className="font-semibold text-[#193C32] truncate">Avocado Toast</div>
              <div className="text-[10px] font-bold text-[#C47B51]">₹320</div>
            </div>
          </div>
          <div className="pt-1">
            <div className="p-2 rounded-lg bg-[#193C32]/8 border border-[#193C32]/20 text-[10px] text-[#193C32] flex items-center justify-between">
              <span>Offline queue: 0 pending</span>
              <span className="font-bold text-emerald-800">Ready</span>
            </div>
          </div>
        </div>

        {/* Current Order Slip (Right 2 cols) */}
        <div className="col-span-2 p-3 bg-[#FFFFFF] flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center pb-1.5 border-b border-[#E5E0D5] mb-2 text-[10px]">
              <span className="font-bold text-[#193C32]">Ticket #1042</span>
              <span className="text-[#69726E]">Table 04</span>
            </div>
            <div className="space-y-1.5 text-[10px]">
              <div className="flex justify-between">
                <span>1x Flat White</span>
                <span className="font-semibold">₹240</span>
              </div>
              <div className="flex justify-between">
                <span>1x Avocado Toast</span>
                <span className="font-semibold">₹320</span>
              </div>
              <div className="pt-2 border-t border-dashed border-[#E5E0D5] space-y-0.5 text-[9px] text-[#69726E]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>₹560.00</span>
                </div>
                <div className="flex justify-between text-emerald-800">
                  <span>CGST (2.5%)</span>
                  <span>₹14.00</span>
                </div>
                <div className="flex justify-between text-emerald-800">
                  <span>SGST (2.5%)</span>
                  <span>₹14.00</span>
                </div>
                <div className="flex justify-between font-bold text-xs text-[#193C32] pt-1">
                  <span>Total</span>
                  <span className="text-[#C47B51]">₹588.00</span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-3 space-y-1">
            <div className="grid grid-cols-2 gap-1 text-[9px]">
              <button className="py-1 px-1.5 rounded bg-[#F5F2E9] border border-[#A7B6A6]/40 font-semibold hover:bg-[#E5E0D5]">
                Split Bill
              </button>
              <button className="py-1 px-1.5 rounded bg-[#F5F2E9] border border-[#A7B6A6]/40 font-semibold hover:bg-[#E5E0D5]">
                Hold Bill
              </button>
            </div>
            <button className="w-full py-1.5 rounded bg-[#193C32] text-[#FFFFFF] font-bold text-[10px] hover:bg-[#2A5C4D]">
              Complete Sale
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function KdsTicketMockup({ className = '' }) {
  return (
    <div className={`w-full max-w-[340px] rounded-xl border border-[#A7B6A6]/40 bg-[#193C32] text-[#F5F2E9] shadow-xl overflow-hidden font-inter ${className}`}>
      {/* KDS Header */}
      <div className="bg-[#132F27] px-3.5 py-2 flex items-center justify-between border-b border-[#2A5C4D]">
        <div className="flex items-center gap-1.5">
          <ChefHat size={14} className="text-[#C47B51]" />
          <span className="text-xs font-bold tracking-tight">KITCHEN DISPLAY (KDS)</span>
        </div>
        <span className="text-[10px] font-mono text-[#A7B6A6] flex items-center gap-1">
          <Clock size={11} /> 04m 12s
        </span>
      </div>

      {/* Ticket Body */}
      <div className="p-3.5 space-y-3">
        <div className="flex justify-between items-center pb-2 border-b border-[#2A5C4D]">
          <div>
            <div className="text-sm font-bold text-[#F5F2E9]">Order #1042</div>
            <div className="text-[10px] text-[#A7B6A6]">Dine-in &middot; Table 04</div>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#C47B51] text-[#FFFFFF] font-bold text-[10px] uppercase">
            In Prep
          </span>
        </div>

        {/* Line Items with Preparation Notes */}
        <div className="space-y-2 text-xs">
          <div className="p-2 rounded-lg bg-[#2A5C4D]/60 border border-[#3D7A66] flex items-start gap-2">
            <span className="w-5 h-5 rounded bg-[#193C32] font-bold flex items-center justify-center text-[10px] text-[#C47B51]">
              1
            </span>
            <div className="flex-1 leading-tight">
              <div className="font-semibold text-[#F5F2E9]">Single-Origin Flat White</div>
              <div className="text-[10px] text-amber-300 font-medium">★ Note: Oat milk, extra hot</div>
            </div>
            <input type="checkbox" className="rounded text-[#193C32] mt-0.5" checked readOnly />
          </div>

          <div className="p-2 rounded-lg bg-[#2A5C4D]/60 border border-[#3D7A66] flex items-start gap-2">
            <span className="w-5 h-5 rounded bg-[#193C32] font-bold flex items-center justify-center text-[10px] text-[#C47B51]">
              1
            </span>
            <div className="flex-1 leading-tight">
              <div className="font-semibold text-[#F5F2E9]">Avocado Sourdough Toast</div>
              <div className="text-[10px] text-amber-300 font-medium">★ Note: No chilli flakes</div>
            </div>
            <input type="checkbox" className="rounded text-[#193C32] mt-0.5" readOnly />
          </div>
        </div>

        {/* Action Button */}
        <button className="w-full py-2 rounded-lg bg-[#C47B51] hover:bg-[#B0653B] text-[#FFFFFF] font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm transition-colors">
          <CheckCircle size={14} />
          <span>Mark Order Ready</span>
        </button>
      </div>
    </div>
  );
}

export function ManagementDashboardMockup({ className = '' }) {
  return (
    <div className={`w-full max-w-[420px] rounded-xl border border-[#A7B6A6]/40 bg-[#FFFFFF] shadow-xl overflow-hidden font-inter text-[#252A27] ${className}`}>
      {/* Management Top Header */}
      <div className="bg-[#193C32] text-[#F5F2E9] px-4 py-2.5 flex items-center justify-between border-b border-[#132F27]">
        <div className="flex items-center gap-2">
          <Store size={14} className="text-[#C47B51]" />
          <span className="text-xs font-bold tracking-tight">MANAGEMENT CONSOLE</span>
        </div>
        <div className="text-[10px] px-2 py-0.5 bg-[#2A5C4D] rounded font-medium text-[#F5F2E9]">
          Indiranagar Flagship
        </div>
      </div>

      {/* KPI Cards */}
      <div className="p-3.5 space-y-3 bg-[#FAF8F3]">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 rounded-lg bg-[#FFFFFF] border border-[#E5E0D5] shadow-xs">
            <div className="text-[9px] font-semibold text-[#69726E] uppercase">Today's Sales</div>
            <div className="text-sm font-bold text-[#193C32] mt-0.5">₹48,250</div>
            <div className="text-[9px] text-emerald-700 font-medium">+18% vs avg</div>
          </div>
          <div className="p-2.5 rounded-lg bg-[#FFFFFF] border border-[#E5E0D5] shadow-xs">
            <div className="text-[9px] font-semibold text-[#69726E] uppercase">Tables Active</div>
            <div className="text-sm font-bold text-[#193C32] mt-0.5">14 / 20</div>
            <div className="text-[9px] text-[#C47B51] font-medium">70% Occupancy</div>
          </div>
          <div className="p-2.5 rounded-lg bg-[#FFFFFF] border border-[#E5E0D5] shadow-xs">
            <div className="text-[9px] font-semibold text-[#69726E] uppercase">GST Collected</div>
            <div className="text-sm font-bold text-[#193C32] mt-0.5">₹2,412</div>
            <div className="text-[9px] text-blue-700 font-medium">B2B Ready</div>
          </div>
        </div>

        {/* Live Inventory Recipe Deduction Alert */}
        <div className="p-2.5 rounded-lg bg-[#FFFFFF] border border-[#E5E0D5] space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-[#193C32] flex items-center gap-1.5">
              <Layers size={13} className="text-[#C47B51]" />
              Recipe Stock Auto-Deduction
            </span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold">
              Real-time
            </span>
          </div>
          <div className="space-y-1 text-[10px] text-[#69726E]">
            <div className="flex justify-between">
              <span>Arabica Espresso Beans</span>
              <span className="font-semibold text-[#252A27]">1.4 kg (34 cups remaining)</span>
            </div>
            <div className="w-full h-1.5 bg-[#E5E0D5] rounded-full overflow-hidden">
              <div className="w-[32%] h-full bg-[#C47B51] rounded-full" />
            </div>
          </div>
        </div>

        {/* Quick Outlet Selector */}
        <div className="flex items-center justify-between text-[10px] px-2.5 py-1.5 rounded-lg bg-[#FFFFFF] border border-[#E5E0D5]">
          <span className="text-[#69726E]">Multi-outlet Sync: <strong>2/2 Active</strong></span>
          <span className="font-semibold text-[#193C32] flex items-center gap-1">
            <span>Manage All Outlets</span>
            <ChevronRight size={12} />
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Connected Multi-Product Hero Composition showing how all 4 products operate together
 */
export function ConnectedHeroShowcase() {
  const [activeTab, setActiveTab] = useState('qr');

  return (
    <div className="w-full bg-[#193C32] rounded-2xl p-4 sm:p-6 lg:p-7 border border-[#2A5C4D] shadow-2xl text-[#F5F2E9]">
      {/* Showcase Control Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-5 border-b border-[#2A5C4D]/60">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#C47B51] animate-ping" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#A7B6A6]">
              Real-Time Platform Coordination
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-sora font-bold text-[#F5F2E9] mt-0.5">
            One Order Flowing Seamlessly Across 4 Terminals
          </h3>
        </div>

        {/* Interactive Tab Switcher */}
        <div className="flex items-center gap-1 bg-[#132F27] p-1 rounded-lg text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab('qr')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'qr'
                ? 'bg-[#193C32] text-[#F5F2E9] shadow-xs'
                : 'text-[#A7B6A6] hover:text-[#F5F2E9]'
            }`}
          >
            Guest QR
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pos')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'pos'
                ? 'bg-[#193C32] text-[#F5F2E9] shadow-xs'
                : 'text-[#A7B6A6] hover:text-[#F5F2E9]'
            }`}
          >
            POS Register
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('kds')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'kds'
                ? 'bg-[#193C32] text-[#F5F2E9] shadow-xs'
                : 'text-[#A7B6A6] hover:text-[#F5F2E9]'
            }`}
          >
            Kitchen KDS
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('management')}
            className={`px-3 py-1.5 rounded-md transition-all ${
              activeTab === 'management'
                ? 'bg-[#193C32] text-[#F5F2E9] shadow-xs'
                : 'text-[#A7B6A6] hover:text-[#F5F2E9]'
            }`}
          >
            Owner Hub
          </button>
        </div>
      </div>

      {/* Synchronized Step Indicator */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 py-4 text-xs border-b border-[#2A5C4D]/40">
        <div
          onClick={() => setActiveTab('qr')}
          className={`cursor-pointer p-2 rounded-lg transition-colors border ${
            activeTab === 'qr'
              ? 'border-[#C47B51] bg-[#2A5C4D]/60 text-[#F5F2E9]'
              : 'border-transparent text-[#A7B6A6] hover:text-[#F5F2E9]'
          }`}
        >
          <span className="font-bold text-[#C47B51]">01. Table QR</span>
          <p className="text-[10px] truncate mt-0.5">Guest places order</p>
        </div>
        <div
          onClick={() => setActiveTab('pos')}
          className={`cursor-pointer p-2 rounded-lg transition-colors border ${
            activeTab === 'pos'
              ? 'border-[#C47B51] bg-[#2A5C4D]/60 text-[#F5F2E9]'
              : 'border-transparent text-[#A7B6A6] hover:text-[#F5F2E9]'
          }`}
        >
          <span className="font-bold text-[#C47B51]">02. POS Register</span>
          <p className="text-[10px] truncate mt-0.5">Auto-synced to counter</p>
        </div>
        <div
          onClick={() => setActiveTab('kds')}
          className={`cursor-pointer p-2 rounded-lg transition-colors border ${
            activeTab === 'kds'
              ? 'border-[#C47B51] bg-[#2A5C4D]/60 text-[#F5F2E9]'
              : 'border-transparent text-[#A7B6A6] hover:text-[#F5F2E9]'
          }`}
        >
          <span className="font-bold text-[#C47B51]">03. Kitchen Display</span>
          <p className="text-[10px] truncate mt-0.5">Real-time timer &amp; notes</p>
        </div>
        <div
          onClick={() => setActiveTab('management')}
          className={`cursor-pointer p-2 rounded-lg transition-colors border ${
            activeTab === 'management'
              ? 'border-[#C47B51] bg-[#2A5C4D]/60 text-[#F5F2E9]'
              : 'border-transparent text-[#A7B6A6] hover:text-[#F5F2E9]'
          }`}
        >
          <span className="font-bold text-[#C47B51]">04. Management</span>
          <p className="text-[10px] truncate mt-0.5">Stock &amp; GST deducted</p>
        </div>
      </div>

      {/* Main Interactive Stage */}
      <div className="pt-6 flex justify-center items-center min-h-[360px]">
        {activeTab === 'qr' && (
          <div className="animate-fade-in w-full flex flex-col items-center">
            <QrOrderingMockup />
            <p className="text-center text-xs text-[#A7B6A6] mt-3">
              Mobile-first responsive storefront rendered directly inside customer mobile browser. No app download needed.
            </p>
          </div>
        )}

        {activeTab === 'pos' && (
          <div className="animate-fade-in w-full flex flex-col items-center">
            <PosRegisterMockup />
            <p className="text-center text-xs text-[#A7B6A6] mt-3">
              Cashier &amp; manager counter terminal. Handles offline synchronization, bill splitting, and thermal receipts.
            </p>
          </div>
        )}

        {activeTab === 'kds' && (
          <div className="animate-fade-in w-full flex flex-col items-center">
            <KdsTicketMockup />
            <p className="text-center text-xs text-[#A7B6A6] mt-3">
              Kitchen Display System running on standard tablets or kitchen monitors with prep countdown and audio chimes.
            </p>
          </div>
        )}

        {activeTab === 'management' && (
          <div className="animate-fade-in w-full flex flex-col items-center">
            <ManagementDashboardMockup />
            <p className="text-center text-xs text-[#A7B6A6] mt-3">
              Owner back-office console with ingredient deductions, automated GST breakdown, and multi-branch visibility.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
