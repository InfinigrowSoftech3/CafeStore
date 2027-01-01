import {
  Clock,
  Maximize2,
  Minimize2,
  Monitor,
  RefreshCw,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { getRoleLabel } from '@cafe/shared';
import { getStationLabel, playKdsSound } from '../../utils/kdsConstants';

export default function KdsSettingsView({
  settings,
  onUpdateSettings,
  isFullscreen,
  onToggleFullscreen,
  user,
  branchName,
  assignedStation,
  isOnline,
  sseConnected,
  onResync,
  loading,
}) {
  const roleLabel = getRoleLabel(user);
  const stationLabel = getStationLabel(assignedStation);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#111827]">
          KDS Settings
        </h2>
        <p className="mt-1 text-xs font-medium text-[#64748B] sm:text-sm">
          Configure kitchen audio cues, fullscreen display mode, timer alerts, and inspect terminal connectivity.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Audio & Display Controls */}
        <section className="rounded-2xl border border-[#E5E7EB] bg-white p-5 shadow-xs space-y-4">
          <h3 className="font-display text-base font-extrabold text-[#111827]">
            Sound & Screen Mode
          </h3>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-background,#F8FAF9)] p-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary-soft,#DCFCE7)] text-[var(--color-primary,#047857)]">
                {settings.audioEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
              </div>
              <div>
                <div className="text-xs font-bold text-[var(--color-text-primary,#111827)]">Sound Notifications</div>
                <div className="text-[11px] text-[var(--color-text-secondary,#64748B)]">
                  Chime on new orders, delays, and ready handoffs
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ audioEnabled: !settings.audioEnabled })
              }
              className={`rounded-xl px-4 py-2 text-xs font-extrabold transition cursor-pointer ${
                settings.audioEnabled
                  ? 'bg-[var(--color-primary,#047857)] text-[var(--color-primary-foreground,#FFFFFF)]'
                  : 'border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--color-text-secondary,#64748B)]'
              }`}
            >
              {settings.audioEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => playKdsSound('new-order')}
              className="rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] px-3 py-1.5 text-xs font-semibold text-[var(--color-primary,#047857)] hover:bg-[var(--color-primary-soft,#ECFDF5)] cursor-pointer"
            >
              Test New Order Chime
            </button>
            <button
              type="button"
              onClick={() => playKdsSound('delayed')}
              className="rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50 cursor-pointer"
            >
              Test Delay Tone
            </button>
            <button
              type="button"
              onClick={() => playKdsSound('ready')}
              className="rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] px-3 py-1.5 text-xs font-semibold text-[#16A34A] hover:bg-[#DCFCE7]/50 cursor-pointer"
            >
              Test Ready Tone
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-background,#F8FAF9)] p-3.5">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--color-primary-soft,#DCFCE7)] text-[var(--color-primary,#047857)]">
                {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
              </div>
              <div>
                <div className="text-xs font-bold text-[var(--color-text-primary,#111827)]">Fullscreen Kitchen Mode</div>
                <div className="text-[11px] text-[var(--color-text-secondary,#64748B)]">
                  Maximize screen real estate on kitchen monitors
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleFullscreen}
              className={`rounded-xl px-4 py-2 text-xs font-extrabold transition cursor-pointer ${
                isFullscreen
                  ? 'bg-[var(--color-primary,#047857)] text-[var(--color-primary-foreground,#FFFFFF)]'
                  : 'border border-[var(--color-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] text-[var(--color-primary,#047857)]'
              }`}
            >
              {isFullscreen ? 'Exit' : 'Enter'}
            </button>
          </div>
        </section>

        {/* Display Preferences & Timer Thresholds */}
        <section className="rounded-2xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-card,#FFFFFF)] p-5 shadow-xs space-y-4">
          <h3 className="font-display text-base font-extrabold text-[var(--color-text-primary,#111827)]">
            Display & Preparation Timers
          </h3>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border,#E5E7EB)] p-3 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-[var(--color-text-primary,#111827)]">Compact Ticket Layout</div>
              <div className="text-[11px] text-[var(--color-text-secondary,#64748B)]">Fit more tickets per screen row</div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(settings.compactCards)}
              onChange={(e) => onUpdateSettings({ compactCards: e.target.checked })}
              className="h-4 w-4 accent-[var(--color-primary,#047857)]"
            />
          </label>

          <label className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-border,#E5E7EB)] p-3 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-[var(--color-text-primary,#111827)]">Show Checked Items on Tickets</div>
              <div className="text-[11px] text-[var(--color-text-secondary,#64748B)]">Keep completed items struck-through instead of hiding</div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(settings.showCompletedItems)}
              onChange={(e) => onUpdateSettings({ showCompletedItems: e.target.checked })}
              className="h-4 w-4 accent-[var(--color-primary,#047857)]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-background,#F8FAF9)] p-3">
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--color-text-primary,#111827)]">
                <Clock size={12} className="text-amber-600" />
                Warning Alert (min)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={3}
                max={45}
                value={settings.warningMinutes}
                onChange={(e) =>
                  onUpdateSettings({
                    warningMinutes: Math.max(3, Math.min(45, Number(e.target.value) || 10)),
                  })
                }
                className="mt-1.5 h-9 w-full rounded-lg border border-[var(--color-input-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] px-2.5 text-xs font-bold text-[var(--color-text-primary,#111827)]"
              />
            </div>

            <div className="rounded-xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-background,#F8FAF9)] p-3">
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--color-text-primary,#111827)]">
                <Clock size={12} className="text-red-600" />
                Delayed Alert (min)
              </label>
              <input
                type="number"
                inputMode="numeric"
                min={5}
                max={90}
                value={settings.delayedMinutes}
                onChange={(e) =>
                  onUpdateSettings({
                    delayedMinutes: Math.max(5, Math.min(90, Number(e.target.value) || 20)),
                  })
                }
                className="mt-1.5 h-9 w-full rounded-lg border border-[var(--color-input-border,#E5E7EB)] bg-[var(--color-surface,#FFFFFF)] px-2.5 text-xs font-bold text-[var(--color-text-primary,#111827)]"
              />
            </div>
          </div>
        </section>

        {/* Assigned Terminal Information */}
        <section className="rounded-2xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-card,#FFFFFF)] p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Monitor size={17} className="text-[var(--color-primary,#047857)]" />
            <h3 className="font-display text-base font-extrabold text-[var(--color-text-primary,#111827)]">
              Assigned Terminal Information
            </h3>
          </div>
          <dl className="divide-y divide-[var(--color-border,#E5E7EB)] text-xs">
            <div className="flex justify-between py-2">
              <dt className="font-medium text-[var(--color-text-secondary,#64748B)]">Terminal Type</dt>
              <dd className="font-bold text-[var(--color-text-primary,#111827)]">Kitchen Display System (KDS)</dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="font-medium text-[var(--color-text-secondary,#64748B)]">Assigned Branch</dt>
              <dd className="font-bold text-[var(--color-primary,#047857)]">{branchName || 'Main Branch'}</dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="font-medium text-[var(--color-text-secondary,#64748B)]">Assigned Kitchen Station</dt>
              <dd className="font-bold text-[var(--color-primary,#047857)]">{stationLabel}</dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="font-medium text-[var(--color-text-secondary,#64748B)]">Operator</dt>
              <dd className="font-bold text-[var(--color-text-primary,#111827)]">{user?.name || 'Staff'}</dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="font-medium text-[var(--color-text-secondary,#64748B)]">Role & Access</dt>
              <dd className="font-bold text-[var(--color-text-primary,#111827)]">{roleLabel}</dd>
            </div>
          </dl>
        </section>

        {/* Connection Diagnostics */}
        <section className="rounded-2xl border border-[var(--color-border,#E5E7EB)] bg-[var(--color-card,#FFFFFF)] p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            {isOnline ? (
              <Wifi size={17} className="text-[#16A34A]" />
            ) : (
              <WifiOff size={17} className="text-red-600" />
            )}
            <h3 className="font-display text-base font-extrabold text-[var(--color-text-primary,#111827)]">
              Connection & Sync Status
            </h3>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-[var(--color-background,#F8FAF9)] px-3.5 py-2.5">
              <span className="font-medium text-[var(--color-text-secondary,#64748B)]">Network Connection</span>
              <span className={`font-bold ${isOnline ? 'text-[#16A34A]' : 'text-red-600'}`}>
                {isOnline ? 'Online' : 'Offline'}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-[var(--color-background,#F8FAF9)] px-3.5 py-2.5">
              <span className="font-medium text-[var(--color-text-secondary,#64748B)]">Live Order Stream (Socket.IO)</span>
              <span className={`font-bold ${sseConnected ? 'text-[#16A34A]' : 'text-amber-700'}`}>
                {sseConnected ? 'Connected · Real-Time' : 'Reconnecting / Polling'}
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={onResync}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--color-primary,#047857)] px-4 py-2.5 text-xs font-bold text-[var(--color-primary-foreground,#FFFFFF)] transition hover:bg-[var(--color-primary-hover,#065F46)] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Force Resync Orders & Menu
          </button>
        </section>
      </div>
    </div>
  );
}
