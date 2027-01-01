import { useEffect } from 'react';
import { AlertTriangle, X, Loader2 } from 'lucide-react';

export default function ConfirmDialog({
  isOpen,
  title = 'Are you sure?',
  message = 'This action cannot be undone.',
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  confirmVariant = 'danger', // 'danger' | 'primary' | 'warning'
  onConfirm,
  onClose,
  loading = false,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen) return null;

  const btnColor = confirmVariant === 'danger'
    ? 'bg-theme-danger hover:brightness-95 text-white'
    : confirmVariant === 'warning'
    ? 'bg-theme-warning hover:brightness-95 text-white'
    : 'bg-theme-primary hover:bg-theme-primary-hover text-theme-primary-foreground';

  const iconWrap = confirmVariant === 'danger'
    ? 'bg-theme-danger-bg text-theme-danger-text border-theme-danger-border'
    : confirmVariant === 'warning'
    ? 'bg-theme-warning-bg text-theme-warning-text border-theme-warning-border'
    : 'bg-theme-primary-subtle text-theme-primary-text border-theme-primary-border';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
      style={{ backgroundColor: 'var(--theme-modal-overlay)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose?.();
      }}
    >
      <div className="w-full max-w-md rounded-xl border border-theme-border bg-theme-surface p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${iconWrap}`}>
              <AlertTriangle size={18} />
            </div>
            <div className="min-w-0">
              <h3 id="confirm-dialog-title" className="text-base font-semibold text-theme-text-primary">{title}</h3>
              <p className="text-sm text-theme-text-secondary mt-1 leading-relaxed">{message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-theme-text-muted hover:bg-theme-hover hover:text-theme-text-primary transition disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-theme-divider">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-xl border border-theme-border bg-theme-surface px-4 py-2 text-sm font-medium text-theme-text-secondary hover:bg-theme-hover transition disabled:opacity-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition disabled:opacity-60 ${btnColor}`}
          >
            {loading && <Loader2 size={14} className="animate-spin" />}
            {loading ? 'Processing...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
