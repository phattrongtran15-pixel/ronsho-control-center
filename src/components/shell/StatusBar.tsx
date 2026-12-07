import React from 'react';
import { formatVietnamTime, shortHash } from '../../data/adapter';
import { useControlCenter } from '../../state/ControlCenterContext';
import { useI18n } from '../../i18n/I18nContext';

export const StatusBar: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot, setImportModalOpen } = useControlCenter();
  const { meta } = snapshot;

  const modeDisplay =
    meta.dataMode === 'DEMO'
      ? t('common.demoFixture')
      : meta.dataMode === 'IMPORTED'
        ? bi('Snapshot nhập', 'Imported')
        : bi('Đã kết nối', 'Connected');

  return (
    <footer className="no-print hidden md:flex sticky bottom-0 z-20 h-9 bg-[var(--bg-surface)] border-t border-[var(--border-hairline)] px-4 items-center justify-between gap-4 text-[12.5px] text-[var(--text-secondary)] min-w-0 overflow-hidden">
      <div className="flex items-center gap-3 min-w-0 overflow-hidden whitespace-nowrap">
        <button
          type="button"
          onClick={() => setImportModalOpen(true)}
          className="hover:text-[var(--text-primary)] transition-colors shrink-0 cursor-pointer"
        >
          {bi('Nguồn:', 'Mode:')} <strong className="text-[var(--text-primary)]">{modeDisplay}</strong>
        </button>
        <span aria-hidden="true" className="text-[var(--border-strong)]">·</span>
        <span className="truncate tabular-nums">
          Snapshot: {formatVietnamTime(meta.captureAt)}
        </span>
        <span aria-hidden="true" className="hidden lg:inline text-[var(--border-strong)]">·</span>
        <span className="hidden lg:inline font-mono-tech text-[12px] shrink-0">HEAD {shortHash(meta.gitHead, 10)}</span>
      </div>

      <div className="flex items-center gap-3 shrink-0 whitespace-nowrap">
        <span className="hidden xl:inline">
          Baseline: <span className="font-mono-tech text-[12px]">{meta.baseline}</span> ({meta.baselineVerified ? bi('Đã xác minh', 'Verified') : bi('Chưa xác minh trong Sandbox', 'Unverified in Sandbox')})
        </span>
        <span aria-hidden="true" className="hidden xl:inline text-[var(--border-strong)]">·</span>
        <span className="tabular-nums">v{meta.version}</span>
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
          {meta.lastError
            ? bi('Lỗi / Dữ liệu cũ', 'Error / Stale')
            : meta.freshness === 'DEMO_SNAPSHOT'
              ? bi('Mẫu kiểm định', 'Demo Snapshot')
              : meta.freshness}
        </span>
      </div>
    </footer>
  );
};
