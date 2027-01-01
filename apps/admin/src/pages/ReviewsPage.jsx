import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Star, MessageSquare, Reply, Clock, MessageCircle,
  AlertTriangle, RefreshCw, ShieldAlert, ChevronLeft, ChevronRight,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import PageHeader from '../components/common/PageHeader';
import EmptyState from '../components/common/EmptyState';
import Drawer from '../components/common/Drawer';

const EMPTY_DISTRIBUTION = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
const EMPTY_STATS = {
  overall: 0,
  averageRating: 0,
  food: 0,
  service: 0,
  ambience: 0,
  totalReviews: 0,
  ratingDistribution: EMPTY_DISTRIBUTION,
};

const isCanceledRequest = (error) =>
  error?.code === 'ERR_CANCELED' ||
  error?.name === 'CanceledError' ||
  error?.name === 'AbortError' ||
  Boolean(error?.message && /canceled|aborted/i.test(error.message));

const classifyReviewsError = (error) => {
  const status = error?.status || error?.response?.status;
  const code = error?.code || error?.response?.data?.code;
  const rawMessage =
    (typeof error?.response?.data?.error === 'string'
      ? error.response.data.error
      : error?.response?.data?.error?.message) ||
    error?.response?.data?.message ||
    error?.message ||
    'Failed to load reviews';

  if (status === 401 || status === 403) {
    return {
      type: 'unauthorized',
      status,
      title: status === 401 ? 'Session Expired or Unauthorized' : 'Access Restricted',
      message:
        status === 401
          ? 'Your admin session could not be verified. Please sign in again to view guest reviews.'
          : rawMessage || 'You do not have permission to view guest reviews for this café.',
    };
  }

  if (status === 404) {
    const isCafeMissing =
      code === 'TENANT_NOT_FOUND' || /caf[eé]\s*not\s*found/i.test(rawMessage);
    return {
      type: 'not_found',
      status,
      title: isCafeMissing ? 'Selected Café Unavailable' : 'Reviews Endpoint Unavailable',
      message: isCafeMissing
        ? 'The selected café could not be found or is no longer accessible for your account.'
        : 'The reviews service returned 404. Please verify the backend server is running and try again.',
    };
  }

  return {
    type: 'server',
    status: status || 500,
    title: 'Unable to Load Guest Reviews',
    message: rawMessage || 'A server error occurred while loading reviews. Please try again.',
  };
};

