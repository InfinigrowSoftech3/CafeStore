import KDSSidebar from '../components/kds/KDSSidebar';
import KDSHeader from '../components/kds/KDSHeader';

export default function KDSLayout({
  sidebarProps,
  headerProps,
  children,
}) {
  return (
    <div className="flex h-full w-full overflow-hidden bg-[var(--color-background,#F8FAF9)] text-[var(--color-text-primary,#111827)]">
      <KDSSidebar {...sidebarProps} />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--color-background,#F8FAF9)]">
        <KDSHeader {...headerProps} />

        <main className="flex-1 min-h-0 overflow-x-hidden overflow-y-auto p-4 sm:p-6 lg:p-8 kds-scrollbar">
          <div className="mx-auto w-full max-w-[1600px] space-y-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
