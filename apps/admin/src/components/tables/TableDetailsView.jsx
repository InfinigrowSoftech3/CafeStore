import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Bell,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  Edit,
  ExternalLink,
  Hash,
  Link2,
  Loader2,
  MapPin,
  Monitor,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  ScanQrCode,
  Sparkles,
  Store,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { CafeLogo } from '@cafe/shared';
import { useTenant } from '../../context/TenantContext';
import { formatMoney } from '../../utils/money';

const SELECTABLE_STATUSES = [
  {
    key: 'AVAILABLE',
    label: 'Available',
    description: 'Ready for guests',
    icon: CheckCircle2,
    showGreenDot: true,
  },
  {
    key: 'OCCUPIED',
    label: 'Occupied',
    description: 'Guests seated',
    icon: Utensils,
    showGreenDot: false,
  },
  {
    key: 'RESERVED',
    label: 'Reserved',
    description: 'Booked ahead',
    icon: CalendarClock,
    showGreenDot: false,
  },
  {
    key: 'CLEANING',
    label: 'Cleaning',
    description: 'Needs turnaround',
    icon: Sparkles,
    showGreenDot: false,
  },
];

const STATUS_BADGE_MAP = {
  AVAILABLE: {
    label: 'Available',
    classes: 'bg-[#DCFCE7] text-[#047857] border-[#BBF7D0]',
    dot: 'bg-[#22C55E]',
  },
  OCCUPIED: {
    label: 'Occupied',
    classes: 'bg-emerald-50 text-[#065F46] border-[#E5E7EB]',
    dot: 'bg-[#065F46]',
  },
  WAITING_PAYMENT: {
    label: 'Bill Waiting',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
  },
  RESERVED: {
    label: 'Reserved',
    classes: 'bg-[#ECFDF5] text-[#111827] border-[#E5E7EB]',
    dot: 'bg-[#047857]',
  },
  CLEANING: {
    label: 'Cleaning',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    dot: 'bg-amber-500',
  },
  DISABLED: {
    label: 'Disabled',
    classes: 'bg-slate-100 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
  },
};

function CafeTableIllustration() {
  return (
    <svg
      viewBox="0 0 260 170"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-full w-full"
      aria-hidden="true"
    >
      <rect x="16" y="138" width="228" height="8" rx="4" fill="#043B27" fillOpacity="0.45" />
      {/* Pendant Lamp */}
      <line x1="130" y1="0" x2="130" y2="26" stroke="#DCFCE7" strokeOpacity="0.4" strokeWidth="2" />
      <path d="M108 42C108 31 118 24 130 24C142 24 152 31 152 42H108Z" fill="#DCFCE7" fillOpacity="0.22" stroke="#DCFCE7" strokeOpacity="0.45" strokeWidth="1.5" />
      <circle cx="130" cy="44" r="5" fill="#DCFCE7" fillOpacity="0.7" />

      {/* Left Chair */}
      <path d="M52 74C52 67.3726 57.3726 62 64 62H74C78.4183 62 82 65.5817 82 70V104H52V74Z" fill="#065F46" stroke="#DCFCE7" strokeOpacity="0.5" strokeWidth="1.5" />
      <rect x="52" y="102" width="40" height="8" rx="4" fill="#DCFCE7" fillOpacity="0.85" />
      <line x1="58" y1="110" x2="54" y2="140" stroke="#DCFCE7" strokeOpacity="0.65" strokeWidth="3" strokeLinecap="round" />
      <line x1="86" y1="110" x2="88" y2="140" stroke="#DCFCE7" strokeOpacity="0.65" strokeWidth="3" strokeLinecap="round" />

      {/* Right Chair */}
      <path d="M208 74C208 67.3726 202.627 62 196 62H186C181.582 62 178 65.5817 178 70V104H208V74Z" fill="#065F46" stroke="#DCFCE7" strokeOpacity="0.5" strokeWidth="1.5" />
      <rect x="168" y="102" width="40" height="8" rx="4" fill="#DCFCE7" fillOpacity="0.85" />
      <line x1="202" y1="110" x2="206" y2="140" stroke="#DCFCE7" strokeOpacity="0.65" strokeWidth="3" strokeLinecap="round" />
      <line x1="174" y1="110" x2="172" y2="140" stroke="#DCFCE7" strokeOpacity="0.65" strokeWidth="3" strokeLinecap="round" />

      {/* Bistro Table */}
      <rect x="86" y="84" width="88" height="9" rx="4.5" fill="#FFFFFF" />
      <rect x="126" y="93" width="8" height="44" rx="2" fill="#DCFCE7" fillOpacity="0.8" />
      <rect x="106" y="135" width="48" height="6" rx="3" fill="#DCFCE7" fillOpacity="0.9" />

      {/* Coffee Cup & Standee on Table */}
      <rect x="102" y="70" width="16" height="14" rx="3" fill="#22C55E" />
      <path d="M118 73H121C122.657 73 124 74.3431 124 76C124 77.6569 122.657 79 121 79H118" stroke="#DCFCE7" strokeWidth="1.5" />
      <path d="M138 66L146 66L150 84H134L138 66Z" fill="#DCFCE7" />
      <rect x="139" y="70" width="6" height="6" rx="1" fill="#047857" />
    </svg>
  );
}

