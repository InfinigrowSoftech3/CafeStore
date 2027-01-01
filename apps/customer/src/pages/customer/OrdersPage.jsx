import { useEffect, useState } from 'react';
import { ArrowLeft, ChefHat, Clock3, Download, Loader2, RefreshCw, UtensilsCrossed } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../../services/api';
import useCartStore from '../../context/cartStore';
import { downloadPdf } from '../../utils/download';
import CustomerNotificationStatus from '../../components/ui/CustomerNotificationStatus';
import { useTenant } from '../../context/TenantContext';
import usePageMeta from '../../hooks/usePageMeta';

const STATUS = {
  pending: { label: 'Order received', detail: 'Waiting for the cafe to confirm your order.', tone: 'border-theme-warning-border bg-theme-warning-bg text-theme-warning-text' },
  confirmed: { label: 'Confirmed', detail: 'Your order is confirmed and queued for preparation.', tone: 'border-theme-primary-border bg-theme-primary-subtle text-theme-primary-text' },
  preparing: { label: 'Being prepared', detail: 'The kitchen is preparing your order now.', tone: 'border-theme-border bg-theme-surface-elevated text-theme-primary-text' },
  ready: { label: 'Ready to serve', detail: 'Your order is ready and coming to your table.', tone: 'border-theme-success-border bg-theme-success-bg text-theme-success-text' },
  completed: { label: 'Served', detail: 'This order has been served.', tone: 'border-theme-border bg-theme-surface-elevated text-theme-text-primary' },
  cancelled: { label: 'Cancelled', detail: 'This order was cancelled.', tone: 'border-theme-danger-border bg-theme-danger-bg text-theme-danger-text' },
};

const PAYMENT = {
  paid: 'Paid',
  pending: 'Payment pending',
  payment_created: 'Payment created',
  payment_processing: 'Processing',
  failed: 'Payment failed',
  refunded: 'Refunded',
  cancelled: 'Cancelled',
};

