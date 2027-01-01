import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Store } from 'lucide-react';
import { CafeLogo } from '@cafe/shared';
import CustomSelect from '../common/CustomSelect';
import SidebarNavItem from './SidebarNavItem';
import ProfileSection from './ProfileSection';

export default function AdminSidebar({
  navGroups,
  canAccessItem,
  getAppHref,
  tenant,
  resolvedCafeName,
  user,
  isCollapsed,
  toggleCollapse,
  sidebarOpen,
  setSidebarOpen,
  branches,
  selectedBranchId,
  onBranchChange,
  pendingOrdersCount = 0,
  onLogout,
}) {
  const renderNavGroups = (collapsed, onItemClick) => (
    <nav className="flex-1 min-h-0 overflow-y-auto bg-[var(--sidebar-background,#FFFFFF)] px-3 py-3.5 space-y-4 custom-scrollbar sidebar-scrollbar">
      {navGroups.map((group) => {
        const visibleItems = group.items.filter((item) => canAccessItem(item.access));
        if (visibleItems.length === 0) return null;

        return (
          <div key={group.title} className="space-y-1">
            {!collapsed && (
              <div className="px-3.5 pt-1.5 pb-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-text-secondary,#64748B)]">
                {group.title}
              </div>
            )}

            {visibleItems.map((item) => (
              <SidebarNavItem
                key={item.to || item.label}
                to={item.to}
                href={item.isExternal && item.href ? getAppHref(item.href) : undefined}
                icon={item.icon}
                label={item.label}
                isExternal={item.isExternal}
                exact={item.to === '/settings'}
                isCollapsed={collapsed}
                badgeCount={item.to === '/orders' ? pendingOrdersCount : 0}
                onNavigate={onItemClick}
              />
            ))}
          </div>
        );
      })}
    </nav>
  );

  return (
    <>
      {/* Desktop Sticky Theme-Aware Sidebar */}
      <aside
        className={`hidden md:flex flex-col h-full shrink-0 bg-[var(--sidebar-background,#FFFFFF)] border-r border-[var(--color-border,#E5E7EB)] transition-all duration-300 z-30 ${
          isCollapsed ? 'w-20' : 'w-[272px]'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 shrink-0 flex items-center justify-between px-4 bg-[var(--sidebar-background,#FFFFFF)] border-b border-[var(--color-border,#E5E7EB)]">
          <div className="flex items-center gap-3 min-w-0 overflow-hidden">
            <CafeLogo
              tenant={tenant}
              logoUrl={tenant.logoUrl}
              name={resolvedCafeName}
              size={38}
            />

            {!isCollapsed && (
              <div className="min-w-0 truncate">
                <div className="truncate font-display text-[15px] font-bold tracking-tight text-[var(--color-text-primary,#111827)] leading-tight">
                  {resolvedCafeName}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--color-text-secondary,#64748B)] mt-0.5">
                  <span className="inline-flex rounded-full h-1.5 w-1.5 shrink-0 bg-[var(--color-primary)]" />
                  <span className="truncate">Admin Console</span>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleCollapse}
            className="p-1.5 rounded-lg text-[var(--color-text-secondary,#64748B)] hover:text-[var(--sidebar-hover-text)] hover:bg-[var(--sidebar-hover-background)] transition-colors duration-150 cursor-pointer shrink-0"
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
          </button>
        </div>

        {/* Navigation Groups */}
        {renderNavGroups(isCollapsed)}

        {/* Sticky Profile & Sign Out Footer */}
        <ProfileSection
          user={user}
          isCollapsed={isCollapsed}
          onLogout={onLogout}
        />
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 z-50 md:hidden bg-[#111827]/45 backdrop-blur-xs"
            />

            <motion.div
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: 'spring', stiffness: 280, damping: 28 }}
              className="fixed inset-y-0 left-0 z-[60] w-[min(285px,calc(100vw-2.5rem))] md:hidden flex flex-col bg-[var(--sidebar-background,#FFFFFF)] border-r border-[var(--color-border,#E5E7EB)] overflow-x-hidden touch-scroll pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-2xl"
            >
              {/* Mobile Drawer Header */}
              <div className="h-16 shrink-0 flex items-center justify-between gap-2 px-4 bg-[var(--sidebar-background,#FFFFFF)] border-b border-[var(--color-border,#E5E7EB)]">
                <div className="flex items-center gap-3 min-w-0 flex-1 overflow-hidden">
                  <CafeLogo
                    tenant={tenant}
                    logoUrl={tenant.logoUrl}
                    name={resolvedCafeName}
                    size={38}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-display text-[15px] font-bold text-[var(--color-text-primary,#111827)] leading-tight">
                      {resolvedCafeName}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--color-text-secondary,#64748B)] mt-0.5">
                      <span className="inline-flex rounded-full h-1.5 w-1.5 shrink-0 bg-[var(--color-primary)]" />
                      <span className="truncate">Admin Console</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="shrink-0 p-1.5 rounded-lg text-[var(--color-text-secondary,#64748B)] hover:text-[var(--sidebar-hover-text)] hover:bg-[var(--sidebar-hover-background)] transition-colors duration-150 cursor-pointer"
                  aria-label="Close sidebar"
                >
                  <ChevronLeft size={19} />
                </button>
              </div>

              {/* Mobile Branch Switcher */}
              {branches.length > 0 && (
                <div className="shrink-0 border-b border-[#E5E7EB] bg-[#F8FAF9] px-4 py-3">
                  <label className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-wider text-[#64748B]">
                    Current branch
                  </label>
                  <CustomSelect
                    variant="light"
                    value={selectedBranchId}
                    onChange={(val) => {
                      onBranchChange(typeof val === 'object' ? val.target.value : val);
                      setSidebarOpen(false);
                    }}
                    options={branches.map((b) => ({
                      value: b._id,
                      label: `${b.name} (${b.code})${b.isMain ? ' · Main' : ''}`,
                      dot: b.isMain ? 'bg-[#047857]' : 'bg-emerald-400',
                    }))}
                    icon={Store}
                    className="w-full"
                  />
                </div>
              )}

              {/* Mobile Nav Groups */}
              {renderNavGroups(false, () => setSidebarOpen(false))}

              {/* Mobile Footer */}
              <ProfileSection
                user={user}
                isCollapsed={false}
                onNavigate={() => setSidebarOpen(false)}
                onLogout={onLogout}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
