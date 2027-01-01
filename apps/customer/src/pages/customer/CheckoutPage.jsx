import { useState, useRef } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  CreditCard,
  Banknote,
  Loader2,
  AlertCircle,
  ShieldCheck,
  User,
  Phone,
  Mail,
  CheckCircle2,
  Tag,
  QrCode,
  Lock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import useCartStore from '../../context/cartStore';
import { useTenant } from '../../context/TenantContext';
import { formatMoney } from '../../utils/money';
import usePageMeta from '../../hooks/usePageMeta';

const loadRazorpay = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export default function CheckoutPage() {
  const tenant = useTenant();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const currentSearch = searchParams.toString() ? `?${searchParams.toString()}` : '';
  const extraSearch = currentSearch ? `&${currentSearch.slice(1)}` : '';
  usePageMeta(
    `Checkout — ${tenant.name || 'Café'}`,
    'Complete your table order securely with instant UPI, Cards, or Counter payment.'
  );

  const {
    items,
    tableNumber,
    tableToken,
    clearCart,
    diningSessionToken,
    addRecentOrder,
  } = useCartStore();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('razorpay');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [paymentFailedState, setPaymentFailedState] = useState(false);
  const [failedOnlineOrder, setFailedOnlineOrder] = useState(null);
  const submittingRef = useRef(false);
  const paymentSucceededRef = useRef(false);

  const newKey = () => (
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `chk_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`
  );

  const [onlineIdempotencyKey, setOnlineIdempotencyKey] = useState(() => (
    sessionStorage.getItem('brewhaus_checkout_idempotency') || (() => {
      const key = newKey();
      sessionStorage.setItem('brewhaus_checkout_idempotency', key);
      return key;
    })()
  ));
  const [cashIdempotencyKey, setCashIdempotencyKey] = useState(() => (
    sessionStorage.getItem('brewhaus_checkout_cash_idempotency') || (() => {
      const key = newKey();
      sessionStorage.setItem('brewhaus_checkout_cash_idempotency', key);
      return key;
    })()
  ));

  const UNSUCCESSFUL_ONLINE_MSG = 'Online payment was unsuccessful. You can retry or choose Cash Payment.';

  const subtotal = items.reduce((s, i) => s + i.itemTotal, 0);
  const discount = appliedCoupon?.discount || 0;
  const tax = appliedCoupon?.tax ?? Number(((subtotal - discount) * Number(tenant.taxRate || 0) / 100).toFixed(2));
  const total = appliedCoupon?.total ?? Number((subtotal - discount + tax).toFixed(2));

  const secureItems = () => items.map(item => ({
    productId: item.product,
    quantity: item.quantity,
    ...(item.variant && { variantId: item.variant._id }),
    ...(item.addons.length > 0 && { addonIds: item.addons.map(a => a._id) }),
    ...(item.specialInstructions && { specialInstructions: item.specialInstructions }),
  }));

  const applyCoupon = async () => {
    if (!couponInput.trim()) return;
    setCouponLoading(true);
    try {
      const { data } = await api.post('/coupons/validate', { code: couponInput, items: secureItems() });
      setAppliedCoupon(data);
      setCouponInput(data.code);
      setError('');
      toast.success(`Coupon ${data.code} applied!`);
    } catch (e) {
      setAppliedCoupon(null);
      setError(e.message || 'Coupon could not be applied.');
    } finally { setCouponLoading(false); }
  };

  if (items.length === 0) {
    return (
      <div className="min-h-[100dvh] bg-theme-background flex items-center justify-center flex-col gap-4 p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-theme-surface-elevated border border-theme-border flex items-center justify-center text-3xl mb-2 shadow-2xs">
          🛒
        </div>
        <h1 className="font-sora text-2xl font-extrabold text-theme-text-primary">Your cart is empty</h1>
        <p className="text-theme-text-secondary text-sm max-w-sm">
          Please add items to your cart before proceeding to checkout.
        </p>
        <Link to={`/menu${currentSearch}`} className="btn-primary min-h-[46px] px-8 text-xs font-sora font-bold tracking-wider mt-2 rounded-full shadow-xs">
          Browse Menu
        </Link>
      </div>
    );
  }

  const validate = () => {
    if (!name.trim()) return 'Please enter your name.';
    if (!phone.trim() || !/^\d{10}$/.test(phone)) return 'Please enter a valid 10-digit phone number.';
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Please enter a valid email address.';
    return null;
  };

  const handleCashOrder = async () => {
    const err = validate();
    if (err) { setError(err); return; }
    if (submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);
    setError('');
    setPaymentFailedState(false);
    try {
      const effectiveTableToken =
        tableToken ||
        sessionStorage.getItem('active_table_token') ||
        localStorage.getItem('active_table_token') ||
        '';
      const cafeSlug =
        tenant?.slug ||
        sessionStorage.getItem('active_cafe_slug') ||
        localStorage.getItem('active_cafe_slug') ||
        '';
      const activeTenantId =
        tenant?.id ||
        tenant?._id ||
        sessionStorage.getItem('active_tenant_id') ||
        localStorage.getItem('active_tenant_id') ||
        '';

      const orderData = {
        tableNumber,
        tableToken: effectiveTableToken,
        cafeSlug,
        customer: {
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          marketingConsent,
        },
        items: secureItems(),
        ...(appliedCoupon && { couponCode: appliedCoupon.code }),
        paymentMethod: 'cash',
        confirmCashOrder: true,
        idempotencyKey: cashIdempotencyKey,
        ...(diningSessionToken && { diningSessionToken }),
        ...(failedOnlineOrder?.orderId && {
          replacedOrderId: failedOnlineOrder.orderId,
          replacedOrderAccessToken: failedOnlineOrder.accessToken,
        }),
      };
      const res = await api.post('/orders', orderData, {
        headers: {
          ...(cafeSlug && { 'X-Tenant-Slug': cafeSlug }),
          ...(activeTenantId && { 'X-Tenant-Id': String(activeTenantId) }),
          ...(effectiveTableToken && { 'X-Table-Token': effectiveTableToken }),
        },
      });
      const { accessToken, order } = res.data;
      if (order?.customerId) {
        localStorage.setItem('brewhaus_customer_id', order.customerId);
      }
      localStorage.setItem('brewhaus_customer_phone', phone.trim());
      sessionStorage.removeItem('brewhaus_checkout_idempotency');
      sessionStorage.removeItem('brewhaus_checkout_cash_idempotency');
      if (addRecentOrder && order?._id) {
        addRecentOrder({
          orderId: order._id,
          orderNumber: order.orderNumber,
          accessToken,
          tableNumber,
          createdAt: order.createdAt || new Date().toISOString(),
          total: order.total,
          paymentMethod: 'cash',
        });
      }
      setFailedOnlineOrder(null);
      clearCart();
      navigate(`/order-confirm/${res.data.order._id}?token=${accessToken}${extraSearch}`);
    } catch (e) {
      setError(e.response?.data?.error || e.message || 'Failed to place order. Please try again.');
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const handleRazorpayOrder = async () => {
    const err = validate();
    if (err) { setError(err); return; }
    if (submittingRef.current) return;
    submittingRef.current = true;
    paymentSucceededRef.current = false;
    setLoading(true);
    setError('');
    setPaymentFailedState(false);

    let createdOnlineOrder = failedOnlineOrder;

    const getAuthHeaders = (cafeSlug, activeTenantId, effectiveTableToken) => ({
      ...(cafeSlug && { 'X-Tenant-Slug': cafeSlug }),
      ...(activeTenantId && { 'X-Tenant-Id': String(activeTenantId) }),
      ...(effectiveTableToken && { 'X-Table-Token': effectiveTableToken }),
    });

    const markOnlineCancelledOrFailed = async (orderRef, status, reason, cafeSlug, activeTenantId) => {
      if (!orderRef?.orderId || !orderRef?.accessToken) return;
      await api.post(
        '/payment/cancel',
        { orderId: orderRef.orderId, accessToken: orderRef.accessToken, cafeSlug, status, reason },
        { headers: getAuthHeaders(cafeSlug, activeTenantId, '') }
      ).catch(() => {});
    };

    try {
      const effectiveTableToken =
        tableToken ||
        sessionStorage.getItem('active_table_token') ||
        localStorage.getItem('active_table_token') ||
        '';
      const cafeSlug =
        tenant?.slug ||
        sessionStorage.getItem('active_cafe_slug') ||
        localStorage.getItem('active_cafe_slug') ||
        '';
      const activeTenantId =
        tenant?.id ||
        tenant?._id ||
        sessionStorage.getItem('active_tenant_id') ||
        localStorage.getItem('active_tenant_id') ||
        '';

      let order;
      let accessToken;

      if (createdOnlineOrder?.orderId && createdOnlineOrder?.accessToken) {
        order = createdOnlineOrder.order;
        accessToken = createdOnlineOrder.accessToken;
      } else {
        const orderData = {
          tableNumber,
          tableToken: effectiveTableToken,
          cafeSlug,
          customer: {
            name: name.trim(),
            phone: phone.trim(),
            email: email.trim(),
            marketingConsent,
          },
          items: secureItems(),
          ...(appliedCoupon && { couponCode: appliedCoupon.code }),
          paymentMethod: 'razorpay',
          idempotencyKey: onlineIdempotencyKey,
          ...(diningSessionToken && { diningSessionToken }),
        };
        const orderRes = await api.post('/orders', orderData, {
          headers: getAuthHeaders(cafeSlug, activeTenantId, effectiveTableToken),
        });
        order = orderRes.data.order;
        accessToken = orderRes.data.accessToken;
        createdOnlineOrder = { orderId: order._id, accessToken, order };
        setFailedOnlineOrder(createdOnlineOrder);

        if (order?.customerId) {
          localStorage.setItem('brewhaus_customer_id', order.customerId);
        }
        localStorage.setItem('brewhaus_customer_phone', phone.trim());
      }

      const rzpRes = await api.post(
        '/payment/create-order',
        { orderId: order._id, accessToken, cafeSlug },
        { headers: getAuthHeaders(cafeSlug, activeTenantId, effectiveTableToken) }
      );
      const { razorpayOrderId, amount, keyId, currency } = rzpRes.data;

      const loaded = await loadRazorpay();
      if (!loaded) {
        await markOnlineCancelledOrFailed(
          createdOnlineOrder,
          'failed',
          'Payment gateway failed to load.',
          cafeSlug,
          activeTenantId
        );
        throw new Error(UNSUCCESSFUL_ONLINE_MSG);
      }

      const rzp = new window.Razorpay({
        key: keyId,
        amount,
        currency: currency || tenant.currency || 'INR',
        name: tenant.name,
        description: `Order ${order.orderNumber} · Table ${tableNumber}`,
        order_id: razorpayOrderId,
        prefill: { name: name.trim(), contact: phone.trim(), email: email.trim() },
        theme: { color: (typeof document !== 'undefined' && getComputedStyle(document.documentElement).getPropertyValue('--theme-primary').trim()) || tenant.primaryColor || '#075B43' },
        modal: {
          ondismiss: async () => {
            if (paymentSucceededRef.current) return;
            submittingRef.current = false;
            setLoading(false);
            await markOnlineCancelledOrFailed(
              createdOnlineOrder,
              'cancelled',
              'Customer dismissed payment checkout.',
              cafeSlug,
              activeTenantId
            );
            setPaymentFailedState(true);
            setError(UNSUCCESSFUL_ONLINE_MSG);
            toast.error(UNSUCCESSFUL_ONLINE_MSG);
          },
        },
        handler: async (rzpResponse) => {
          paymentSucceededRef.current = true;
          try {
            const verifyRes = await api.post(
              '/payment/verify',
              {
                orderId: order._id,
                accessToken,
                cafeSlug,
                razorpay_order_id: rzpResponse?.razorpay_order_id,
                razorpay_payment_id: rzpResponse?.razorpay_payment_id,
                razorpay_signature: rzpResponse?.razorpay_signature,
              },
              { headers: getAuthHeaders(cafeSlug, activeTenantId, effectiveTableToken) }
            );
            const verifiedOrder = verifyRes.data?.order || order;
            const isVerifiedPaid = Boolean(verifyRes.data?.verified || verifiedOrder.paymentStatus === 'paid');

            if (isVerifiedPaid) {
              if (addRecentOrder && order?._id) {
                addRecentOrder({
                  orderId: order._id,
                  orderNumber: order.orderNumber,
                  accessToken,
                  tableNumber,
                  createdAt: order.createdAt || new Date().toISOString(),
                  total: order.total,
                  paymentMethod: 'razorpay',
                });
              }
              sessionStorage.removeItem('brewhaus_checkout_idempotency');
              sessionStorage.removeItem('brewhaus_checkout_cash_idempotency');
              setFailedOnlineOrder(null);
              clearCart();
              toast.success('Payment verified! Order confirmed with the kitchen.');
              navigate(`/order-confirm/${order._id}?token=${accessToken}${extraSearch}`);
              return;
            }

            if (['failed', 'cancelled'].includes(verifiedOrder.paymentStatus)) {
              setPaymentFailedState(true);
              setError(UNSUCCESSFUL_ONLINE_MSG);
              toast.error(UNSUCCESSFUL_ONLINE_MSG);
              submittingRef.current = false;
              setLoading(false);
              return;
            }

            // Scenario C: Payment is still processing/pending confirmation from webhook
            if (addRecentOrder && order?._id) {
              addRecentOrder({
                orderId: order._id,
                orderNumber: order.orderNumber,
                accessToken,
                tableNumber,
                createdAt: order.createdAt || new Date().toISOString(),
                total: order.total,
                paymentMethod: 'razorpay',
              });
            }
            sessionStorage.removeItem('brewhaus_checkout_idempotency');
            toast('Payment processing. Waiting for payment gateway confirmation...');
            navigate(`/order-confirm/${order._id}?token=${accessToken}&pendingVerification=1${extraSearch}`);
          } catch (verifyErr) {
            setPaymentFailedState(true);
            setError(verifyErr?.response?.data?.error || UNSUCCESSFUL_ONLINE_MSG);
            toast.error(UNSUCCESSFUL_ONLINE_MSG);
            submittingRef.current = false;
            setLoading(false);
          }
        },
      });

      if (typeof rzp.on === 'function') {
        rzp.on('payment.failed', async (failEvent) => {
          paymentSucceededRef.current = false;
          submittingRef.current = false;
          setLoading(false);
          await markOnlineCancelledOrFailed(
            createdOnlineOrder,
            'failed',
            failEvent?.error?.description || 'Online payment failed.',
            cafeSlug,
            activeTenantId
          );
          setPaymentFailedState(true);
          setError(UNSUCCESSFUL_ONLINE_MSG);
          toast.error(UNSUCCESSFUL_ONLINE_MSG);
        });
      }

      rzp.open();
    } catch (e) {
      if (createdOnlineOrder?.orderId) {
        await markOnlineCancelledOrFailed(
          createdOnlineOrder,
          'failed',
          e.response?.data?.error || e.message || 'Online payment gateway unavailable.',
          tenant?.slug || '',
          tenant?.id || tenant?._id || ''
        );
      }
      setPaymentFailedState(true);
      setError(UNSUCCESSFUL_ONLINE_MSG);
      toast.error(e.response?.data?.error || UNSUCCESSFUL_ONLINE_MSG);
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const handleSubmit = () => {
    if (submittingRef.current || loading) return;
    if (paymentMethod === 'cash') handleCashOrder();
    else handleRazorpayOrder();
  };

  return (
    <div className="min-h-[100dvh] bg-theme-background text-theme-text-primary flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between px-4 py-3.5 border-b border-theme-border bg-theme-surface/95 backdrop-blur-md shadow-2xs">
        <div className="flex items-center gap-3">
          <Link
            to={`/cart${currentSearch}`}
            aria-label="Back to Cart"
            className="min-h-[44px] min-w-[44px] rounded-full border border-theme-border flex items-center justify-center text-theme-text-primary hover:bg-theme-surface-elevated transition active:scale-95"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <h1 className="font-sora text-lg font-bold text-theme-text-primary leading-none">
              Checkout
            </h1>
            <p className="text-[11px] text-theme-text-secondary mt-0.5">{tenant.name}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-theme-success-text bg-theme-success-bg px-3 py-1.5 rounded-full border border-theme-success-border">
            <ShieldCheck size={14} className="text-theme-success" />
            <span className="font-semibold">Secure Checkout</span>
          </div>
        </div>
      </header>

      {/* Main Checkout Grid (2-Column on Desktop) */}
      <main className="flex-1 mx-auto w-full p-4 pb-32">
        <div className="grid grid-cols-1 gap-4 items-start">
          {/* Left Column: Table Details + Customer Details + Payment Method */}
          <div className="space-y-4">
            {/* Table Badge Card */}
            <div className="p-4 bg-theme-surface border border-theme-border flex items-center justify-between gap-3 shadow-2xs rounded-2xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center bg-theme-primary text-theme-primary-foreground font-sora font-bold text-sm shadow-2xs">
                  {String(tableNumber || '—').padStart(2, '0')}
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-theme-text-secondary">Dine-In Table</p>
                  <p className="font-sora text-base font-bold text-theme-text-primary">
                    {tableNumber ? `Table ${String(tableNumber).padStart(2, '0')}` : 'Table not selected'}
                  </p>
                </div>
              </div>

              {tableNumber ? (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-theme-success-text bg-theme-success-bg px-2.5 py-1 rounded-full border border-theme-success-border">
                  <CheckCircle2 size={13} className="text-theme-success" />
                  <span>Verified</span>
                </div>
              ) : (
                <Link to={`/menu${currentSearch}`} className="text-xs font-bold text-theme-primary-text underline">
                  Scan Table QR
                </Link>
              )}
            </div>

            {/* Customer Details Card */}
            <div className="p-5 bg-theme-surface border border-theme-border space-y-4 shadow-2xs rounded-2xl">
              <div className="flex items-center justify-between border-b border-theme-divider pb-3">
                <div className="flex items-center gap-2">
                  <User size={18} className="text-theme-primary-text" />
                  <h2 className="font-sora text-base font-bold text-theme-text-primary">
                    Customer Information
                  </h2>
                </div>
              </div>

              {/* Name Input */}
              <div>
                <label className="text-xs font-bold text-theme-text-primary mb-1.5 block">
                  Your Name <span className="text-theme-danger">*</span>
                </label>
                <div className="relative">
                  <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-theme-text-muted pointer-events-none" />
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full h-11 pl-10 pr-4 rounded-full border border-theme-border bg-theme-input-bg text-sm font-jakarta text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none focus:border-theme-primary focus:ring-1 focus:ring-theme-primary transition"
                    autoComplete="name"
                  />
                </div>
              </div>

              {/* Mobile Phone Input */}
              <div>
                <label className="text-xs font-bold text-theme-text-primary mb-1.5 block">
                  Mobile Number <span className="text-theme-danger">*</span>
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-theme-text-muted">
                    +91
                  </span>
                  <input
                    type="tel"
                    value={phone}
                    onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="10-digit mobile number"
                    className="w-full h-11 pl-12 pr-4 rounded-full border border-theme-border bg-theme-input-bg text-sm font-jakarta text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none focus:border-theme-primary focus:ring-1 focus:ring-theme-primary transition"
                    autoComplete="tel"
                    inputMode="numeric"
                  />
                </div>
                <p className="text-[11px] text-theme-text-secondary mt-1">
                  We will send order confirmation and kitchen updates via SMS/WhatsApp.
                </p>
              </div>

              {/* Email (Optional) */}
              <div>
                <label className="text-xs font-bold text-theme-text-primary mb-1.5 block">
                  Email Address <span className="text-theme-text-muted font-normal">(Optional for invoice)</span>
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-theme-text-muted pointer-events-none" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full h-11 pl-10 pr-4 rounded-full border border-theme-border bg-theme-input-bg text-sm font-jakarta text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none focus:border-theme-primary focus:ring-1 focus:ring-theme-primary transition"
                    autoComplete="email"
                  />
                </div>
              </div>

              {/* Marketing Consent */}
              <div className="pt-2 border-t border-theme-divider">
                <label className="flex items-start gap-2.5 cursor-pointer text-theme-text-primary select-none group">
                  <input
                    type="checkbox"
                    checked={marketingConsent}
                    onChange={e => setMarketingConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded-md border-theme-border text-theme-primary-text focus:ring-theme-primary/30 cursor-pointer transition accent-[var(--theme-primary)]"
                  />
                  <span className="text-xs leading-relaxed text-theme-text-secondary group-hover:text-theme-text-primary transition">
                    Keep me updated with chef specials, seasonal brews, and promotions from {tenant.name}.
                  </span>
                </label>
              </div>
            </div>

            {/* Payment Method Card */}
            <div className="p-5 bg-theme-surface border border-theme-border space-y-4 shadow-2xs rounded-2xl">
              <div className="flex items-center gap-2 border-b border-theme-divider pb-3">
                <CreditCard size={18} className="text-theme-primary-text" />
                <h2 className="font-sora text-base font-bold text-theme-text-primary">
                  Select Payment Method
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {/* Razorpay Option */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('razorpay')}
                  className={`p-4 rounded-2xl border transition-all text-left flex flex-col justify-between min-h-[92px] ${
                    paymentMethod === 'razorpay'
                      ? 'border-theme-primary bg-theme-primary-subtle ring-1 ring-theme-primary/30 shadow-2xs'
                      : 'border-theme-border bg-theme-surface hover:border-theme-primary'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-2 rounded-xl ${paymentMethod === 'razorpay' ? 'bg-theme-primary text-theme-primary-foreground' : 'bg-theme-surface-elevated text-theme-text-primary'}`}>
                        <CreditCard size={18} />
                      </div>
                      <span className="font-sora font-bold text-sm text-theme-text-primary">
                        Online Payment
                      </span>
                    </div>
                    <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      paymentMethod === 'razorpay' ? 'border-theme-primary bg-theme-primary' : 'border-theme-border'
                    }`}>
                      {paymentMethod === 'razorpay' && <span className="w-1.5 h-1.5 rounded-full bg-[var(--theme-primary-foreground)]" />}
                    </div>
                  </div>
                  <p className="text-[11px] text-theme-text-secondary mt-2">
                    Instant UPI (GPay, PhonePe), Cards & Net Banking
                  </p>
                </button>

                {/* Cash Option */}
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`p-4 rounded-2xl border transition-all text-left flex flex-col justify-between min-h-[92px] ${
                    paymentMethod === 'cash'
                      ? 'border-theme-primary bg-theme-primary-subtle ring-1 ring-theme-primary/30 shadow-2xs'
                      : 'border-theme-border bg-theme-surface hover:border-theme-primary'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-2 rounded-xl ${paymentMethod === 'cash' ? 'bg-theme-primary text-theme-primary-foreground' : 'bg-theme-surface-elevated text-theme-text-primary'}`}>
                        <Banknote size={18} />
                      </div>
                      <span className="font-sora font-bold text-sm text-theme-text-primary">
                        Cash at Counter
                      </span>
                    </div>
                    <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                      paymentMethod === 'cash' ? 'border-theme-primary bg-theme-primary' : 'border-theme-border'
                    }`}>
                      {paymentMethod === 'cash' && <span className="w-1.5 h-1.5 rounded-full bg-[var(--theme-primary-foreground)]" />}
                    </div>
                  </div>
                  <p className="text-[11px] text-theme-text-secondary mt-2">
                    Pay at the billing counter when leaving
                  </p>
                </button>
              </div>
            </div>

            {/* Error Message Alert */}
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                role="alert"
                aria-live="polite"
                className="flex flex-col gap-3 bg-theme-danger-bg border border-theme-danger-border rounded-2xl p-4 shadow-2xs"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle size={18} className="text-theme-danger flex-shrink-0 mt-0.5" />
                  <p className="text-theme-danger-text text-xs font-semibold">{error}</p>
                </div>
                {paymentFailedState && (
                  <div className="flex flex-wrap gap-2 pl-6">
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMethod('razorpay');
                        handleRazorpayOrder();
                      }}
                      disabled={loading}
                      className="px-3.5 py-2 rounded-full bg-theme-primary text-theme-primary-foreground text-xs font-bold hover:bg-theme-primary-hover transition disabled:opacity-50"
                    >
                      Retry Online Payment
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMethod('cash');
                        setError('');
                        setPaymentFailedState(false);
                        toast('Cash Payment selected. Click "Confirm Cash Payment" below to place your order.');
                      }}
                      className="px-3.5 py-2 rounded-full bg-theme-surface border border-theme-primary text-theme-primary-text text-xs font-bold hover:bg-theme-surface-elevated transition"
                    >
                      Choose Cash Payment
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </div>

          {/* Right Column: Order Summary & Coupon Code & Pay Button */}
          <div>
            <div className="p-5 bg-theme-surface border border-theme-border space-y-5 shadow-2xs rounded-2xl">
              <h2 className="font-sora text-lg font-bold text-theme-text-primary border-b border-theme-divider pb-3">
                Order Summary ({items.length} items)
              </h2>

              {/* Items List Snapshot */}
              <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1 divide-y divide-theme-divider">
                {items.map(item => (
                  <div key={item.key} className="pt-2 first:pt-0 flex justify-between items-baseline text-xs font-jakarta">
                    <div className="pr-2 min-w-0">
                      <p className="font-semibold text-theme-text-primary truncate">
                        {item.name} × {item.quantity}
                      </p>
                      {item.variant && (
                        <p className="text-[10px] text-theme-text-secondary">{item.variant.name}</p>
                      )}
                      {item.addons?.length > 0 && (
                        <p className="text-[10px] text-theme-text-muted">+{item.addons.map(a => a.name).join(', ')}</p>
                      )}
                    </div>
                    <span className="font-sora text-xs font-bold text-theme-text-primary flex-shrink-0">
                      {formatMoney(item.itemTotal, tenant.currency)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Coupon Code Input */}
              <div className="border-t border-theme-divider pt-3">
                <label className="text-xs font-bold uppercase tracking-wider text-theme-text-secondary mb-1.5 block">
                  Have a Coupon?
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-theme-text-muted pointer-events-none" />
                    <input
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value.toUpperCase());
                        setAppliedCoupon(null);
                      }}
                      className="w-full h-10 pl-9 pr-3 rounded-full border border-theme-border bg-theme-input-bg text-xs uppercase font-mono tracking-wider text-theme-text-primary placeholder:text-theme-text-muted focus:outline-none focus:border-theme-primary focus:ring-1 focus:ring-theme-primary"
                      placeholder="ENTER CODE"
                      maxLength={32}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={applyCoupon}
                    disabled={couponLoading || !couponInput.trim()}
                    className={`px-5 py-2 text-xs font-sora font-bold shrink-0 rounded-full transition active:scale-95 ${
                      appliedCoupon
                        ? 'bg-theme-success text-white'
                        : couponInput.trim()
                          ? 'bg-theme-primary text-theme-primary-foreground hover:bg-theme-primary-hover'
                          : 'bg-theme-surface-elevated text-theme-text-secondary border border-theme-border cursor-not-allowed'
                    }`}
                  >
                    {couponLoading ? 'Checking...' : appliedCoupon ? 'Applied ✓' : 'Apply'}
                  </button>
                </div>
                {appliedCoupon && (
                  <p className="mt-2 text-xs font-semibold text-theme-success-text flex items-center gap-1">
                    <CheckCircle2 size={13} className="text-theme-success" />
                    <span>{appliedCoupon.code} applied — saving {formatMoney(discount, tenant.currency)}</span>
                  </p>
                )}
              </div>

              {/* Bill Details */}
              <div className="border-t border-theme-divider pt-3 space-y-2 text-xs font-jakarta">
                <div className="flex justify-between text-theme-text-secondary">
                  <span>Subtotal</span>
                  <span className="font-sora font-semibold text-theme-text-primary">{formatMoney(subtotal, tenant.currency)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-theme-success-text font-semibold">
                    <span>Coupon Savings</span>
                    <span>−{formatMoney(discount, tenant.currency)}</span>
                  </div>
                )}
                <div className="flex justify-between text-theme-text-secondary">
                  <span>GST &amp; Taxes ({tenant.taxRate}%)</span>
                  <span className="font-sora font-semibold text-theme-text-primary">{formatMoney(tax, tenant.currency)}</span>
                </div>
                <div className="flex justify-between border-t border-dashed border-theme-border pt-2.5 text-base font-bold text-theme-text-primary">
                  <span>Final Total</span>
                  <span className="font-sora text-xl font-extrabold text-theme-text-primary">{formatMoney(total, tenant.currency)}</span>
                </div>
              </div>

            </div>
          </div>
        </div>
      </main>

      {/* Floating Bottom Pay Bar for Mobile */}
      <div className="bottom-safe fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] p-3.5 bg-theme-surface border-t border-theme-border shadow-xl z-20">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] text-theme-text-secondary uppercase tracking-wider font-semibold">Amount to Pay</p>
            <p className="font-sora text-lg font-extrabold text-theme-text-primary">{formatMoney(total, tenant.currency)}</p>
          </div>
          <motion.button
            whileTap={{ scale: 0.98 }}
            onClick={handleSubmit}
            disabled={loading}
            className="flex-1 min-h-[46px] bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-foreground flex items-center justify-center gap-2 text-xs font-sora font-bold uppercase tracking-wider rounded-full shadow-2xs transition active:scale-98 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin text-current" />
                <span className="font-bold">Processing...</span>
              </>
            ) : (
              <>
                {paymentMethod === 'razorpay' ? <CreditCard size={16} className="text-current" /> : <Banknote size={16} className="text-current" />}
                <span className="font-bold">{paymentMethod === 'razorpay' ? 'Proceed to Pay' : 'Confirm Cash Payment'}</span>
              </>
            )}
          </motion.button>
        </div>
      </div>
    </div>
  );
}