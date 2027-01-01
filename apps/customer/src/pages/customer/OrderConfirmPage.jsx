import { useEffect, useState } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Download, UtensilsCrossed, CheckCircle2, Clock, Loader2, Sparkles, Receipt, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import toast from 'react-hot-toast';
import { downloadPdf } from '../../utils/download';
import NotificationPermissionPrompt from '../../components/ui/NotificationPermissionPrompt';
import { subscribeToLiveStream } from '../../utils/liveStream';
import { useTenant } from '../../context/TenantContext';
import useCartStore from '../../context/cartStore';
import { formatMoney } from '../../utils/money';
import usePageMeta from '../../hooks/usePageMeta';

const STATUS_CONFIG = {
  pending:   { label: 'Order Received',    color: 'text-theme-warning-text', bg: 'bg-theme-warning-bg', border: 'border-theme-warning-border', icon: '📋' },
  confirmed: { label: 'Order Confirmed',   color: 'text-theme-primary-text', bg: 'bg-theme-primary-subtle', border: 'border-theme-primary-border', icon: '✅' },
  preparing: { label: 'Being Prepared',    color: 'text-theme-primary-text', bg: 'bg-theme-surface-elevated', border: 'border-theme-border', icon: '👨‍🍳' },
  ready:     { label: 'Ready to Serve!',   color: 'text-theme-success-text',  bg: 'bg-theme-success-bg',  border: 'border-theme-success-border',  icon: '🔔' },
  completed: { label: 'Served & Enjoyed',  color: 'text-theme-text-primary',   bg: 'bg-theme-surface-elevated',   border: 'border-theme-border',   icon: '🎉' },
};

