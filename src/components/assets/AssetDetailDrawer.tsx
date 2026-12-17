import React from 'react';
import { CheckCircle2, FileCode2, ShieldAlert, X } from 'lucide-react';
import type { SelectedAssetDetail } from './unifiedAssetTypes';

interface AssetDetailDrawerProps {
  detail: SelectedAssetDetail | null;
  onClose: () => void;
}

const TONE_BADGE: Record<SelectedAssetDetail['statusTone'], string> = {
  forest:
    'border-emerald-500/35 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
  rust: 'border-red-500/40 bg-red-500/12 text-red-600 dark:text-red-400',
  slate: 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]',
};

export const AssetDetailDrawer: React.FC<AssetDetailDrawerProps> = ({ detail, onClose }) => {
  if (!detail) return null;

  return (
    <div
      role="dialog"
      aria-label={`Chi tiết tài sản ${detail.id}`}
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] h-full bg-[var(--bg-canvas)] border-l border-[var(--border-hairline)] flex flex-col overflow-hidden"
      >
        {/* HEADER */}
        <div className="shrink-0 px-5 py-4 border-b border-[var(--border-hairline)] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="text-[10.5px] uppercase tracking-[0.1em] font-semibold text-[var(--accent-kicker)]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {detail.id}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm border text-[10px] font-semibold uppercase tracking-wide ${TONE_BADGE[detail.statusTone]}`}
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {detail.statusTone === 'rust' ? (
                  <ShieldAlert className="w-3 h-3" />
                ) : (
                  <CheckCircle2 className="w-3 h-3" />
                )}
                {detail.statusLabel}
              </span>
            </div>
            <h2
              className="mt-1.5 text-[18px] leading-snug font-normal text-[var(--text-primary)] break-words"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {detail.title}
            </h2>
            {detail.subtitle && (
              <p className="mt-1 text-[12px] text-[var(--text-secondary)] break-words">
                {detail.subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thẻ chi tiết"
            className="w-7 h-7 rounded-sm border border-[var(--border-strong)] text-[var(--text-primary)] hover:border-[var(--data-coral)] inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* DESCRIPTION LIST (PatternFly Details Card) */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-3">
          <div className="flex items-center gap-1.5 text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-muted)]" style={{ fontFamily: 'var(--font-mono)' }}>
            <FileCode2 className="w-3.5 h-3.5" />
            <span>Hồ sơ thuộc tính chuẩn hóa</span>
          </div>
          <dl className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
            {detail.fields.map((f) => (
              <div key={f.label} className="py-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-3">
                <dt
                  className="text-[10.5px] uppercase tracking-[0.06em] text-[var(--text-muted)]"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {f.label}
                </dt>
                <dd
                  className={`sm:col-span-2 text-[12.5px] text-[var(--text-primary)] break-all ${
                    f.mono ? 'text-[11.5px]' : ''
                  }`}
                  style={
                    f.mono
                      ? { fontFamily: 'var(--font-mono)' }
                      : { fontFamily: 'var(--font-sans)' }
                  }
                >
                  {f.value || '—'}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </div>
  );
};
