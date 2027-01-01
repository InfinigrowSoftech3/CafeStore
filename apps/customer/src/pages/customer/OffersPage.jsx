import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Sparkles, UtensilsCrossed } from 'lucide-react';
import usePageMeta from '../../hooks/usePageMeta';

const offers = [
  {
    title: 'Early Bird Coffee',
    detail: 'Get 15% off on all signature and pour-over coffees ordered before 10:30 AM.',
    badge: 'Morning Special',
    tag: 'Valid Mon - Fri',
  },
  {
    title: 'Gourmet Brunch Combo',
    detail: 'Enjoy any artisan sandwich, handcrafted beverage, and fresh pastry combo at a special rate.',
    badge: 'Popular Combo',
    tag: 'Available All Day',
  },
  {
    title: 'Student & Creative Perk',
    detail: 'Any signature roast beverage with a 10% discount when presenting valid campus or student ID.',
    badge: 'Community',
    tag: 'In-Café Only',
  },
];

export default function OffersPage() {
  const [searchParams] = useSearchParams();
  const currentSearch = searchParams.toString() ? `?${searchParams.toString()}` : '';

  usePageMeta({
    title: 'Daily Coffee Specials & Dining Offers',
    description: 'Discover today’s gourmet coffee discounts, early bird specials, and combo dining deals brewed fresh daily at our artisanal café.',
  });

  return (
    <div className="min-h-[100dvh] bg-theme-background text-theme-text-primary">
      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-6 flex items-center justify-between gap-3">
          <Link
            to={`/menu${currentSearch}`}
            className="btn-secondary inline-flex min-h-[40px] items-center gap-2 text-xs font-bold uppercase tracking-wider py-2 px-5 rounded-full border border-theme-border shadow-2xs"
          >
            <ArrowLeft size={16} />
            <span>Back to Menu</span>
          </Link>
          <Link
            to={`/about${currentSearch}`}
            className="inline-flex min-h-[40px] items-center text-xs font-bold uppercase tracking-wider text-theme-text-primary hover:underline px-2"
          >
            Our Story →
          </Link>
        </div>

        <div className="rounded-3xl border border-theme-border bg-theme-surface p-6 shadow-2xs">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-theme-primary-text" />
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-theme-primary-text">
              Today’s Handcrafted Specials
            </p>
          </div>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-theme-text-primary">
            Good deals, brewed daily.
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-theme-text-secondary">
            Enjoy exclusive seasonal savings on single-origin roasts, signature beverages, and gourmet café fare crafted fresh in our kitchen.
          </p>

          <div className="mt-8 grid gap-6">
            {offers.map((offer) => (
              <div
                key={offer.title}
                className="flex flex-col justify-between rounded-2xl border border-theme-border bg-theme-surface p-6 shadow-2xs hover:border-theme-border-strong transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-block rounded-full bg-theme-primary-subtle border border-theme-primary-border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-theme-primary-text">
                      {offer.badge}
                    </span>
                    <span className="text-[11px] font-semibold text-theme-text-muted">
                      {offer.tag}
                    </span>
                  </div>
                  <h2 className="mt-5 font-display text-2xl font-bold text-theme-text-primary">
                    {offer.title}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-theme-text-secondary">
                    {offer.detail}
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-theme-divider">
                  <Link
                    to={`/menu${currentSearch}`}
                    className="inline-flex min-h-[38px] items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-theme-primary-text hover:underline transition"
                  >
                    <UtensilsCrossed size={14} />
                    <span>Order Now</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
