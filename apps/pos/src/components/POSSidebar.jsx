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

export default function POSSidebar({
  activeNav = 'counter',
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
    { id: 'counter', label: 'Counter', icon: Zap },
    { id: 'dine_in', label: 'Dine-in', icon: UtensilsCrossed },
    { id: 'takeaway', label: 'Takeaway', icon: ShoppingBag },
    { id: 'delivery', label: 'Delivery', icon: Bike },
    {
      id: 'orders',
      label: 'Orders',
      icon: Receipt,
      badge: heldOrdersCount > 0 ? heldOrdersCount : null,
    },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'tables', label: 'Tables & Floor', icon: LayoutGrid },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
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
      style={{ backgroundColor: 'var(--sidebar-bg)', borderColor: 'var(--sidebar-border)' }}
      className={`h-full border-r flex flex-col justify-between select-none shrink-0 transition-all duration-200 z-20 ${
        isCollapsed ? 'w-[70px]' : 'w-[210px]'
      }`}
    >
      {/* Navigation Items */}
      <div className="p-2.5 space-y-1 overflow-y-auto sidebar-scrollbar flex-1">
        {!isCollapsed && (
          <div style={{ color: 'var(--sidebar-text-muted)' }} className="px-3 py-2 text-[10px] font-bold uppercase tracking-wider">
            POS Operations
          </div>
        )}

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectNav(item.id)}
              title={isCollapsed ? item.label : undefined}
              style={
                isActive
                  ? { backgroundColor: 'var(--sidebar-active-bg)', color: 'var(--sidebar-active-text)' }
                  : { color: 'var(--sidebar-text-muted)' }
              }
              className={`group relative w-full flex items-center rounded-xl transition-all duration-200 touch-press text-left cursor-pointer ${
                isCollapsed
                  ? 'justify-center p-3'
                  : 'gap-3 px-3 py-2.5 min-h-[42px]'
              } ${
                isActive
                  ? 'shadow-xs font-bold'
                  : 'hover:text-white hover:bg-white/10 font-medium'
              }`}
            >
              {isActive && (
                <span
                  style={{ backgroundColor: 'var(--sidebar-active-border)' }}
                  className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full"
                />
              )}

              <Icon
                size={18}
                style={isActive ? { color: 'var(--sidebar-active-text)' } : undefined}
                className={`shrink-0 transition-colors ${
                  isActive ? '' : 'opacity-80 group-hover:text-white group-hover:opacity-100'
                }`}
              />

              {!isCollapsed && (
                <span className="text-xs sm:text-sm truncate flex-1">
                  {item.label}
                </span>
              )}

              {item.badge !== null && item.badge !== undefined && (
                <span
                  style={isActive ? { backgroundColor: 'var(--primary)', color: 'var(--primary-foreground)' } : undefined}
                  className={`text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded-full ${
                    isActive ? '' : 'bg-[#F59E0B] text-white'
                  } ${
                    isCollapsed
                      ? 'absolute top-1.5 right-1.5 text-[9px] px-1 py-0'
                      : ''
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Status & Clock */}
      <div
        style={{ backgroundColor: 'var(--sidebar-secondary-bg)', borderColor: 'var(--sidebar-border)' }}
        className="p-2.5 border-t space-y-2 shrink-0"
      >
        <div
          className={`flex items-center rounded-xl px-2.5 py-1.5 text-xs border ${
            isOnline
              ? 'bg-[#087443]/40 border-[#22C55E]/30 text-[#DCFCE7]'
              : 'bg-red-500/20 border-red-400/40 text-red-100'
          } ${isCollapsed ? 'justify-center' : 'justify-between'}`}
          title={isOnline ? 'Terminal Online' : 'Terminal Offline'}
        >
          <div className="flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                isOnline ? 'bg-[#22C55E]' : 'bg-[#EF4444]'
              }`}
            />
            {!isCollapsed && (
              <span className="font-bold text-[10px] uppercase tracking-wider">
                {isOnline ? 'Station Online' : 'Offline Mode'}
              </span>
            )}
          </div>
          {!isCollapsed && (
            <span className="text-[10px] opacity-80 font-mono">Live</span>
          )}
        </div>

        {!isCollapsed && (
          <div className="px-2.5 py-1.5 text-center bg-white/5 rounded-xl border border-white/10">
            <div className="font-mono font-bold text-sm text-white tracking-wider tabular-nums">
              {formattedTime}
            </div>
            <div className="text-[10px] font-medium text-[#DCFCE7]/70">
              {formattedDate}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={onToggleCollapse}
          className="w-full flex items-center justify-center p-2 rounded-xl text-[#DCFCE7]/75 hover:text-white hover:bg-white/10 transition border border-white/10 touch-press cursor-pointer"
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>
    </aside>
  );
}
