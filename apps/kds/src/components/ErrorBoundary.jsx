import React from 'react';
import { AlertTriangle, RefreshCw, Trash2 } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      detailsOpen: false,
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    console.error('[KDS ErrorBoundary caught an unhandled error]:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetAndClear = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (_err) {
      // Ignore cleanup error
    }
    window.location.href = window.location.origin;
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] bg-theme-background text-theme-text-primary flex items-center justify-center p-4 sm:p-6 font-sans">
          <div className="w-full max-w-lg rounded-2xl border border-theme-border bg-theme-surface p-6 sm:p-8 shadow-sm text-center">
            <div className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-theme-warning-bg border border-theme-warning-border px-3 py-1 text-xs font-semibold text-theme-warning-text">
              <AlertTriangle size={14} className="text-theme-warning" />
              <span>Kitchen Display Recovery</span>
            </div>

            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-theme-warning-bg text-theme-warning border border-theme-warning-border">
              <AlertTriangle size={28} />
            </div>

            <h1 className="text-xl font-semibold tracking-tight text-theme-text-primary mb-2">
              Kitchen Display Needs Attention
            </h1>
            <p className="text-sm text-theme-text-secondary mb-6 max-w-sm mx-auto leading-relaxed">
              The ticket board protected the active queue. You can reload the kitchen display or reset the local station.
            </p>

            <div className="space-y-3 mb-6">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-theme-warning hover:brightness-95 text-stone-950 font-bold text-sm shadow-md transition active:scale-98 min-h-[48px]"
              >
                <RefreshCw size={16} />
                <span>Reload Kitchen Display</span>
              </button>

              <button
                type="button"
                onClick={this.handleResetAndClear}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-theme-surface-muted hover:bg-theme-danger-bg hover:text-theme-danger-text hover:border-theme-danger-border text-theme-text-secondary font-semibold text-xs border border-theme-border transition active:scale-98 min-h-[44px]"
              >
                <Trash2 size={15} />
                <span>Clear Cache & Reset Station</span>
              </button>
            </div>

            <div className="text-left border-t border-theme-divider pt-4">
              <button
                type="button"
                onClick={() => this.setState(prev => ({ detailsOpen: !prev.detailsOpen }))}
                className="text-xs text-theme-text-secondary hover:text-theme-text-primary font-mono underline"
              >
                {this.state.detailsOpen ? 'Hide Diagnostic Details' : 'Show Diagnostic Details'}
              </button>
              {this.state.detailsOpen && (
                <div className="mt-3 p-3 rounded-xl bg-theme-surface-muted border border-theme-border text-xs text-theme-danger-text font-mono overflow-x-auto max-h-48 leading-relaxed">
                  <div className="font-bold mb-1">{String(this.state.error?.message || this.state.error)}</div>
                  <pre className="text-theme-text-secondary whitespace-pre-wrap">{this.state.errorInfo?.componentStack || this.state.error?.stack}</pre>
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