export default function TableDetailsView({
  isOpen,
  table,
  currency = '₹',
  tenantName = '',
  loading = false,
  error = '',
  onClose,
  onNavigateNotifications,
  onNavigateProfile,
  onStatusChange,
  onMarkAvailable,
  onClearTab,
  onDownloadQr,
  onRegenerateQr,
  onOpenPos,
  onEditTable,
  onRetry,
}) {
  const tenant = useTenant();
  const displayCafeName = (tenant?.name && tenant.name !== 'Café') ? tenant.name : (tenantName || 'Café');
  const [heroImageFailed, setHeroImageFailed] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(null);
  const [markingAvailable, setMarkingAvailable] = useState(false);
  const [clearingAction, setClearingAction] = useState(null);
  const [regeneratingQr, setRegeneratingQr] = useState(false);
  const [printingStandee, setPrintingStandee] = useState(false);

  // Reset transient states when switching tables
  useEffect(() => {
    setCopiedUrl(false);
    setUpdatingStatus(null);
    setMarkingAvailable(false);
    setClearingAction(null);
    setRegeneratingQr(false);
  }, [table?._id]);

  // Escape key closes Table Details (unless an inner modal above z-50 is open)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        const openDialog = document.querySelector('[data-table-modal="true"]');
        if (!openDialog) {
          onClose?.();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Lock background scroll when dashboard overlay is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow || 'unset';
    };
  }, [isOpen]);

  // Cleanup print class on afterprint or unmount
  useEffect(() => {
    const cleanupPrint = () => {
      document.body.classList.remove('printing-table-standee');
      setPrintingStandee(false);
    };
    window.addEventListener('afterprint', cleanupPrint);
    return () => {
      window.removeEventListener('afterprint', cleanupPrint);
      document.body.classList.remove('printing-table-standee');
    };
  }, []);

  if (!isOpen) return null;

  const effectiveStatus = table?.effectiveStatus || table?.status || 'AVAILABLE';
  const statusBadge = STATUS_BADGE_MAP[effectiveStatus] || STATUS_BADGE_MAP.AVAILABLE;
  const activeOrdersCount = Number(table?.activeOrdersCount || 0);
  const currentBillAmount = Number(table?.currentBillAmount || 0);
  const hasOpenTab =
    currentBillAmount > 0 ||
    activeOrdersCount > 0 ||
    ['OCCUPIED', 'WAITING_PAYMENT'].includes(effectiveStatus);

  const handleStatusSelect = async (nextStatus) => {
    if (!table?._id || updatingStatus || nextStatus === effectiveStatus) return;
    setUpdatingStatus(nextStatus);
    try {
      await onStatusChange?.(table._id, nextStatus);
    } finally {
      setUpdatingStatus(null);
    }
  };

  const handleMarkAvailableClick = async () => {
    if (!table?._id || markingAvailable) return;
    setMarkingAvailable(true);
    try {
      await onMarkAvailable?.(table._id);
    } finally {
      setMarkingAvailable(false);
    }
  };

  const handleClearTabClick = async (action) => {
    if (!table?._id || clearingAction) return;
    setClearingAction(action);
    try {
      await onClearTab?.(table._id, action);
    } finally {
      setClearingAction(null);
    }
  };

  const handleCopyUrl = async () => {
    const url = table?.qrUrl;
    if (!url) {
      toast.error('Customer menu URL is not available yet.');
      return;
    }
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedUrl(true);
      toast.success('Customer menu URL copied to clipboard!');
      setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      toast.error('Unable to copy URL. Please copy it manually.');
    }
  };

  const handleRegenerateClick = async () => {
    if (!table?._id || regeneratingQr) return;
    setRegeneratingQr(true);
    try {
      await onRegenerateQr?.(table);
    } finally {
      setRegeneratingQr(false);
    }
  };

  const handleDownloadClick = () => {
    if (!table?.qrCode) {
      toast.error('QR image is not generated yet.');
      return;
    }
    onDownloadQr?.(table);
  };

  const handlePrintStandee = () => {
    if (!table?.qrCode) {
      toast.error('QR code is required to print the standee.');
      return;
    }
    setPrintingStandee(true);
    document.body.classList.add('printing-table-standee');
    requestAnimationFrame(() => {
      window.print();
      // Fallback cleanup in case afterprint doesn't fire in some environments
      setTimeout(() => {
        document.body.classList.remove('printing-table-standee');
        setPrintingStandee(false);
      }, 1000);
    });
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={table ? `Table ${table.tableNumber} Details` : 'Table Details'}
        className="fixed inset-0 z-50 flex flex-col overflow-x-hidden overflow-y-auto bg-[#ECFDF5] text-[#111827] touch-scroll"
      >
        {/* 3. Header and Navigation */}
        <header className="sticky top-0 z-20 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-sm">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            {/* Left: Dynamic Café Logo, Name, Subtitle + Breadcrumb */}
            <div className="flex min-w-0 items-center gap-3 sm:gap-5">
              <div className="flex items-center gap-2.5 shrink-0">
                <CafeLogo tenant={tenant} name={displayCafeName} size={40} />
                <div className="leading-tight">
                  <div className="font-display text-base font-bold tracking-tight text-[#111827]">
                    {displayCafeName}
                  </div>
                  <div className="text-[11px] font-medium text-[#64748B]">
                    POS &amp; Café Management
                  </div>
                </div>
              </div>

              <div className="hidden h-7 w-px bg-[#E5E7EB] md:block" aria-hidden="true" />

              {/* Breadcrumb Navigation */}
              <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-sm md:flex">
                <button
                  type="button"
                  onClick={onClose}
                  className="font-medium text-[#64748B] transition-colors duration-200 hover:text-[#047857] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#065F46] rounded-md px-1 py-0.5"
                >
                  Tables
                </button>
                <ChevronRight size={14} className="text-[#64748B]/70" aria-hidden="true" />
                <span className="font-semibold text-[#047857]">Table Details</span>
              </nav>
            </div>

            {/* Right: Notification, Profile/Cafe, Close */}
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateNotifications?.()}
                aria-label="Notifications"
                title="View Live Orders & Notifications"
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-[#111827] transition-all duration-200 hover:border-[#065F46]/50 hover:bg-[#ECFDF5] hover:text-[#047857]"
              >
                <Bell size={18} />
                {activeOrdersCount > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#22C55E]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onNavigateProfile?.()}
                aria-label="Cafe profile"
                title={tenantName ? `${tenantName} Profile` : 'Profile'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#DCFCE7]/60 text-[#047857] transition-all duration-200 hover:border-[#065F46]/50 hover:bg-[#DCFCE7]"
              >
                <Store size={18} />
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close table details"
                title="Close (Esc)"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E5E7EB] bg-white text-[#64748B] transition-all duration-200 hover:border-[#047857]/40 hover:bg-[#ECFDF5] hover:text-[#111827]"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Mobile Breadcrumb strip */}
          <div className="border-t border-[#E5E7EB]/70 bg-[#ECFDF5]/70 px-4 py-2 md:hidden">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={onClose}
                className="font-medium text-[#64748B] hover:text-[#047857]"
              >
                Tables
              </button>
              <ChevronRight size={12} className="text-[#64748B]" aria-hidden="true" />
              <span className="font-semibold text-[#047857]">Table Details</span>
            </nav>
          </div>
        </header>

        {/* Main Container */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {loading && !table ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center gap-3 rounded-2xl border border-[#E5E7EB] bg-white p-8 shadow-xs">
              <Loader2 size={32} className="animate-spin text-[#047857]" />
              <p className="text-sm font-medium text-[#64748B]">Loading table details...</p>
            </div>
          ) : error && !table ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center shadow-xs">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
                <AlertCircle size={24} />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-[#111827]">
                  Unable to load table details
                </h2>
                <p className="text-sm text-[#64748B]">{error}</p>
              </div>
              <div className="flex items-center gap-3">
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="rounded-xl bg-[#047857] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#065F46]"
                  >
                    Try Again
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-sm font-semibold text-[#111827] transition hover:bg-[#ECFDF5]"
                >
                  Back to Tables
                </button>
              </div>
            </div>
          ) : !table ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center gap-4 rounded-2xl border border-[#E5E7EB] bg-white p-8 text-center shadow-xs">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#047857]">
                <QrCode size={24} />
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-[#111827]">
                  Table not found
                </h2>
                <p className="text-sm text-[#64748B]">
                  This table may have been removed or reassigned.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#047857] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#065F46]"
              >
                Back to Tables
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* 4. Table Information Hero Section */}
              <section
                aria-label="Table overview"
                className="relative overflow-hidden rounded-[18px] p-6 text-[var(--color-primary-foreground,#FFFFFF)] shadow-sm sm:p-8"
                style={{ background: 'var(--sidebar-active-background, linear-gradient(135deg, #047857, #065F46))' }}
              >
                {/* Subtle Decorative Shapes */}
                <div
                  className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full bg-white/[0.05]"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute -bottom-20 right-1/4 h-56 w-56 rounded-full border border-white/[0.08]"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute left-1/3 top-6 h-24 w-24 rounded-full bg-[#22C55E]/[0.08]"
                  aria-hidden="true"
                />

                <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                  {/* Left: Table Details Info */}
                  <div className="min-w-0 space-y-4">
                    <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-[#DCFCE7]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
                      <span>Table Details</span>
                      {tenantName && tenantName !== 'Café' && (
                        <>
                          <span className="text-white/40">·</span>
                          <span className="truncate max-w-[160px] text-white/90">{tenantName}</span>
                        </>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-3">
                        <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                          Table {table.tableNumber}
                        </h1>
                        {table.label && (
                          <span className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-medium text-[#DCFCE7]">
                            {table.label}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs sm:text-sm font-medium text-white">
                        <Users size={15} className="text-[#DCFCE7]" aria-hidden="true" />
                        <span>{table.seats || 4} Seats</span>
                      </div>

                      <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs sm:text-sm font-medium text-white">
                        <MapPin size={15} className="text-[#DCFCE7]" aria-hidden="true" />
                        <span>{table.floor || 'Ground Floor'}</span>
                      </div>

                      <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs sm:text-sm font-medium text-white">
                        <Hash size={15} className="text-[#DCFCE7]" aria-hidden="true" />
                        <span>Table {table.tableNumber}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Cafe Table & Chair Illustration / Interior Photograph */}
                  <div className="shrink-0">
                    <div className="relative h-36 w-full overflow-hidden rounded-2xl border border-white/15 bg-[#043B27]/60 shadow-sm sm:h-40 md:w-64 lg:w-72">
                      {!heroImageFailed ? (
                        <>
                          <img
                            src="/images/cafe-hero-clean.jpg"
                            alt="Cafe table and seating interior"
                            className="h-full w-full object-cover object-center"
                            onError={() => setHeroImageFailed(true)}
                          />
                          <div
                            className="absolute inset-0 bg-gradient-to-t from-[#047857]/70 via-[#047857]/15 to-transparent"
                            aria-hidden="true"
                          />
                          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] font-medium text-white/95">
                            <span className="rounded-md bg-[#047857]/80 px-2 py-0.5 backdrop-blur-xs border border-white/15">
                              {table.shape ? `${table.shape.charAt(0).toUpperCase()}${table.shape.slice(1)} Table` : 'Dining Table'}
                            </span>
                            <span className="text-[#DCFCE7]">
                              {table.floor || 'Ground Floor'}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="flex h-full w-full items-center justify-center p-3">
                          <CafeTableIllustration />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </section>

              {/* 5. Current Status & 6. Live Tab Summary */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* 5. Current Status Section */}
                <section
                  aria-label="Current Status"
                  className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xs lg:col-span-7 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E5E7EB]/70">
                      <div>
                        <h2 className="font-display text-base font-bold text-[#111827]">
                          Current Status
                        </h2>
                        <p className="mt-0.5 text-xs text-[#64748B]">
                          Update table availability in real time across floor &amp; POS
                        </p>
                      </div>

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusBadge.classes}`}
                      >
                        <span className={`h-2 w-2 rounded-full ${statusBadge.dot}`} />
                        <span>{statusBadge.label}</span>
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                      {SELECTABLE_STATUSES.map(({ key, label, description, icon: Icon, showGreenDot }) => {
                        const isSelected = effectiveStatus === key;
                        const isLoadingThis = updatingStatus === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => handleStatusSelect(key)}
                            disabled={Boolean(updatingStatus)}
                            aria-pressed={isSelected}
                            className={`group relative flex flex-col items-start justify-between rounded-xl border p-3.5 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary,#065F46)] disabled:cursor-wait ${
                              isSelected
                                ? 'border-[var(--color-primary,#047857)] bg-[var(--color-primary,#047857)] text-[var(--color-primary-foreground,#FFFFFF)] shadow-xs'
                                : 'border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--color-text-primary,#111827)] hover:border-[var(--color-primary,#065F46)] hover:bg-[var(--color-primary-soft,#ECFDF5)]'
                            }`}
                          >
                            <div className="flex w-full items-center justify-between gap-2">
                              <span
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors duration-200 ${
                                  isSelected
                                    ? 'bg-white/15 text-white'
                                    : 'bg-[var(--color-primary-soft,#ECFDF5)] text-[var(--color-primary,#047857)] group-hover:bg-[var(--color-primary-soft,#DCFCE7)]'
                                }`}
                              >
                                {isLoadingThis ? (
                                  <Loader2 size={16} className="animate-spin" />
                                ) : (
                                  <Icon size={16} />
                                )}
                              </span>

                              {showGreenDot && (
                                <span
                                  className={`h-2.5 w-2.5 rounded-full ${
                                    isSelected
                                      ? 'bg-[#22C55E] ring-2 ring-white/30'
                                      : 'bg-[#047857]'
                                  }`}
                                  aria-hidden="true"
                                />
                              )}
                            </div>

                            <div className="mt-3">
                              <div
                                className={`text-sm font-bold leading-tight ${
                                  isSelected ? 'text-white' : 'text-[#111827]'
                                }`}
                              >
                                {label}
                              </div>
                              <div
                                className={`mt-0.5 text-[11px] leading-snug ${
                                  isSelected ? 'text-[#DCFCE7]' : 'text-[#64748B]'
                                }`}
                              >
                                {description}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {effectiveStatus === 'CLEANING' && onMarkAvailable && (
                    <div className="mt-4 pt-4 border-t border-[#E5E7EB]/70">
                      <button
                        type="button"
                        onClick={handleMarkAvailableClick}
                        disabled={markingAvailable}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#047857] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-all duration-200 hover:bg-[#065F46] disabled:opacity-60"
                      >
                        {markingAvailable ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <CheckCircle2 size={15} />
                        )}
                        <span>Mark Available &amp; Cleaned</span>
                      </button>
                    </div>
                  )}
                </section>

                {/* 6. Live Tab Summary */}
                <section
                  aria-label="Live Tab Summary"
                  className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xs lg:col-span-5 flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#047857]">
                          <Receipt size={18} />
                        </span>
                        <h2 className="font-display text-base font-bold text-[#111827]">
                          Live Tab Summary
                        </h2>
                      </div>
                      <span className="rounded-full border border-[#E5E7EB] bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#047857]">
                        {activeOrdersCount} active
                      </span>
                    </div>

                    {/* Soft Mint-Green Highlighted Total Amount Box */}
                    <div className="rounded-xl border border-[#22C55E]/25 bg-[#DCFCE7] px-5 py-4">
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#065F46]">
                        Total Amount
                      </div>
                      <div className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#047857] tabular-nums">
                        {formatMoney(currentBillAmount, currency)}
                      </div>
                    </div>

                    <p className="text-sm text-[#64748B]">
                      <span className="font-semibold text-[#111827]">{activeOrdersCount}</span>{' '}
                      active order{activeOrdersCount === 1 ? '' : 's'} currently assigned to this table.
                    </p>

                    {(table.currentCustomer?.name || table.activeSession?.id || (effectiveStatus === 'RESERVED' && table.reservation?.customerName)) && (
                      <div className="rounded-xl border border-[#E5E7EB] bg-[#ECFDF5] px-3.5 py-2.5 text-xs space-y-1">
                        {table.currentCustomer?.name && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#64748B]">Guest</span>
                            <span className="font-semibold text-[#111827] truncate">
                              {table.currentCustomer.name}
                              {table.currentCustomer.phone ? ` (${table.currentCustomer.phone})` : ''}
                            </span>
                          </div>
                        )}
                        {(table.activeSession?._id || table.activeSession?.id || table.currentSessionId) && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#64748B]">Session ID</span>
                            <span className="font-mono text-[11px] font-semibold text-[#047857]">
                              {String(table.activeSession?._id || table.activeSession?.id || table.currentSessionId).slice(-8)}
                            </span>
                          </div>
                        )}
                        {effectiveStatus === 'RESERVED' && table.reservation?.customerName && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#64748B]">Reserved For</span>
                            <span className="font-semibold text-[#111827]">
                              {table.reservation.customerName}
                              {table.reservation.partySize ? ` (${table.reservation.partySize}p)` : ''}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {Array.isArray(table.activeOrders) && table.activeOrders.length > 0 && (
                      <div className="space-y-1.5 rounded-xl border border-[#E5E7EB] bg-[#ECFDF5] p-3">
                        {table.activeOrders.slice(0, 3).map((ord) => (
                          <div
                            key={ord._id}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="truncate font-semibold text-[#111827]">
                              #{ord.orderNumber || String(ord._id).slice(-5)}
                              {ord.itemsSummary ? ` · ${ord.itemsSummary}` : ''}
                            </span>
                            <span className="shrink-0 font-bold text-[#047857] tabular-nums">
                              {formatMoney(ord.total, currency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {hasOpenTab && onClearTab && (
                    <div className="mt-4 pt-4 border-t border-[#E5E7EB]/70">
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleClearTabClick('settle')}
                          disabled={Boolean(clearingAction)}
                          title="Mark all orders paid and free table"
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#047857] px-3 py-2.5 text-xs font-semibold text-white transition-all duration-200 hover:bg-[#065F46] disabled:opacity-60"
                        >
                          {clearingAction === 'settle' ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <CheckCircle2 size={14} />
                          )}
                          <span>Settle &amp; Free</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleClearTabClick('cancel')}
                          disabled={Boolean(clearingAction)}
                          title="Cancel remaining orders and free table"
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-semibold text-red-700 transition-all duration-200 hover:bg-red-100 disabled:opacity-60"
                        >
                          {clearingAction === 'cancel' ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <X size={14} />
                          )}
                          <span>Cancel &amp; Free</span>
                        </button>
                      </div>
                    </div>
                  )}
                </section>
              </div>

              {/* 7. Table QR Standee Section + 8. Customer Menu URL Section */}
              <section
                aria-label="Table QR Standee"
                className="rounded-2xl border border-[#E5E7EB] bg-white p-6 shadow-xs space-y-6"
              >
                <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
                  {/* Left Column */}
                  <div className="space-y-4 lg:col-span-5">
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#047857]">
                      <ScanQrCode size={22} />
                    </div>

                    <div className="space-y-1.5">
                      <h2 className="font-display text-xl font-bold text-[#111827]">
                        Table QR Standee
                      </h2>
                      <p className="text-sm leading-relaxed text-[#64748B]">
                        Scan this QR code to open the menu and place an order for Table {table.tableNumber}.
                      </p>
                    </div>

                    <div className="flex items-start gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#ECFDF5] px-4 py-3 text-xs font-medium text-[#111827]">
                      <QrCode size={16} className="mt-0.5 shrink-0 text-[#065F46]" aria-hidden="true" />
                      <span>Use this QR at your table standee (Printable / Digital).</span>
                    </div>
                  </div>

                  {/* Center Column: Actual Dynamically Generated QR Code */}
                  <div className="flex flex-col items-center justify-center lg:col-span-4">
                    <div className="rounded-2xl border border-[#065F46]/35 bg-white p-4 shadow-sm transition-transform duration-200 hover:scale-[1.01]">
                      {table.qrCode ? (
                        <img
                          src={table.qrCode}
                          alt={`Table ${table.tableNumber} QR code`}
                          className="h-44 w-44 rounded-xl object-contain sm:h-48 sm:w-48"
                        />
                      ) : (
                        <div className="flex h-44 w-44 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#E5E7EB] bg-[#ECFDF5] text-[#64748B] sm:h-48 sm:w-48">
                          <QrCode size={48} className="text-[#065F46]/50" />
                          <span className="text-xs font-medium">QR Unavailable</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Action Buttons */}
                  <div className="flex flex-col gap-3 lg:col-span-3">
                    {table.qrUrl ? (
                      <a
                        href={table.qrUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#047857] px-4 py-3 text-sm font-semibold text-white shadow-xs transition-all duration-200 hover:bg-[#065F46]"
                      >
                        <ExternalLink size={16} />
                        <span>Test Menu</span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#047857]/50 px-4 py-3 text-sm font-semibold text-white cursor-not-allowed"
                      >
                        <ExternalLink size={16} />
                        <span>Test Menu</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleDownloadClick}
                      disabled={!table.qrCode}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#065F46]/40 bg-white px-4 py-3 text-sm font-semibold text-[#047857] transition-all duration-200 hover:border-[#047857] hover:bg-[#DCFCE7]/50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Download size={16} />
                      <span>Download QR</span>
                    </button>

                    <button
                      type="button"
                      onClick={handlePrintStandee}
                      disabled={!table.qrCode}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#065F46]/40 bg-white px-4 py-3 text-sm font-semibold text-[#047857] transition-all duration-200 hover:border-[#047857] hover:bg-[#DCFCE7]/50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Printer size={16} />
                      <span>Print Standee</span>
                    </button>
                  </div>
                </div>

                {/* 8. Customer Menu URL Section */}
                <div className="border-t border-[#E5E7EB] pt-5">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Customer Menu URL
                  </div>
                  <div className="flex flex-col items-stretch gap-2.5 rounded-xl border border-[#E5E7EB] bg-[#ECFDF5] p-2.5 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-2.5 px-1.5 py-1">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#DCFCE7] text-[#047857]">
                        <Link2 size={16} />
                      </span>
                      <span
                        className="min-w-0 flex-1 truncate font-mono text-xs sm:text-sm text-[#111827] select-all"
                        title={table.qrUrl || 'Menu URL unavailable'}
                      >
                        {table.qrUrl || 'Customer menu URL will appear after QR generation'}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCopyUrl}
                        disabled={!table.qrUrl}
                        className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 text-xs font-semibold text-[#111827] transition-all duration-200 hover:border-[#065F46] hover:text-[#047857] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {copiedUrl ? (
                          <>
                            <Check size={14} className="text-[#047857]" />
                            <span className="text-[#047857]">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy size={14} className="text-[#64748B]" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleRegenerateClick}
                        disabled={regeneratingQr}
                        className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border border-[#065F46]/35 bg-white px-3.5 py-2 text-xs font-semibold text-[#047857] transition-all duration-200 hover:border-[#047857] hover:bg-[#DCFCE7]/50 disabled:cursor-wait disabled:opacity-60"
                      >
                        <RefreshCw
                          size={14}
                          className={regeneratingQr ? 'animate-spin' : ''}
                        />
                        <span>{regeneratingQr ? 'Regenerating...' : 'Regenerate'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* 9. Bottom Action Bar */}
              <section
                aria-label="Table primary actions"
                className="flex flex-col items-stretch gap-3 pt-1 sm:flex-row sm:items-center"
              >
                <button
                  type="button"
                  onClick={() => onOpenPos?.(table)}
                  className="inline-flex flex-1 items-center justify-center gap-2.5 rounded-xl px-6 py-3.5 text-sm font-bold text-[var(--color-primary-foreground,#FFFFFF)] shadow-sm transition-all duration-200 hover:opacity-95 hover:shadow-md active:scale-[0.99] cursor-pointer"
                  style={{ background: 'var(--sidebar-active-background, linear-gradient(135deg, #047857, #065F46))' }}
                >
                  <Monitor size={18} className="text-current" />
                  <span>Open in POS Terminal</span>
                </button>

                <button
                  type="button"
                  onClick={() => onEditTable?.(table)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--color-primary,#065F46)]/40 bg-[var(--color-surface,#FFFFFF)] px-6 py-3.5 text-sm font-semibold text-[var(--color-primary,#047857)] shadow-xs transition-all duration-200 hover:border-[var(--color-primary,#047857)] hover:bg-[var(--color-primary-soft,#DCFCE7)] sm:w-auto cursor-pointer"
                >
                  <Edit size={16} />
                  <span>Edit Table</span>
                </button>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* Print-only Standee Portal */}
      {printingStandee &&
        table &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="table-standee-print-sheet hidden print:flex min-h-screen w-full items-center justify-center bg-white p-8">
            <div className="w-full max-w-md rounded-3xl border-2 border-[#047857] bg-white p-8 text-center">
              <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full bg-[#DCFCE7] px-4 py-1 text-xs font-bold uppercase tracking-wider text-[#047857]">
                {displayCafeName}
              </div>
              <h1 className="font-display text-4xl font-extrabold text-[#111827]">
                Table {table.tableNumber}
              </h1>
              <p className="mt-1 text-sm font-medium text-[#64748B]">
                {table.seats || 4} Seats · {table.floor || 'Ground Floor'}
              </p>
              <div className="my-6 inline-block rounded-2xl border-2 border-[#065F46] bg-white p-4">
                <img
                  src={table.qrCode}
                  alt={`Table ${table.tableNumber} QR`}
                  className="h-64 w-64 object-contain"
                />
              </div>
              <p className="text-base font-bold text-[#047857]">
                Scan to View Menu &amp; Order
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Point your phone camera at the QR code above
              </p>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
