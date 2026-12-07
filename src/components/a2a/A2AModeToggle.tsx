import React from 'react';
import { Radio, RefreshCw, ShieldAlert } from 'lucide-react';
import { useA2AProtocol } from '../../state/A2AProtocolContext';
import { useI18n } from '../../i18n/I18nContext';

/**
 * Reusable top-right Demo Mode / Live Mode segmented switcher for Report 12 & Report 13.
 * Synchronizes directly with RON-SHO Bridge (:8001/a2a/live/*) & OpenClaw (:18789/a2a/v1)
 * and displays an honest fallback notice whenever localhost is unreachable.
 */
export const A2AModeToggle: React.FC = () => {
  const { bi } = useI18n();
  const { mode, connectionState, switchMode, refreshLive } = useA2AProtocol();
  const isSyncing = connectionState === 'LIVE_SYNCING';

  return (
    <div className="inline-flex items-center gap-1.5 shrink-0">
      <div
        role="group"
        aria-label={bi('Chọn chế độ dữ liệu A2A', 'Select A2A data mode')}
        data-testid="a2a-mode-toggle"
        className="inline-flex items-center h-9 border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-0.5"
      >
        <button
          type="button"
          data-testid="a2a-mode-demo"
          aria-pressed={mode === 'DEMO'}
          onClick={() => void switchMode('DEMO')}
          className={`h-full px-3 text-[12.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            mode === 'DEMO'
              ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          Demo Mode
        </button>
        <button
          type="button"
          data-testid="a2a-mode-live"
          aria-pressed={mode === 'LIVE'}
          onClick={() => void switchMode('LIVE')}
          className={`h-full px-3 text-[12.5px] font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
            mode === 'LIVE'
              ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Live Mode</span>
        </button>
      </div>

      <button
        type="button"
        onClick={() => void refreshLive()}
        disabled={isSyncing}
        aria-label={bi('Đồng bộ dữ liệu A2A', 'Sync A2A telemetry')}
        title={bi('Làm mới dữ liệu từ Bridge :8001 & OpenClaw :18789', 'Refresh from Bridge :8001 & OpenClaw :18789')}
        className="h-9 w-9 inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-50"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
      </button>
    </div>
  );
};

export const A2AFallbackNoticeBanner: React.FC = () => {
  const { bi } = useI18n();
  const { mode, connectionState, fallbackNotice, reachableEndpoints, switchMode } = useA2AProtocol();

  if (mode === 'DEMO') return null;

  if (connectionState === 'LIVE_CONNECTED') {
    return (
      <div
        data-testid="a2a-live-connected-banner"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5 border border-[var(--status-ok)] bg-[var(--status-ok-bg)] text-[13px]"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="status-dot status-dot-nominal" aria-hidden="true" />
          <span className="font-semibold text-[var(--status-ok)] whitespace-nowrap">
            {bi('Live Mode đang kết nối', 'Live Mode Connected')}
          </span>
          <span className="text-[var(--text-secondary)] truncate font-mono-tech text-[12px]">
            {reachableEndpoints.join(' · ')}
          </span>
        </div>
      </div>
    );
  }

  if (connectionState === 'LIVE_FALLBACK_DEMO' && fallbackNotice) {
    return (
      <div
        role="status"
        data-testid="a2a-fallback-banner"
        className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-4 py-3 border border-[var(--status-warn)] bg-[var(--status-warn-bg)] text-[13px]"
      >
        <div className="flex items-start gap-2.5 min-w-0">
          <ShieldAlert className="w-4 h-4 text-[var(--status-warn)] mt-0.5 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <span className="font-semibold text-[var(--status-warn)] mr-2">
              {bi('Tự động Fallback Demo Mode', 'Auto-Fallback to Demo Mode')}
            </span>
            <span className="text-[var(--text-primary)]">{fallbackNotice}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void switchMode('DEMO')}
          className="px-3 py-1.5 text-[12px] font-semibold border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {bi('Chuyển hẳn sang Demo Mode', 'Switch to Demo Mode')}
        </button>
      </div>
    );
  }

  return null;
};
