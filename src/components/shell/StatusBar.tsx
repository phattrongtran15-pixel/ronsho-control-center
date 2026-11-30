import React from 'react';
import { shortHash } from '../../data/adapter';
import { useControlCenter } from '../../state/ControlCenterContext';
import { useI18n } from '../../i18n/I18nContext';

export const StatusBar: React.FC = () => {
  const { bi } = useI18n();
  const { snapshot, setImportModalOpen } = useControlCenter();
  const { meta } = snapshot;

  return (
    <footer className="no-print hidden md:flex sticky bottom-0 z-20 h-8 bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] px-4 items-center justify-between gap-4 font-mono-tech text-[11px] text-[var(--text-secondary)]">
      <div className="flex items-center gap-3 min-w-0 overflow-hidden whitespace-nowrap">
        <button
          type="button"
          onClick={() => setImportModalOpen(true)}
          className="hover:text-[var(--text-primary)] transition-colors shrink-0 uppercase"
        >
          Mode: <strong className="text-[var(--text-primary)]">{meta.dataMode}</strong>
        </button>
        <span aria-hidden="true" className="text-[var(--border-strong)]">·</span>
        <span className="truncate">Snapshot: {meta.captureAt}</span>
        <span aria-hidden="true" className="text-[var(--border-strong)]">·</span>
        <span className="shrink-0">HEAD {shortHash(meta.gitHead, 10)}</span>
      </div>

      <div className="flex items-center gap-3 shrink-0 whitespace-nowrap">
        <span className="hidden lg:inline">
          Baseline: {meta.baseline} ({meta.baselineVerified ? bi('Đã xác minh', 'Verified') : bi('Chưa xác minh trong Sandbox', 'Unverified in Sandbox')})
        </span>
        <span aria-hidden="true" className="hidden lg:inline text-[var(--border-strong)]">·</span>
        <span>v{meta.version}</span>
        <span aria-hidden="true" className="text-[var(--border-strong)]">·</span>
        <span
          className={
            meta.lastError
              ? 'text-[var(--data-coral)] font-bold'
              : meta.freshness === 'STALE'
                ? 'text-[var(--accent-kicker)] font-bold'
                : 'text-[var(--data-emerald)] font-semibold'
          }
        >
          {meta.lastError ? 'ERROR / STALE' : meta.freshness}
        </span>
      </div>
    </footer>
  );
};
