import React from 'react';
import { AlertTriangle, Home, RotateCcw, Trash2 } from 'lucide-react';

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  scope?: string;
  onGoHome?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  cacheCleared: boolean;
}

const SAFE_KEEP_KEYS = new Set(['ronsho_cc_settings_v2', 'ronsho_cc_locale']);

export function clearSafeControlCenterCache(): number {
  let removed = 0;
  try {
    Object.keys(window.localStorage).forEach((key) => {
      if ((key.startsWith('ronsho_') || key.startsWith('ron_sho_')) && !SAFE_KEEP_KEYS.has(key)) {
        window.localStorage.removeItem(key);
        removed += 1;
      }
    });
  } catch {
    // ignore storage access errors
  }
  return removed;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      cacheCleared: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[ErrorBoundary:${this.props.scope ?? 'app'}] Caught render error:`, error, info.componentStack);
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, error: null, cacheCleared: false });
  };

  private handleGoHome = (): void => {
    if (this.props.onGoHome) {
      this.props.onGoHome();
    } else if (typeof window !== 'undefined') {
      window.location.hash = '#/M01_EXECUTIVE';
    }
    this.setState({ hasError: false, error: null, cacheCleared: false });
  };

  private handleClearCache = (): void => {
    clearSafeControlCenterCache();
    this.setState({ cacheCleared: true });
    if (this.props.scope === 'root' && typeof window !== 'undefined') {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, error: null });
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const scopeLabel = this.props.scope ?? 'workspace';
    const message = this.state.error?.message || 'Unexpected rendering error occurred.';

    return (
      <div
        role="alert"
        data-testid="error-boundary-fallback"
        data-error-scope={scopeLabel}
        className="w-full min-h-[280px] flex items-center justify-center p-4 sm:p-6"
      >
        <div className="w-full max-w-lg border border-[var(--border-strong,#3f3f46)] bg-[var(--bg-surface,#121216)] text-[var(--text-primary,#f4f4f5)] p-5 sm:p-6 shadow-2xl space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 shrink-0 border border-[var(--status-danger,#ef4444)] bg-[var(--status-danger-bg,rgba(239,68,68,0.12))] text-[var(--status-danger,#ef4444)] inline-flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="font-mono-tech text-[10.5px] font-bold uppercase tracking-[0.12em] text-[var(--status-danger,#ef4444)]">
                SAFE RESCUE · {scopeLabel}
              </div>
              <h2 className="text-[16px] font-bold leading-snug">
                Phân vùng giao diện gặp lỗi ngoài ý muốn
              </h2>
              <p className="text-[12.5px] text-[var(--text-secondary,#a1a1aa)] break-words">
                {message}
              </p>
            </div>
          </div>

          {this.state.cacheCleared && (
            <div className="text-[12px] font-mono-tech px-3 py-2 border border-[var(--status-ok,#10b981)] text-[var(--status-ok,#10b981)]">
              Đã xóa cache cục bộ an toàn (giữ nguyên cài đặt ngôn ngữ & giao diện).
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-hairline,#27272a)]">
            <button
              type="button"
              onClick={this.handleRetry}
              data-testid="error-boundary-retry"
              className="h-9 px-3.5 inline-flex items-center gap-1.5 bg-[var(--accent-primary,#f97316)] text-[var(--accent-primary-ink,#09090b)] font-mono-tech text-[11px] font-bold uppercase tracking-[0.08em] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Thử lại</span>
            </button>

            <button
              type="button"
              onClick={this.handleGoHome}
              data-testid="error-boundary-home"
              className="h-9 px-3.5 inline-flex items-center gap-1.5 border border-[var(--border-strong,#3f3f46)] bg-[var(--bg-elevated,#18181b)] text-[var(--text-primary,#f4f4f5)] font-mono-tech text-[11px] font-semibold uppercase tracking-[0.08em] cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Về M01</span>
            </button>

            <button
              type="button"
              onClick={this.handleClearCache}
              data-testid="error-boundary-clear-cache"
              className="h-9 px-3.5 inline-flex items-center gap-1.5 border border-[var(--border-hairline,#27272a)] bg-[var(--bg-canvas,#09090b)] text-[var(--text-secondary,#a1a1aa)] hover:text-[var(--text-primary,#f4f4f5)] font-mono-tech text-[11px] font-semibold uppercase tracking-[0.08em] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Xóa cache an toàn</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
