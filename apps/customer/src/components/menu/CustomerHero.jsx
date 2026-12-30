import { useState } from 'react';
import { MapPin, Phone, Clock, Mail } from 'lucide-react';
import { useTenant } from '../../context/TenantContext';

function getTodayHoursText(openingHours) {
  if (!openingHours || typeof openingHours !== 'object') return '';
  const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const today = openingHours[days[new Date().getDay()]];
  if (!today) return '';
  if (today.isClosed) return 'Closed today';
  if (today.open && today.close) return `${today.open} – ${today.close}`;
  return '';
}

export default function CustomerHero({
  featuredImage = '',
  featuredAlt = '',
  itemCount = 0,
  categoryCount = 0,
  operatingStatus = null,
}) {
  const tenant = useTenant();
  const [imgError, setImgError] = useState(false);

  const coverImage = tenant.heroImageUrl || tenant.settings?.heroImageUrl || featuredImage || '';
  const showImage = Boolean(coverImage && !imgError);
  const hoursText = getTodayHoursText(tenant.openingHours || tenant.settings?.openingHours);
  const address = tenant.address || tenant.settings?.address || '';
  const phone = tenant.contactPhone || tenant.settings?.contactPhone || '';
  const email = tenant.contactEmail || tenant.settings?.contactEmail || '';
  const hasRealSchedule = Boolean(hoursText);
  const description =
    tenant.tagline ||
    (tenant.description && tenant.description !== `Welcome to ${tenant.name}` ? tenant.description : '');

  const metaItems = [
    hasRealSchedule && { icon: Clock, text: hoursText },
    address && { icon: MapPin, text: address },
    phone && { icon: Phone, text: phone },
    !phone && email && { icon: Mail, text: email },
  ].filter(Boolean);

  return (
    <section
      aria-label={`${tenant.name || 'Café'} overview`}
      className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]"
    >
      <div
        className={`grid grid-cols-1 ${
          showImage ? 'sm:grid-cols-[minmax(0,1.4fr)_minmax(200px,0.9fr)]' : ''
        }`}
      >
        {/* Left: Editorial Cafe Identity */}
        <div className="flex flex-col justify-center gap-3 p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-sora text-2xl font-bold leading-tight tracking-tight text-[var(--text-primary)] sm:text-[28px]">
              Our Menu
            </h1>
            {operatingStatus && hasRealSchedule && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  operatingStatus.isOpen
                    ? 'bg-[var(--success-bg,rgba(22,163,74,0.1))] text-[var(--success-text,#166534)]'
                    : 'bg-[var(--warning-bg,rgba(217,119,6,0.12))] text-[var(--warning-text,#92400E)]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    operatingStatus.isOpen ? 'bg-[var(--success,#16A34A)]' : 'bg-[var(--warning,#D97706)]'
                  }`}
                  aria-hidden="true"
                />
                <span>{operatingStatus.text}</span>
              </span>
            )}
          </div>

          <p className="max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
            {description ||
              (itemCount > 0
                ? `${itemCount} ${itemCount === 1 ? 'item' : 'items'} across ${categoryCount} ${
                    categoryCount === 1 ? 'category' : 'categories'
                  } at ${tenant.name || 'our café'}.`
                : `Browse the menu at ${tenant.name || 'our café'}.`)}
          </p>

          {metaItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-[var(--text-secondary)]">
              {metaItems.map(({ icon: Icon, text }, idx) => (
                <span key={idx} className="inline-flex items-center gap-1.5">
                  <Icon size={14} strokeWidth={1.75} className="shrink-0 text-[var(--primary)]" aria-hidden="true" />
                  <span>{text}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Right: Cafe's own cover photo or real menu item photo (never fake stock) */}
        {showImage && (
          <div className="relative hidden aspect-[16/10] w-full overflow-hidden bg-[var(--surface-elevated)] sm:block sm:aspect-auto sm:h-full sm:min-h-[164px]">
            <img
              src={coverImage}
              alt={featuredAlt || `${tenant.name || 'Café'} featured dish`}
              loading="eager"
              decoding="async"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover object-center"
            />
          </div>
        )}
      </div>
    </section>
  );
}