export default function OrderConfirmPage() {
  const tenant = useTenant();

  usePageMeta({
    title: 'Order Confirmed — Kitchen Status & Receipt',
    description: 'Your order has been sent to the kitchen. Track real-time preparation progress and download your itemized receipt.',
  });
  const { orderId } = useParams();
  const [searchParams] = useSearchParams();
  const accessToken = searchParams.get('token');
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const safeItems = Array.isArray(order?.items) ? order.items : [];

  useEffect(() => {
    if (!accessToken) return undefined;
    const fetchOrder = () => api.get(`/orders/${orderId}?accessToken=${encodeURIComponent(accessToken)}`)
      .then((res) => {
        const fetched = res.data.order;
        setOrder(fetched);
        setLoading(false);
        if (fetched?.paymentStatus === 'paid') {
          useCartStore.getState().clearCart();
        }
      })
      .catch(() => setLoading(false));
    fetchOrder();
    return subscribeToLiveStream(`/orders/${orderId}/events`, {
      headers: { 'X-Order-Access-Token': accessToken },
      onEvent: (type, payload) => {
        if (type === 'connected') fetchOrder();
        if (type === 'order-update' && payload.order) {
          setOrder((current) => ({ ...current, ...payload.order }));
          setLoading(false);
          if (payload.order.paymentStatus === 'paid') {
            useCartStore.getState().clearCart();
          }
        }
      },
    });
  }, [orderId, accessToken]);

  // Fallback polling for pending online payment verification until gateway confirms
  useEffect(() => {
    if (!accessToken || !order) return undefined;
    if (order.paymentMethod !== 'razorpay' || ['paid', 'failed', 'cancelled', 'refunded'].includes(order.paymentStatus)) {
      return undefined;
    }
    let polls = 0;
    const interval = setInterval(async () => {
      polls += 1;
      if (polls > 24) {
        clearInterval(interval);
        return;
      }
      try {
        const verifyRes = await api.post('/payment/verify', { orderId, accessToken });
        const next = verifyRes.data?.order;
        if (next) {
          setOrder((current) => ({ ...current, ...next }));
          if (next.paymentStatus === 'paid') {
            useCartStore.getState().clearCart();
            clearInterval(interval);
          } else if (['failed', 'cancelled'].includes(next.paymentStatus)) {
            clearInterval(interval);
          }
        }
      } catch {
        // Retry on next tick
      }
    }, 2500);
    return () => clearInterval(interval);
  }, [orderId, accessToken, order?.paymentMethod, order?.paymentStatus]);

  const handleDownloadReceipt = async () => {
    setDownloading(true);
    try {
      const res = await api.get(`/orders/${orderId}/receipt?accessToken=${accessToken}`, { responseType: 'blob' });
      downloadPdf(res.data, `receipt-${order.orderNumber}.pdf`);
    } catch (e) {
      console.error('Receipt download failed:', e);
      toast.error('Unable to download receipt PDF.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-theme-background flex flex-col items-center justify-center p-6 text-center">
        <div className="w-12 h-12 rounded-full border-2 border-theme-primary border-t-transparent animate-spin mb-3" />
        <p className="font-display text-lg font-bold text-theme-primary-text">Retrieving order details...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-[100dvh] bg-theme-background flex flex-col items-center justify-center gap-4 p-8 text-center max-w-md mx-auto">
        <div className="w-20 h-20 rounded-2xl border border-theme-border bg-theme-surface flex items-center justify-center text-4xl mb-2">
          ❓
        </div>
        <h1 className="font-display text-2xl font-bold text-theme-primary-text">Order not found</h1>
        <p className="text-theme-text-secondary text-sm">
          We could not locate this order. Please verify your order link or return to the menu.
        </p>
        <Link to="/menu" className="btn-primary min-h-[46px] px-8 text-xs font-bold uppercase tracking-wider mt-2 rounded-full">
          Back to Menu
        </Link>
      </div>
    );
  }

  const status = STATUS_CONFIG[order.orderStatus] || STATUS_CONFIG.pending;
  const isUnpaidOnlinePending = order.paymentMethod === 'razorpay' && ['pending', 'payment_created'].includes(order.paymentStatus);
  const isUnpaidOnlineFailed = order.paymentMethod === 'razorpay' && ['failed', 'cancelled'].includes(order.paymentStatus);

  return (
    <div className="min-h-[100dvh] bg-theme-background text-theme-text-primary pb-16">
      {/* Status Header */}
      <div className="relative bg-theme-surface border-b border-theme-border px-6 py-10 text-center overflow-hidden">
        <motion.div
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 14, stiffness: 300 }}
          className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 shadow-xl ${
            isUnpaidOnlineFailed
              ? 'bg-theme-danger text-white shadow-red-600/20'
              : isUnpaidOnlinePending
                ? 'bg-theme-warning text-white shadow-amber-600/20'
                : 'bg-theme-primary text-theme-primary-foreground shadow-theme-primary/20'
          }`}
        >
          {isUnpaidOnlineFailed ? (
            <AlertCircle size={42} strokeWidth={2.4} />
          ) : isUnpaidOnlinePending ? (
            <Loader2 size={42} strokeWidth={2.4} className="animate-spin" />
          ) : (
            <CheckCircle2 size={42} strokeWidth={2.4} />
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="relative z-10 max-w-lg mx-auto"
        >
          <div className="inline-flex items-center gap-1.5 rounded-full bg-theme-primary-subtle px-3.5 py-1 text-xs font-bold text-theme-primary-text border border-theme-primary-border mb-2.5">
            <Sparkles size={13} />
            <span>
              {order.paymentStatus === 'paid'
                ? 'Payment Verified'
                : isUnpaidOnlineFailed
                  ? 'Payment Unsuccessful'
                  : isUnpaidOnlinePending
                    ? 'Payment Verification Pending'
                    : 'Cash Order Confirmed'}
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold text-theme-primary-text tracking-tight">
            {isUnpaidOnlineFailed
              ? `Payment Not Completed (#${order.orderNumber})`
              : isUnpaidOnlinePending
                ? `Verifying Payment for #${order.orderNumber}...`
                : `Order #${order.orderNumber} Confirmed!`}
          </h1>
          <p className="text-theme-text-secondary text-xs mt-2 leading-relaxed">
            {isUnpaidOnlineFailed
              ? 'Online payment was unsuccessful. You can retry or choose Cash Payment.'
              : isUnpaidOnlinePending
                ? 'Waiting for payment gateway confirmation. Your order will only enter the kitchen queue after payment is verified.'
                : order.paymentMethod === 'cash'
                  ? 'Your order has been sent to the kitchen. Payment Status is Pending — you can pay cash at the counter.'
                  : 'Your payment was verified successfully! The kitchen is preparing your dishes.'}
          </p>
          {(isUnpaidOnlineFailed || isUnpaidOnlinePending) && (
            <div className="mt-4">
              <Link
                to="/checkout"
                className="inline-flex items-center justify-center rounded-full bg-theme-primary px-5 py-2 text-xs font-bold text-theme-primary-foreground hover:bg-theme-primary-hover transition"
              >
                Return to Checkout to Retry or Choose Cash
              </Link>
            </div>
          )}
        </motion.div>
      </div>

      {/* Main Container */}
      <div className="mx-auto max-w-3xl p-4 space-y-4">
        {/* Order Metadata Pills Card */}
        <div className="card p-4 bg-theme-surface border border-theme-border rounded-2xl shadow-2xs">
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Order #', value: order.orderNumber },
              { label: 'Table', value: `Table ${String(order.tableNumber).padStart(2, '0')}` },
              {
                label: 'Payment',
                value: `${order.paymentMethod === 'razorpay' ? 'Online' : 'Cash'} · ${String(order.paymentStatus || 'pending').toUpperCase()}`,
              },
              { label: order.paymentStatus === 'paid' ? 'Total Paid' : 'Total Amount', value: formatMoney(order.total, order.currency || tenant.currency) },
            ].map(row => (
              <div key={row.label} className="bg-theme-background rounded-xl p-3 border border-theme-border">
                <p className="text-[11px] font-bold uppercase tracking-wider text-theme-text-muted">{row.label}</p>
                <p className="font-display font-bold text-theme-primary-text text-sm mt-0.5">{row.value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Live Kitchen Preparation Progress */}
        <div className={`card p-5 ${status.bg} border ${status.border} shadow-2xs rounded-2xl`}>
          <div className="flex items-center gap-3.5">
            <span className="text-3xl">{status.icon}</span>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <p className={`font-display text-lg font-bold ${status.color}`}>{status.label}</p>
                <span className="flex h-2 w-2 rounded-full bg-theme-success animate-pulse" />
              </div>
              <p className="text-theme-text-secondary text-xs flex items-center gap-1.5 mt-0.5 font-medium">
                <Clock size={12} />
                <span>Real-time kitchen updates stream automatically</span>
              </p>
            </div>
          </div>

          {/* Stepper Progress Bar */}
          <div className="mt-5 flex items-center gap-1.5">
            {['received', 'preparing', 'ready', 'served'].map((s, i) => {
              const currentIdx = ({ pending: 0, confirmed: 0, preparing: 1, ready: 2, completed: 3 })[order.orderStatus] ?? 0;
              const done = i <= currentIdx;
              return (
                <div key={s} className="flex-1 flex items-center">
                  <div className={`flex-1 h-2 rounded-full transition-all duration-500 ${
                    done ? 'bg-theme-primary' : 'bg-theme-surface-elevated border border-theme-border'
                  }`} />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between mt-1.5">
            {['Received', 'Preparing', 'Ready', 'Served'].map((label, i) => {
              const currentIdx = ({ pending: 0, confirmed: 0, preparing: 1, ready: 2, completed: 3 })[order.orderStatus] ?? 0;
              const isCurrent = i === currentIdx;
              return (
                <span key={label} className={`text-[10px] uppercase tracking-wider flex-1 text-center font-bold ${
                  isCurrent ? 'text-theme-primary-text' : 'text-theme-text-muted'
                }`}>
                  {label}
                </span>
              );
            })}
          </div>
        </div>

        {/* Notification Permission Opt-In */}
        <NotificationPermissionPrompt
          customerId={order.customerId}
          phone={order.customer?.phone}
          variant="card"
        />

        {/* Itemized Order Breakdown */}
        <div className="card p-5 bg-theme-surface border border-theme-border rounded-2xl space-y-3.5 shadow-2xs">
          <div className="flex items-center justify-between border-b border-theme-divider pb-3">
            <h2 className="font-display text-base font-bold text-theme-primary-text">
              Ordered Items
            </h2>
            <span className="text-xs font-semibold text-theme-text-secondary">
              {safeItems.length} {safeItems.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          <div className="space-y-2.5">
            {safeItems.map((item, i) => (
              <div key={i} className="flex justify-between items-baseline text-xs">
                <div className="flex-1 pr-3">
                  <p className="font-semibold text-theme-text-primary">
                    {item.name} <span className="text-theme-text-muted font-normal">× {item.quantity}</span>
                  </p>
                  {item.addons?.length > 0 && (
                    <p className="text-[11px] text-theme-text-secondary mt-0.5">
                      +{item.addons.map(a => a.name).join(', ')}
                    </p>
                  )}
                </div>
                <span className="price-tag text-xs font-bold text-theme-text-primary flex-shrink-0">
                  {formatMoney(item.itemTotal, order.currency || tenant.currency)}
                </span>
              </div>
            ))}
          </div>

          <div className="border-t border-theme-divider pt-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-theme-text-secondary">
              <span>Subtotal</span>
              <span className="price-tag text-xs">{formatMoney(order.subtotal, order.currency || tenant.currency)}</span>
            </div>
            <div className="flex justify-between text-theme-text-secondary">
              <span>GST ({order.taxRate ?? tenant.taxRate}%)</span>
              <span className="price-tag text-xs">{formatMoney(order.tax, order.currency || tenant.currency)}</span>
            </div>
            <div className="flex justify-between border-t border-dashed border-theme-border pt-2 text-base font-bold text-theme-primary-text">
              <span>Grand Total</span>
              <span className="price-tag text-lg text-theme-primary-text font-bold">{formatMoney(order.total, order.currency || tenant.currency)}</span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid gap-3 grid-cols-1 pt-2">
          <Link
            to={`/receipt/${orderId}?accessToken=${encodeURIComponent(accessToken)}`}
            className="btn-secondary min-h-[46px] flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider rounded-full"
          >
            <Receipt size={16} />
            <span>View Receipt</span>
          </Link>

          <Link
            to={`/track/${orderId}?token=${encodeURIComponent(accessToken)}`}
            className="min-h-[46px] flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider rounded-full bg-theme-primary-subtle hover:bg-theme-surface-elevated text-theme-primary-text border border-theme-primary-border transition-colors shadow-2xs"
          >
            <Clock size={16} />
            <span>Track Kitchen Live</span>
          </Link>

          {order.paymentMethod !== 'cash' && (
            <button
              type="button"
              onClick={handleDownloadReceipt}
              disabled={downloading}
              className="btn-secondary min-h-[46px] flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider rounded-full"
            >
              {downloading ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              <span>{downloading ? 'Preparing Receipt PDF...' : 'Download PDF Receipt'}</span>
            </button>
          )}

          <Link
            to="/menu"
            className="btn-primary min-h-[48px] flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider shadow-sm rounded-full"
          >
            <UtensilsCrossed size={16} />
            <span>Back to Menu</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
