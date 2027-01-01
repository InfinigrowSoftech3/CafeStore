import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Download, Loader2, Printer, Share2, Phone, Mail } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../services/api';
import useCartStore from '../../context/cartStore';
import { downloadPdf } from '../../utils/download';
import { useTenant } from '../../context/TenantContext';
import usePageMeta from '../../hooks/usePageMeta';
import { CafeLogo } from '@cafe/shared';

const money = (value, currency = 'INR') => new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
}).format(Number(value || 0));

function formatInternationalTel(phone) {
  if (!phone) return '';
  const clean = phone.replace(/[^\d+]/g, '');
  if (!clean) return '';
  if (clean.startsWith('+')) return `tel:${clean}`;
  if (clean.length === 10) return `tel:+91${clean}`;
  return `tel:+${clean}`;
}

export default function ReceiptPage() {
  const tenant = useTenant();

  usePageMeta({
    title: 'Tax Invoice & Official Digital Receipt',
    description: 'View and download your official itemized GST tax invoice and digital payment receipt for your recent café dining orders.',
  });

  const { orderId } = useParams();
  const [searchParams] = useSearchParams();
  const accessToken = searchParams.get('accessToken') || '';
  const { diningSessionToken } = useCartStore();
  const sessionReceipt = !orderId;
  const [receipt, setReceipt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const loadReceipt = async () => {
      if ((sessionReceipt && !diningSessionToken) || (!sessionReceipt && !accessToken)) {
        setLoading(false);
        return;
      }
      try {
        const endpoint = sessionReceipt
          ? `/session/bill/receipt-data?diningSessionToken=${encodeURIComponent(diningSessionToken)}`
          : `/orders/${orderId}/receipt-data?accessToken=${encodeURIComponent(accessToken)}`;
        const response = await api.get(endpoint);
        setReceipt(response.data.receipt);
      } catch (error) {
        toast.error(error.message || 'Unable to load receipt. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    loadReceipt();
  }, [accessToken, diningSessionToken, orderId, sessionReceipt]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const endpoint = sessionReceipt
        ? `/session/bill/receipt?diningSessionToken=${encodeURIComponent(diningSessionToken)}`
        : `/orders/${orderId}/receipt?accessToken=${encodeURIComponent(accessToken)}`;
      const response = await api.get(endpoint, { responseType: 'blob' });
      const slug = (tenant.slug || tenant.name || 'cafe').toLowerCase().replace(/[^a-z0-9]/g, '-');
      downloadPdf(response.data, `${slug}-${receipt.receiptNumber}.pdf`);
    } catch (error) {
      toast.error(error.message || 'Unable to generate receipt. Please try again.');
    } finally {
      setDownloading(false);
    }
  };

  const shareReceipt = async () => {
    const url = window.location.href;
    if (navigator.share) {
      await navigator.share({ title: `${receipt.tenant?.name || 'Café'} receipt ${receipt.receiptNumber}`, url });
    } else {
      await navigator.clipboard.writeText(url);
      toast.success('Receipt link copied to clipboard.');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-theme-background">
        <Loader2 className="animate-spin text-theme-primary-text" size={32} />
      </div>
    );
  }

  if (!receipt) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-theme-background p-8 text-center">
        <p className="font-display text-2xl font-bold text-theme-primary-text">
          Order receipt not found.
        </p>
        <p className="text-sm text-theme-text-secondary max-w-sm">
          Please check your order confirmation link or return to the menu.
        </p>
        <Link to="/menu" className="btn-primary min-h-[44px] inline-flex items-center justify-center px-6 rounded-full shadow-sm">
          Back to Menu
        </Link>
      </div>
    );
  }

  return (
    <div className="receipt-page min-h-[100dvh] bg-theme-background text-theme-text-primary px-3 py-6 print:bg-white print:text-black">
      <div className="receipt-actions mx-auto mb-5 flex max-w-md flex-wrap items-center justify-between gap-2.5">
        <Link
          to="/orders"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-theme-border bg-theme-surface px-4 py-2 text-sm font-semibold text-theme-text-primary hover:bg-theme-surface-elevated transition shadow-2xs"
        >
          <ArrowLeft size={16} />
          <span>My Orders</span>
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-theme-border bg-theme-surface px-3.5 py-2 text-sm font-semibold text-theme-text-primary hover:bg-theme-surface-elevated transition shadow-2xs"
          >
            <Printer size={16} />
            <span>Print</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-theme-primary px-4 py-2 text-sm font-bold text-theme-primary-foreground disabled:opacity-60 hover:bg-theme-primary-hover transition shadow-2xs"
          >
            <Download size={16} />
            <span>{downloading ? 'Preparing...' : 'Download'}</span>
          </button>
          <button
            type="button"
            onClick={shareReceipt}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-theme-border bg-theme-surface px-3.5 py-2 text-sm font-semibold text-theme-text-primary hover:bg-theme-surface-elevated transition shadow-2xs"
          >
            <Share2 size={16} />
            <span>Share</span>
          </button>
        </div>
      </div>

      <article className="receipt-sheet mx-auto max-w-md bg-theme-surface border border-theme-border px-5 py-7 shadow-sm rounded-3xl print:bg-white print:text-black print:border-neutral-300">
        <header className="border-b border-theme-divider pb-6 text-center print:border-neutral-300">
          <CafeLogo
            tenant={tenant}
            logoUrl={receipt.tenant?.logoUrl || tenant?.logoUrl}
            logoConfig={receipt.tenant?.logoConfig || tenant?.branding?.logoConfig}
            logoSettings={receipt.tenant?.logoSettings || tenant?.branding?.logoSettings}
            name={receipt.tenant?.name || tenant?.name || 'Café'}
            size={48}
            className="mx-auto mb-3"
          />
          <p className="font-display text-3xl font-bold tracking-[0.08em] text-theme-primary-text print:text-black">
            {receipt.tenant?.name || 'Café'}
          </p>
          <p className="mt-1 text-xs font-bold tracking-[0.2em] text-theme-text-muted uppercase print:text-neutral-600">
            FINE COFFEE &amp; ARTISANAL DINING
          </p>
          <div className="mt-3 text-xs text-theme-text-secondary space-y-1 print:text-neutral-700">
            {receipt.tenant?.address && <p>{receipt.tenant.address}</p>}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {receipt.tenant?.contactPhone && (
                <a href={formatInternationalTel(receipt.tenant.contactPhone)} className="text-theme-primary-text font-medium hover:underline print:text-black">
                  {receipt.tenant.contactPhone}
                </a>
              )}
              {receipt.tenant?.gstNumber && <span>· GSTIN: {receipt.tenant.gstNumber}</span>}
            </div>
          </div>
          <p className="mt-5 font-mono text-sm font-bold text-theme-text-primary bg-theme-surface-elevated py-1 rounded-full inline-block px-3.5 border border-theme-border print:bg-neutral-100 print:text-black print:border-neutral-300">
            {receipt.receiptNumber}
          </p>
        </header>

        <section className="grid gap-4 border-b border-theme-divider py-6 text-sm print:border-neutral-300">
          <div className="space-y-2">
            <Info label="Order" value={receipt.orderNumbers.join(', ')} />
            <Info label="Table" value={String(receipt.tableNumber || '-').padStart(2, '0')} />
            <Info label="Order status" value={receipt.orderStatus} />
          </div>
          <div className="space-y-2">
            <Info label="Date" value={receipt.date} />
            <Info label="Time" value={receipt.time} />
            {receipt.customer && <Info label="Customer" value={receipt.customer} />}
            {receipt.phone && <Info label="Phone" value={receipt.phone} />}
          </div>
        </section>

        <section className="py-6 overflow-x-auto">
          <div className="grid grid-cols-[1fr_2.5rem_5rem] border-b border-theme-divider pb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-theme-text-muted print:border-neutral-300 print:text-neutral-600">
            <span>Item</span>
            <span className="text-center">Qty</span>
            <span className="text-right">Amount</span>
          </div>
          <div className="divide-y divide-theme-divider print:divide-neutral-200">
            {receipt.items.map((item, index) => (
              <div key={`${item.orderNumber}-${item.name}-${index}`} className="grid grid-cols-[1fr_2.5rem_5rem] gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold text-theme-text-primary print:text-black">{item.name}</p>
                  {item.variant && <p className="mt-0.5 text-xs text-theme-text-secondary print:text-neutral-600">+ Size: {item.variant.name}</p>}
                  {item.addons?.map((addon) => <p key={addon.name} className="text-xs text-theme-text-secondary print:text-neutral-600">+ Add-on: {addon.name}</p>)}
                  {item.specialInstructions && <p className="text-xs italic text-theme-text-muted print:text-neutral-500">Note: {item.specialInstructions}</p>}
                </div>
                <span className="text-center text-theme-text-secondary font-medium print:text-neutral-700">{item.quantity}</span>
                <span className="text-right font-bold text-theme-text-primary print:text-black">{money(item.itemTotal, receipt.tenant?.currency)}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="ml-auto max-w-sm border-t border-theme-divider pt-4 text-sm print:border-neutral-300">
          <SummaryRow label="Subtotal" value={receipt.subtotal} currency={receipt.tenant?.currency} />
          {receipt.discount > 0 && <SummaryRow label="Discount" value={-receipt.discount} currency={receipt.tenant?.currency} />}
          <SummaryRow label="Taxable amount" value={receipt.taxableAmount} currency={receipt.tenant?.currency} />
          {receipt.taxRows.map((tax) => <SummaryRow key={tax.label} label={tax.label} value={tax.amount} currency={receipt.tenant?.currency} />)}
          <div className="mt-3 flex items-center justify-between border-t-2 border-theme-primary pt-3 text-lg font-bold text-theme-primary-text print:border-black print:text-black">
            <span>Total amount</span>
            <span>{money(receipt.grandTotal, receipt.tenant?.currency)}</span>
          </div>
        </section>

        <section className="mt-7 grid gap-4 border-y border-theme-divider py-5 print:border-neutral-300">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-theme-text-muted print:text-neutral-600">Payment method</p>
            <p className="mt-1 font-semibold text-theme-text-primary print:text-black">{receipt.paymentMethod}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-theme-text-muted print:text-neutral-600">Payment status</p>
            <p className={`mt-1 font-semibold ${receipt.paymentStatus === 'PAID' ? 'text-theme-success-text print:text-black' : 'text-theme-warning-text print:text-black'}`}>
              {receipt.paymentStatus}
            </p>
          </div>
          {receipt.transactionId && (
            <div className="">
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-theme-text-muted print:text-neutral-600">Transaction ID</p>
              <p className="mt-1 break-all font-mono text-xs text-theme-text-secondary print:text-neutral-700">{receipt.transactionId}</p>
            </div>
          )}
        </section>

        {receipt.paymentStatus !== 'PAID' && (
          <div className="mt-5 flex items-start gap-2 rounded-2xl border border-theme-warning-border bg-theme-warning-bg p-3 text-sm text-theme-warning-text print:bg-white print:text-black print:border-neutral-400">
            <CheckCircle2 size={17} className="mt-0.5 shrink-0" />
            <span>Payment pending - receipt will be finalized after payment confirmation.</span>
          </div>
        )}

        <footer className="mt-8 border-t border-theme-divider pt-6 text-center print:border-neutral-300">
          <p className="font-display text-lg font-bold text-theme-primary-text print:text-black">
            Thank you for visiting {receipt.tenant?.name || 'our café'}!
          </p>
          <p className="mt-1 text-sm text-theme-text-secondary print:text-neutral-700">Please visit again. Have a wonderful day!</p>
          {receipt.tenant?.contactEmail && (
            <a href={`mailto:${receipt.tenant.contactEmail}`} className="mt-3 inline-block text-xs text-theme-primary-text font-medium hover:underline print:text-black">
              {receipt.tenant.contactEmail}
            </a>
          )}
        </footer>
        <p className="mt-4 text-center text-[10px] text-theme-text-muted uppercase tracking-widest font-semibold print:text-neutral-500">Digital Tax Receipt · Powered by Infinidine</p>
      </article>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-theme-text-secondary print:text-neutral-600">{label}</span>
      <span className="text-right font-semibold text-theme-text-primary print:text-black">{value}</span>
    </div>
  );
}

function SummaryRow({ label, value, currency }) {
  return (
    <div className="flex justify-between gap-6 py-1 text-theme-text-secondary print:text-neutral-700">
      <span>{label}</span>
      <span className="font-semibold text-theme-text-primary print:text-black">{money(value, currency)}</span>
    </div>
  );
}