export default function ReviewsPage() {
  const { user } = useAuth();
  const tenant = useTenant();

  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState(EMPTY_STATS);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, totalPages: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState(null);
  const [selectedRating, setSelectedRating] = useState('ALL');

  // Replying state in Drawer
  const [replyingReview, setReplyingReview] = useState(null);
  const [replyText, setReplyText] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  const abortControllerRef = useRef(null);
  const lastToastErrorRef = useRef('');

  const cafeId = tenant?._id || tenant?.id || user?.tenantId || '';
  const branchId =
    (typeof window !== 'undefined'
      ? localStorage.getItem('admin:activeBranchId') || localStorage.getItem('activeBranchId')
      : '') ||
    user?.branchId ||
    '';

  const cafeDisplayName =
    tenant?.name && tenant.name !== 'Café'
      ? tenant.name
      : user?.tenantName || 'Café';

  const fetchReviews = useCallback(
    async ({ targetPage = page, silent = false } = {}) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;

      if (!silent) setLoading(true);
      setErrorState(null);

      try {
        const params = new URLSearchParams();
        if (cafeId) params.set('cafeId', cafeId);
        if (branchId) params.set('branchId', branchId);
        if (selectedRating !== 'ALL') params.set('rating', selectedRating);
        params.set('page', String(targetPage));
        params.set('limit', '20');

        const { data } = await api.get(`/reviews?${params.toString()}`, {
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        const payloadReviews = data?.data?.reviews ?? data?.reviews ?? [];
        const rawStats = data?.data?.statistics ?? data?.stats ?? {};
        const rawDist = rawStats.ratingDistribution ?? data?.ratingDistribution ?? EMPTY_DISTRIBUTION;
        const rawPagination = data?.data?.pagination ?? data?.pagination ?? {};

        setReviews(Array.isArray(payloadReviews) ? payloadReviews : []);
        setStats({
          overall: Number(rawStats.averageRating ?? rawStats.overall ?? 0),
          averageRating: Number(rawStats.averageRating ?? rawStats.overall ?? 0),
          food: Number(rawStats.food ?? 0),
          service: Number(rawStats.service ?? 0),
          ambience: Number(rawStats.ambience ?? 0),
          totalReviews: Number(rawStats.totalReviews ?? 0),
          ratingDistribution: {
            1: Number(rawDist[1] ?? rawDist['1'] ?? 0),
            2: Number(rawDist[2] ?? rawDist['2'] ?? 0),
            3: Number(rawDist[3] ?? rawDist['3'] ?? 0),
            4: Number(rawDist[4] ?? rawDist['4'] ?? 0),
            5: Number(rawDist[5] ?? rawDist['5'] ?? 0),
          },
        });
        setPagination({
          page: Number(rawPagination.page || targetPage),
          limit: Number(rawPagination.limit || 20),
          totalPages: Number(rawPagination.totalPages ?? data?.totalPages ?? 0),
        });
        lastToastErrorRef.current = '';
      } catch (error) {
        if (controller.signal.aborted || isCanceledRequest(error)) {
          return;
        }
        const classified = classifyReviewsError(error);
        setErrorState(classified);
        const errorKey = `${classified.status}:${classified.message}`;
        if (lastToastErrorRef.current !== errorKey) {
          lastToastErrorRef.current = errorKey;
          toast.error(classified.message, { id: 'reviews-fetch-error' });
        }
      } finally {
        if (abortControllerRef.current === controller) {
          setLoading(false);
        }
      }
    },
    [cafeId, branchId, selectedRating, page]
  );

  useEffect(() => {
    fetchReviews({ targetPage: page });
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [fetchReviews, page]);

  const handleRatingFilterChange = (star) => {
    setPage(1);
    setSelectedRating(star);
  };

  const handleSendReply = async () => {
    if (!replyingReview || !replyText.trim()) {
      toast.error('Reply text cannot be empty', { id: 'reviews-reply-validation' });
      return;
    }

    setSubmittingReply(true);
    try {
      await api.post(`/reviews/${replyingReview._id}/reply`, { text: replyText.trim() });
      toast.success('Reply submitted to customer', { id: 'reviews-reply-success' });
      setReplyingReview(null);
      setReplyText('');
      fetchReviews({ targetPage: page, silent: true });
    } catch (error) {
      toast.error(error.message || 'Failed to submit reply', { id: 'reviews-reply-error' });
    } finally {
      setSubmittingReply(false);
    }
  };

  const renderStars = (rating) => {
    const rounded = Math.round(Number(rating) || 0);
    return (
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            size={13}
            className={star <= rounded ? 'text-amber-400 fill-amber-400' : 'text-theme-border-strong'}
          />
        ))}
      </div>
    );
  };

  const hasReviews = stats.totalReviews > 0;
  const distribution = stats.ratingDistribution || EMPTY_DISTRIBUTION;

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <PageHeader
        title="Guest Reviews & Ratings"
        subtitle="Feedback submitted by guests after settling their QR dining bills."
        breadcrumbs={[
          { label: 'Growth', to: '/customers' },
          { label: 'Reviews' },
        ]}
      />

      {/* Rating Distribution & Overall Score KPI Banner */}
      {loading ? (
        <div className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs animate-pulse">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            <div className="md:col-span-3 flex flex-col items-center gap-2 py-2">
              <div className="h-12 w-20 rounded-xl bg-theme-surface-muted" />
              <div className="h-4 w-28 rounded bg-theme-surface-muted" />
              <div className="h-3 w-36 rounded bg-theme-surface-elevated" />
            </div>
            <div className="md:col-span-5 space-y-3">
              <div className="h-3 w-40 rounded bg-theme-surface-muted" />
              <div className="h-2.5 w-full rounded-full bg-theme-surface-elevated" />
              <div className="h-2.5 w-full rounded-full bg-theme-surface-elevated" />
              <div className="h-2.5 w-full rounded-full bg-theme-surface-elevated" />
            </div>
            <div className="md:col-span-4 space-y-2.5">
              <div className="h-3 w-32 rounded bg-theme-surface-muted" />
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className="h-2 w-full rounded-full bg-theme-surface-elevated" />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-xs">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* Big Overall Star Badge */}
            <div className="md:col-span-3 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-theme-divider pb-5 md:pb-0 md:pr-6 text-center">
              {hasReviews ? (
                <>
                  <div className="font-display font-extrabold text-5xl text-theme-text-primary">
                    {Number(stats.overall).toFixed(1)}
                  </div>
                  <div className="flex items-center gap-1 mt-1.5 text-amber-400">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={18}
                        className={star <= Math.round(stats.overall) ? 'fill-amber-400' : 'text-theme-border-strong'}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-theme-text-secondary font-medium mt-1">
                    Based on {stats.totalReviews} verified guest {stats.totalReviews === 1 ? 'review' : 'reviews'}
                  </p>
                </>
              ) : (
                <>
                  <div className="font-display font-bold text-2xl text-theme-text-muted">
                    No ratings yet
                  </div>
                  <div className="flex items-center gap-1 mt-1.5 text-theme-border-strong">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star key={star} size={18} />
                    ))}
                  </div>
                  <p className="text-xs text-theme-text-muted mt-1">
                    Awaiting first guest review
                  </p>
                </>
              )}
            </div>

            {/* Sub-factor Breakdown Progress Bars */}
            <div className="md:col-span-5 space-y-3 md:border-r md:border-theme-divider md:pr-6">
              <h4 className="text-xs font-bold uppercase tracking-wider text-theme-text-secondary mb-2">
                Category Satisfaction Breakdown
              </h4>

              {/* Food Quality */}
              <div className="flex items-center gap-4 text-xs">
                <span className="w-28 font-semibold text-theme-text-primary">Food Quality</span>
                <div className="h-2 flex-1 rounded-full bg-theme-surface-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-theme-warning transition-all duration-300"
                    style={{ width: hasReviews ? `${(stats.food / 5) * 100}%` : '0%' }}
                  />
                </div>
                <span className="w-12 text-right font-bold text-theme-text-primary">
                  {hasReviews ? `${stats.food}/5` : '—'}
                </span>
              </div>

              {/* Service Speed */}
              <div className="flex items-center gap-4 text-xs">
                <span className="w-28 font-semibold text-theme-text-primary">Service Speed</span>
                <div className="h-2 flex-1 rounded-full bg-theme-surface-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-theme-warning transition-all duration-300"
                    style={{ width: hasReviews ? `${(stats.service / 5) * 100}%` : '0%' }}
                  />
                </div>
                <span className="w-12 text-right font-bold text-theme-text-primary">
                  {hasReviews ? `${stats.service}/5` : '—'}
                </span>
              </div>

              {/* Café Ambience */}
              <div className="flex items-center gap-4 text-xs">
                <span className="w-28 font-semibold text-theme-text-primary">Café Ambience</span>
                <div className="h-2 flex-1 rounded-full bg-theme-surface-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-theme-warning transition-all duration-300"
                    style={{ width: hasReviews ? `${(stats.ambience / 5) * 100}%` : '0%' }}
                  />
                </div>
                <span className="w-12 text-right font-bold text-theme-text-primary">
                  {hasReviews ? `${stats.ambience}/5` : '—'}
                </span>
              </div>
            </div>

            {/* 1-5 Star Rating Distribution */}
            <div className="md:col-span-4 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-theme-text-secondary mb-2">
                Rating Distribution
              </h4>
              {[5, 4, 3, 2, 1].map((star) => {
                const count = distribution[star] || 0;
                const pct = hasReviews ? Math.round((count / stats.totalReviews) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-2.5 text-xs">
                    <span className="w-8 font-semibold text-theme-text-secondary tabular-nums">{star} ★</span>
                    <div className="h-2 flex-1 rounded-full bg-theme-surface-muted overflow-hidden">
                      <div
                        className="h-full rounded-full bg-theme-primary transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="w-8 text-right font-semibold text-theme-text-secondary tabular-nums">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Filter Chips Bar */}
      <div className="rounded-2xl border border-theme-border bg-theme-surface p-3.5 shadow-xs flex items-center justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar touch-scroll">
          <span className="text-[11px] font-bold text-theme-text-muted uppercase tracking-wider mr-1">Filter Stars:</span>
          {['ALL', '5', '4', '3', '2', '1'].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => handleRatingFilterChange(star)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                selectedRating === star
                  ? 'bg-theme-primary text-theme-primary-foreground shadow-xs'
                  : 'bg-theme-surface-muted text-theme-text-secondary hover:bg-theme-surface-elevated hover:text-theme-text-primary'
              }`}
            >
              {star === 'ALL' ? 'All Reviews' : `${star} ★`}
            </button>
          ))}
        </div>
      </div>

      {/* Reviews List / States */}
      {loading ? (
        <div className="space-y-3" aria-label="Loading guest reviews">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-theme-surface-muted border border-theme-border" />
          ))}
        </div>
      ) : errorState ? (
        <div
          role="alert"
          className="rounded-3xl border border-theme-danger-border bg-theme-surface p-8 text-center shadow-xs"
        >
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-theme-danger-bg text-theme-danger-text">
            {errorState.type === 'unauthorized' ? <ShieldAlert size={22} /> : <AlertTriangle size={22} />}
          </div>
          <h3 className="font-display text-base font-bold text-theme-text-primary">
            {errorState.title}
          </h3>
          <p className="mx-auto mt-1.5 max-w-md text-xs sm:text-sm text-theme-text-secondary">
            {errorState.message}
          </p>
          {errorState.type !== 'unauthorized' && (
            <button
              type="button"
              onClick={() => fetchReviews({ targetPage: page })}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-theme-primary px-4 py-2 text-xs font-semibold text-theme-primary-foreground shadow-xs transition hover:bg-theme-primary-hover"
            >
              <RefreshCw size={14} />
              <span>Retry</span>
            </button>
          )}
        </div>
      ) : reviews.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No guest reviews found"
          description="When guests complete a table session, their ratings and suggestions will appear here."
        />
      ) : (
        <>
          <div className="space-y-3">
            {reviews.map((review) => {
              const displayRating = review.rating ?? review.overallRating ?? 0;
              const activeReply = review.ownerReply?.text ? review.ownerReply : review.reply?.text ? review.reply : null;

              return (
                <div
                  key={review._id}
                  className="rounded-2xl border border-theme-border bg-theme-surface p-5 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-theme-primary font-display text-sm font-bold text-theme-primary-foreground">
                        {review.customerName ? review.customerName.charAt(0).toUpperCase() : 'G'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-theme-text-primary">
                            {review.customerName || 'Anonymous Guest'}
                          </span>
                          {review.tableNumber !== null && review.tableNumber !== undefined && review.tableNumber !== '' && (
                            <span className="rounded bg-theme-surface-muted px-1.5 py-0.5 text-[10px] font-bold text-theme-text-secondary">
                              Table {review.tableNumber}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-theme-text-muted mt-0.5">
                          {renderStars(displayRating)}
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <Clock size={11} />
                            {new Date(review.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Reply action */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingReview(review);
                          setReplyText(activeReply?.text || '');
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-theme-border bg-theme-surface-elevated px-3 py-1.5 text-xs font-semibold text-theme-text-primary hover:bg-theme-surface-muted transition"
                      >
                        <Reply size={13} />
                        <span>{activeReply ? 'Edit Reply' : 'Reply'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Review Text */}
                  {review.comment && (
                    <p className="text-xs sm:text-sm text-theme-text-primary leading-relaxed bg-theme-surface-elevated p-3 rounded-xl border border-theme-divider">
                      "{review.comment}"
                    </p>
                  )}

                  {/* Owner Reply bubble if already answered */}
                  {activeReply?.text && (
                    <div className="ml-4 rounded-xl border border-theme-primary-border bg-theme-primary-subtle p-3 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-theme-primary-text">
                        <MessageCircle size={13} />
                        <span>Response from {cafeDisplayName} Team:</span>
                      </div>
                      <p className="text-xs text-theme-text-primary">
                        {activeReply.text}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between rounded-2xl border border-theme-border bg-theme-surface px-4 py-3 text-xs text-theme-text-secondary shadow-xs">
              <span>
                Page <strong className="text-theme-text-primary">{pagination.page}</strong> of{' '}
                <strong className="text-theme-text-primary">{pagination.totalPages}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-theme-border px-3 py-1.5 font-semibold text-theme-text-primary hover:bg-theme-surface-elevated disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={14} />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => setPage((prev) => Math.min(pagination.totalPages, prev + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-theme-border px-3 py-1.5 font-semibold text-theme-text-primary hover:bg-theme-surface-elevated disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <span>Next</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* REPLY DRAWER */}
      <Drawer
        isOpen={Boolean(replyingReview)}
        onClose={() => setReplyingReview(null)}
        title={replyingReview ? `Reply to ${replyingReview.customerName || 'Guest'}` : ''}
        subtitle={
          replyingReview
            ? `Rated ${Number(replyingReview.rating ?? replyingReview.overallRating ?? 0).toFixed(1)} ★ on Table ${
                replyingReview.tableNumber ?? '-'
              }`
            : ''
        }
        footer={
          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setReplyingReview(null)}
              className="rounded-xl border border-theme-border px-4 py-2 text-xs font-semibold text-theme-text-secondary hover:bg-theme-surface-elevated"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSendReply}
              disabled={submittingReply || !replyText.trim()}
              className="btn-primary rounded-xl px-5 py-2 text-xs font-semibold shadow-xs"
            >
              {submittingReply ? 'Sending...' : 'Publish Reply'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {replyingReview?.comment && (
            <div className="rounded-2xl border border-theme-border bg-theme-surface-elevated p-3.5 text-xs text-theme-text-primary italic">
              "{replyingReview.comment}"
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-theme-text-primary mb-1">
              Your Response *
            </label>
            <textarea
              rows={4}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder="Thank you so much for dining with us! We are thrilled you enjoyed your visit..."
              className="w-full rounded-xl border border-theme-input-border bg-theme-input-bg p-3 text-xs text-theme-text-primary focus:border-theme-primary focus:outline-none focus:ring-1 focus:ring-theme-primary leading-relaxed"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-theme-text-muted">Quick templates:</span>
            <div className="flex flex-wrap gap-1.5">
              {[
                'Thank you for visiting! We look forward to welcoming you back.',
                'We appreciate your feedback and will share this with our kitchen team!',
                'Apologies for the delay during peak rush. We hope to serve you better next time.',
              ].map((template, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setReplyText(template)}
                  className="rounded-lg border border-theme-border bg-theme-surface-elevated px-2.5 py-1 text-[11px] text-theme-text-secondary hover:bg-theme-surface-muted text-left"
                >
                  {template}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Drawer>
    </div>
  );
}
