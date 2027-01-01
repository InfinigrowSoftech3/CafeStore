import React, { useState, useEffect } from 'react';
import {
  Zap,
  UtensilsCrossed,
  ShoppingBag,
  Bike,
  Receipt,
  Users,
  LayoutGrid,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import POSNavItem, { POS_NAV_ROUTES } from './pos/POSNavItem';

export default function POSSidebar({
  onSelectNav,
  heldOrdersCount = 0,
  isOnline = true,
  isCollapsed = false,
  onToggleCollapse,
}) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const navItems = [
    { id: 'counter', to: POS_NAV_ROUTES.counter, label: 'Counter', icon: Zap },
    { id: 'dine_in', to: POS_NAV_ROUTES.dine_in, label: 'Dine-in', icon: UtensilsCrossed },
    { id: 'takeaway', to: POS_NAV_ROUTES.takeaway, label: 'Takeaway', icon: ShoppingBag },
    { id: 'delivery', to: POS_NAV_ROUTES.delivery, label: 'Delivery', icon: Bike },
    {
      id: 'orders',
      to: POS_NAV_ROUTES.orders,
      label: 'Orders',
      icon: Receipt,
      badge: heldOrdersCount > 0 ? heldOrdersCount : null,
    },
    { id: 'customers', to: POS_NAV_ROUTES.customers, label: 'Customers', icon: Users },
    { id: 'tables', to: POS_NAV_ROUTES.tables, label: 'Tables & Floor', icon: LayoutGrid },
    { id: 'reports', to: POS_NAV_ROUTES.reports, label: 'Reports', icon: BarChart3 },
    { id: 'settings', to: POS_NAV_ROUTES.settings, label: 'Settings', icon: Settings },
  ];

  const formattedTime = currentTime.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  const formattedDate = currentTime.toLocaleDateString([], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

  return (
    <aside
      className={`h-full bg-[var(--sidebar-background,#FFFFFF)] border-r border-[var(--color-border,#E5E7EB)] flex flex-col justify-between select-none shrink-0 transition-all duration-200 z-20 ${
        isCollapsed ? 'w-[70px]' : 'w-[216px]'
      }`}
    >
      {/* Navigation Items */}
      <nav aria-label="POS Operations Navigation" className="p-2.5 space-y-1 overflow-y-auto sidebar-scrollbar flex-1">
        {!isCollapsed && (
          <div className="px-3.5 py-2 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-text-secondary,#64748B)]">
            POS Operations
          </div>
        )}

        {navItems.map((item) => (
          <POSNavItem
            key={item.id}
            id={item.id}
            to={item.to}
            label={item.label}
            icon={item.icon}
            badge={item.badge}
            isCollapsed={isCollapsed}
            onSelect={onSelectNav}
          />
        ))}
      </nav>

      {/* Bottom Station Status & Clock */}
      <div className="p-2.5 bg-[var(--sidebar-background,#FFFFFF)] border-t border-[var(--color-border,#E5E7EB)] space-y-2 shrink-0">
        <div
          className={`flex items-center rounded-xl px-2.5 py-2 text-xs border ${
            isOnline
              ? 'bg-[var(--success-bg,#DCFCE7)] border-[var(--success-border,#86EFAC)] text-[var(--success-text,#166534)]'
              : 'bg-red-50 border-red-200 text-red-700'
          } ${isCollapsed ? 'justify-center' : 'justify-between'}`}
          title={isOnline ? 'Station Online' : 'Offline Mode'}
        >
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                isOnline ? 'bg-[#16A34A]' : 'bg-[#EF4444]'
              }`}
            />
            {!isCollapsed && (
              <span className="font-semibold text-[11px] tracking-wide">
                {isOnline ? 'Station Online' : 'Offline Mode'}
              </span>
            )}
          </div>
          {!isCollapsed && (
            <span className="text-[10px] text-[var(--success-text,#166534)] font-mono font-semibold">Live</span>
          )}
        </div>

        {!isCollapsed && (
          <div className="px-2.5 py-2 text-center bg-[var(--color-surface,#FFFFFF)] rounded-xl border border-[var(--color-border,#E5E7EB)]">
            <div className="font-mono font-bold text-sm text-[var(--color-text-primary,#111827)] tracking-wider tabular-nums">
              {formattedTime}
            </div>
            <div className="text-[10.5px] font-medium text-[var(--color-primary)]">
              {formattedDate}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleCollapse}
          className="w-full flex items-center justify-center p-2 rounded-xl text-[var(--color-text-secondary,#64748B)] hover:text-[var(--color-primary)] hover:bg-[var(--color-primary-soft)] transition-colors duration-150 border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] touch-press cursor-pointer"
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>
    </aside>
  );
}
