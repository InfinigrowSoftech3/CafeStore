import React from 'react';
import POSSidebar from '../components/POSSidebar';

export default function POSLayout({
  header,
  activeNav,
  onSelectNav,
  heldOrdersCount = 0,
  isOnline = true,
  isSidebarCollapsed = false,
  onToggleCollapse,
  isMobileSidebarOpen = false,
  onCloseMobileSidebar,
  ticketPanel,
  children,
}) {
  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--color-background,#F8FAF9)] font-sans text-[var(--color-text-primary,#111827)] select-none">
      {header}

      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left Navigation Sidebar (Desktop) */}
        <div className="hidden lg:flex h-full shrink-0">
          <POSSidebar
            activeNav={activeNav}
            onSelectNav={onSelectNav}
            heldOrdersCount={heldOrdersCount}
            isOnline={isOnline}
            isCollapsed={isSidebarCollapsed}
            onToggleCollapse={onToggleCollapse}
          />
        </div>

        {/* Mobile Navigation Sidebar Drawer */}
        {isMobileSidebarOpen && (
          <div
            className="fixed inset-0 z-50 flex bg-[#111827]/45 backdrop-blur-xs lg:hidden"
            onClick={onCloseMobileSidebar}
          >
            <div
              className="h-full w-[240px] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <POSSidebar
                activeNav={activeNav}
                onSelectNav={onSelectNav}
                heldOrdersCount={heldOrdersCount}
                isOnline={isOnline}
                isCollapsed={false}
                onToggleCollapse={onCloseMobileSidebar}
              />
            </div>
          </div>
        )}

        {/* Center Menu Workspace */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--color-background,#F8FAF9)]">
          {children}
        </div>

        {/* Right Current Ticket Panel (Desktop) */}
        {ticketPanel && (
          <aside className="hidden lg:flex w-[360px] xl:w-[400px] 2xl:w-[420px] shrink-0 flex-col h-full border-l border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] shadow-[-4px_0_20px_rgba(17,24,39,0.03)]">
            {ticketPanel}
          </aside>
        )}
      </div>
    </div>
  );
}
