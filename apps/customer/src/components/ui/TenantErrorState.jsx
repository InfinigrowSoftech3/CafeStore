import { Coffee, AlertTriangle, RefreshCw } from 'lucide-react';

export function TenantNotFoundScreen({ message }) {
  return (
    <main
      id="tenant-not-found-screen"
      role="main"
      className="flex min-h-[100dvh] flex-col items-center justify-center bg-[var(--background,#F5F8F5)] px-6 text-center text-[var(--text-primary,#17251F)]"
    >
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--border,#E2EAE5)] bg-[var(--surface,#FFFFFF)] text-[var(--primary,#075B43)]">
        <Coffee className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" />
      </div>

      <p className="text-xs font-semibold uppercase tracking-widest text-[var(--primary,#075B43)]">
        404 Not Found
      </p>
      <h1 className="mt-2 font-sora text-2xl font-bold tracking-tight text-[var(--text-primary,#17251F)] sm:text-3xl">
        Cafe Not Found
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--text-secondary,#718078)]">
        {message ||
          'We could not find an active cafe at this address. Please scan your table QR code or check the link.'}
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => {
            try {
              sessionStorage.removeItem('active_cafe_slug');
              sessionStorage.removeItem('active_tenant_id');
              sessionStorage.removeItem('cafe_tenant_slug');
              sessionStorage.removeItem('cafe_tenant_id');
              sessionStorage.removeItem('active_table_token');
              localStorage.removeItem('active_cafe_slug');
              localStorage.removeItem('active_tenant_id');
              localStorage.removeItem('cafe_tenant_slug');
              localStorage.removeItem('cafe_tenant_id');
              localStorage.removeItem('active_table_token');
            } catch {
              /* ignore storage errors */
            }
            window.location.href = '/menu';
          }}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--primary,#075B43)] px-6 text-xs font-semibold text-[var(--primary-foreground,#FFFFFF)] transition-colors hover:bg-[var(--primary-hover,#064A37)] active:scale-[0.98]"
        >
          <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Try Again</span>
        </button>
      </div>
    </main>
  );
}

export function TenantSuspendedScreen({ message }) {
  return (
    <main
      id="tenant-suspended-screen"
      role="main"
      className="flex min-h-[100dvh] flex-col items-center justify-center bg-[var(--background,#F5F8F5)] px-6 text-center text-[var(--text-primary,#17251F)]"
    >
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--warning-border,#FDE68A)] bg-[var(--warning-bg,rgba(217,119,6,0.12))] text-[var(--warning,#D97706)]">
        <AlertTriangle className="h-8 w-8" strokeWidth={1.75} aria-hidden="true" />
      </div>

      <p className="text-xs font-semibold uppercase tracking-widest text-[var(--warning-text,#92400E)]">
        Account Inactive
      </p>
      <h1 className="mt-2 font-sora text-2xl font-bold tracking-tight text-[var(--text-primary,#17251F)] sm:text-3xl">
        Ordering Temporarily Paused
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--text-secondary,#718078)]">
        {message ||
          'Online table ordering for this cafe is temporarily paused. Please place your order directly with the counter or staff.'}
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--primary,#075B43)] px-6 text-xs font-semibold text-[var(--primary-foreground,#FFFFFF)] transition-colors hover:bg-[var(--primary-hover,#064A37)] active:scale-[0.98]"
        >
          <RefreshCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Check Again</span>
        </button>
      </div>
    </main>
  );
}