export default function OrdersPage() {
  const tenant = useTenant();

  usePageMeta({
    title: 'Live Order History & Real-Time Status',
    description: 'Track the preparation and serving status of your café orders in real-time. View past receipts, order items, and submit table service feedback.',
  });

  const { diningSessionToken, tableNumber, recentOrders = [] } = useCartStore();
  const [orders, setOrders] = useState([]);
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [ratingOrder, setRatingOrder] = useState(null);
  const [ratingScore, setRatingScore] = useState(5);
  const [ratingComment, setRatingComment] = useState('');
  const [ratingSaving, setRatingSaving] = useState(false);

  const loadOrders = async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      if (diningSessionToken) {
        const response = await api.get(`/session/bill?diningSessionToken=${encodeURIComponent(diningSessionToken)}`);
        setOrders(response.data.orders || []);
        setBill(response.data.bill || null);
      } else if (recentOrders.length > 0) {
        // Fetch status for recent orders stored on device
        const fetched = await Promise.allSettled(
          recentOrders.map(async (ro) => {
            const res = await api.get(`/orders/${ro.orderId}?accessToken=${encodeURIComponent(ro.accessToken)}`);
            return { ...res.data.order, accessToken: ro.accessToken };
          })
        );
        const validOrders = fetched
          .filter((p) => p.status === 'fulfilled' && p.value?._id)
          .map((p) => p.value);
        setOrders(validOrders);
      } else {
        setOrders([]);
      }
    } catch (error) {
      if (showSpinner) toast.error(error.message || 'Unable to refresh orders');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadOrders();
    const interval = setInterval(() => loadOrders(), 10000);
    return () => clearInterval(interval);
  }, [diningSessionToken, recentOrders]);

  const downloadReceipt = async (orderId, accessToken) => {
    setDownloadingId(orderId || 'session');
    try {
      const endpoint = orderId && accessToken
        ? `/orders/${orderId}/receipt?accessToken=${encodeURIComponent(accessToken)}`
        : diningSessionToken
        ? `/session/bill/receipt?diningSessionToken=${encodeURIComponent(diningSessionToken)}`
        : null;
      if (!endpoint) {
        toast.error('Receipt link is unavailable for this order.');
        return;
      }
      const response = await api.get(endpoint, { responseType: 'blob' });
      const slug = (tenant.slug || tenant.name || 'cafe').toLowerCase().replace(/[^a-z0-9]/g, '-');
      downloadPdf(response.data, `${slug}-receipt-${orderId || 'session'}.pdf`);
    } catch (error) {
      toast.error(error.message || 'Unable to download receipt');
    } finally {
      setDownloadingId(null);
    }
  };

  const submitRating = async (order, accessToken) => {
    setRatingSaving(true);
    try {
      const { data } = await api.post(`/orders/${order._id}/rating`, { accessToken, score: ratingScore, comment: ratingComment });
      setOrders((current) => current.map((entry) => entry._id === order._id ? { ...entry, rating: data.rating } : entry));
      setRatingOrder(null);
      setRatingComment('');
      toast.success('Thanks for rating your order.');
    } catch (error) { toast.error(error.message || 'Unable to submit rating.'); }
    finally { setRatingSaving(false); }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-theme-background">
        <Loader2 className="h-8 w-8 animate-spin text-theme-primary-text" />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-theme-background text-theme-text-primary pb-20">
      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-theme-border bg-theme-surface/95 px-4 py-3 backdrop-blur">
        <Link
          to="/menu"
          className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full border border-theme-border text-theme-text-primary hover:bg-theme-surface-elevated transition-colors"
          title="Back to menu"
          aria-label="Back to menu"
        >
          <ArrowLeft size={18} />
        </Link>
        <div className="min-w-0">
          <h1 className="font-display text-xl font-bold text-theme-text-primary">My Orders</h1>
          <p className="text-xs text-theme-text-secondary">Table {String(tableNumber || bill?.tableNumber || '-').padStart(2, '0')} · Live status</p>
        </div>
        <button
          type="button"
          onClick={() => loadOrders(true)}
          disabled={refreshing}
          className="ml-auto flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full border border-theme-border text-theme-text-primary hover:bg-theme-surface-elevated transition-colors"
          title="Refresh orders"
          aria-label="Refresh orders"
        >
          <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
        </button>
      </header>

      <main className="mx-auto max-w-2xl space-y-4 p-4 pb-10">
        <div className="flex items-center justify-between rounded-2xl border border-theme-border bg-theme-surface p-4 text-theme-text-primary shadow-2xs">
          <div className="flex items-center gap-3">
            <Clock3 size={20} className="text-theme-primary-text" />
            <div>
              <p className="font-semibold">Kitchen updates are live</p>
              <p className="text-xs text-theme-text-secondary">This page refreshes automatically every 10 seconds.</p>
            </div>
          </div>
          <Link to="/menu" className="inline-flex items-center gap-1 text-xs font-bold text-theme-primary-text hover:underline">
            <UtensilsCrossed size={14} /> Order more
          </Link>
        </div>

        {/* Browser Push Notification Status */}
        <CustomerNotificationStatus />

        {orders.length === 0 ? (
          <div className="rounded-2xl border border-theme-border bg-theme-surface p-10 text-center shadow-2xs">
            <ChefHat size={32} className="mx-auto text-theme-primary-text" />
            <p className="mt-3 font-display text-lg font-bold text-theme-text-primary">No orders yet</p>
            <p className="mt-1 text-sm text-theme-text-secondary">Scan a table QR code or order items from our menu.</p>
            <Link to="/menu" className="btn-primary mt-4 inline-flex rounded-full shadow-2xs">Browse Menu</Link>
          </div>
        ) : (
          <>
            {diningSessionToken && (
              <div className="flex flex-wrap gap-2">
                <Link to="/receipt" className="btn-secondary inline-flex items-center justify-center py-2 px-4 text-xs font-bold uppercase tracking-wider rounded-full border border-theme-border">
                  View Session Receipt
                </Link>
                <button
                  onClick={() => downloadReceipt(null, null)}
                  disabled={downloadingId === 'session'}
                  className="btn-primary inline-flex items-center justify-center py-2 px-4 text-xs font-bold uppercase tracking-wider rounded-full disabled:opacity-60 shadow-2xs"
                >
                  <Download size={15} className="mr-1.5" />
                  {downloadingId === 'session' ? 'Preparing...' : 'Download Session Receipt'}
                </button>
              </div>
            )}

            {orders.map((order) => {
              const status = STATUS[order.orderStatus] || STATUS.pending;
              const cashPending = order.paymentMethod === 'cash' && order.cashVerificationStatus === 'pending';
              const orderToken = order.accessToken || recentOrders.find(r => r.orderId === order._id)?.accessToken;

              return (
                <article key={order._id} className={`rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-2xs ${order.orderStatus === 'cancelled' ? 'opacity-75' : ''}`}>
                  <div className="flex items-start gap-3">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${order.orderStatus === 'ready' ? 'border-theme-success-border bg-theme-success-bg text-theme-success-text' : 'border-transparent bg-theme-primary text-theme-primary-foreground'}`}>
                      <ChefHat size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-bold text-theme-text-primary">{order.orderNumber}</h2>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${status.tone}`}>
                          {status.label}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-theme-text-secondary">
                        {new Date(order.createdAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} · Table {String(order.tableNumber).padStart(2, '0')}
                      </p>
                    </div>
                    <span className="price-tag text-sm font-bold text-theme-text-primary">₹{Number(order.total || 0).toFixed(2)}</span>
                  </div>

                  <p className={`mt-3 rounded-xl border p-2.5 text-xs font-medium ${status.tone}`}>
                    {cashPending ? 'Cash payment pending verification at counter before preparation can begin.' : status.detail}
                  </p>

                  <div className="mt-3 flex items-center justify-between gap-3 border-t border-theme-divider pt-3 text-xs text-theme-text-secondary">
                    <span className="truncate">{order.items?.map((item) => `${item.name} ×${item.quantity}`).join(', ')}</span>
                    <span className="shrink-0 font-medium text-theme-text-primary">{PAYMENT[order.paymentStatus] || order.paymentStatus}</span>
                  </div>

                  {orderToken && (
                    <div className="mt-3 flex items-center justify-end gap-2 border-t border-theme-divider pt-2">
                      <Link
                        to={`/track/${order._id}?token=${encodeURIComponent(orderToken)}`}
                        className="inline-flex min-h-[38px] items-center px-3 py-1.5 text-xs font-bold text-theme-primary-text hover:underline focus:outline-none rounded-full"
                      >
                        Track Status
                      </Link>
                      <button
                        type="button"
                        onClick={() => downloadReceipt(order._id, orderToken)}
                        disabled={downloadingId === order._id}
                        className="inline-flex min-h-[38px] items-center px-3 py-1.5 text-xs font-medium text-theme-text-secondary hover:text-theme-text-primary disabled:opacity-50 focus:outline-none rounded-full border border-theme-border"
                        aria-label={`Download receipt for order ${order._id.slice(-6).toUpperCase()}`}
                      >
                        <Download size={14} className="mr-1.5" aria-hidden="true" />
                        {downloadingId === order._id ? 'Downloading...' : 'Receipt'}
                      </button>
                    </div>
                  )}
                  {order.orderStatus === 'completed' && order.paymentStatus === 'paid' && (
                    <div className="mt-3 border-t border-theme-divider pt-3">
                      {order.rating?.submittedAt ? (
                        <p className="text-xs font-medium text-theme-text-primary">You rated this order {order.rating.score}/5{order.rating.comment ? ` — ${order.rating.comment}` : ''}</p>
                      ) : orderToken ? (
                        ratingOrder === order._id ? (
                          <div className="space-y-2">
                            <div className="flex items-center gap-1" aria-label="Choose a rating from one to five stars">
                              {[1, 2, 3, 4, 5].map((score) => (
                                <button
                                  key={score}
                                  type="button"
                                  onClick={() => setRatingScore(score)}
                                  className={`flex min-h-[38px] min-w-[38px] items-center justify-center text-2xl transition-transform active:scale-95 ${score <= ratingScore ? 'text-theme-warning' : 'text-theme-border-strong'}`}
                                  aria-label={`${score} star${score > 1 ? 's' : ''}`}
                                >
                                  ★
                                </button>
                              ))}
                            </div>
                            <label className="sr-only" htmlFor={`rating-comment-${order._id}`}>Optional feedback</label>
                            <textarea id={`rating-comment-${order._id}`} value={ratingComment} onChange={(event) => setRatingComment(event.target.value.slice(0, 500))} className="input-field min-h-20 w-full rounded-xl" placeholder="Share feedback (optional)" maxLength={500} />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => submitRating(order, orderToken)}
                                disabled={ratingSaving}
                                className="btn-primary min-h-[38px] px-4 py-2 text-xs font-medium disabled:opacity-60 rounded-full"
                              >
                                {ratingSaving ? 'Submitting…' : 'Submit rating'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setRatingOrder(null)}
                                className="btn-secondary min-h-[38px] px-4 py-2 text-xs font-medium rounded-full border border-theme-border"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => { setRatingOrder(order._id); setRatingScore(5); }}
                            className="inline-flex min-h-[38px] items-center px-3 py-1.5 text-xs font-semibold text-theme-primary-text hover:underline focus:outline-none rounded-full"
                          >
                            Rate your order
                          </button>
                        )
                      ) : <p className="text-xs text-theme-text-secondary">Reopen this order from this device to submit a rating.</p>}
                    </div>
                  )}
                </article>
              );
            })}
          </>
        )}
      </main>
    </div>
  );
}
