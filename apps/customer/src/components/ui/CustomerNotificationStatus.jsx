import { useState, useEffect } from 'react';
import { Bell, CheckCircle2, AlertCircle, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { isPushSupported, getNotificationPermission, subscribeToWebPush } from '../../utils/pushManager';

export default function CustomerNotificationStatus() {
  const [permission, setPermission] = useState('default');
  const [enabling, setEnabling] = useState(false);

  const refreshStatus = () => {
    if (!isPushSupported()) {
      setPermission('unsupported');
      return;
    }
    setPermission(getNotificationPermission());
  };

  useEffect(() => {
    refreshStatus();
  }, []);

  const handleEnable = async () => {
    setEnabling(true);
    try {
      await subscribeToWebPush();
      setPermission('granted');
      toast.success('☕ Notifications enabled successfully!');
    } catch (err) {
      if (err.message === 'PERMISSION_DENIED') {
        setPermission('denied');
        toast.error('Notifications are blocked by your browser settings.');
      } else {
        toast.error(err.message || 'Unable to enable notifications.');
      }
    } finally {
      setEnabling(false);
    }
  };

  if (permission === 'unsupported') {
    return (
      <div className="rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-sm">
        <p className="text-xs text-theme-text-secondary">Web notifications aren&apos;t supported on this browser.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-theme-border bg-theme-surface p-4 shadow-sm">
      <div className="flex flex-col justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            permission === 'granted'
              ? 'bg-theme-success-bg text-theme-success-text'
              : permission === 'denied'
              ? 'bg-theme-danger-bg text-theme-danger-text'
              : 'bg-theme-primary-subtle text-theme-primary-text'
          }`}>
            <Bell size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-theme-text-primary">Notifications</span>
              {permission === 'granted' ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-theme-success-bg px-2.5 py-0.5 text-xs font-semibold text-theme-success-text border border-theme-success-border">
                  <CheckCircle2 size={12} /> Notifications Enabled
                </span>
              ) : permission === 'denied' ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-theme-danger-bg px-2.5 py-0.5 text-xs font-semibold text-theme-danger-text border border-theme-danger-border">
                  <XCircle size={12} /> Notifications Blocked
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-theme-surface-elevated px-2.5 py-0.5 text-xs font-semibold text-theme-text-secondary border border-theme-border">
                  Notifications Disabled
                </span>
              )}
            </div>
            <p className="text-xs text-theme-text-secondary mt-0.5">
              {permission === 'granted'
                ? 'You are all set to receive weekend specials, menu updates, and offers directly in this browser.'
                : permission === 'denied'
                ? 'Notifications are blocked in your browser site settings. Tap the lock icon in the address bar to allow them.'
                : 'Turn on notifications to get instant café updates and exclusive weekend specials.'}
            </p>
          </div>
        </div>

        {permission === 'default' && (
          <button
            onClick={handleEnable}
            disabled={enabling}
            className="btn-primary text-xs py-2 px-3 shrink-0 justify-center disabled:opacity-60"
          >
            {enabling ? 'Enabling...' : 'Enable Notifications'}
          </button>
        )}
      </div>
    </div>
  );
}
