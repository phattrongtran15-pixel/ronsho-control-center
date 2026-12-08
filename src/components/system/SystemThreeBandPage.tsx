import React from 'react';
import { CheckCircle2 } from 'lucide-react';

export interface KpiCardItem {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'neutral' | 'nominal' | 'warning' | 'critical';
}

interface SystemThreeBandPageProps {
  testId: string;
  code: string;
  topModel: string;
  title: string;
  subtitle: string;
  headerActions?: React.ReactNode;
  kpis: KpiCardItem[];
  radarChart?: React.ReactNode;
  reviewTitle: string;
  reviewCount: number;
  reviewEmptyText?: string;
  reviewContent?: React.ReactNode;
  detailTitle: string;
  detailActions?: React.ReactNode;
  detailContent: React.ReactNode;
}

const TONE_VALUE_CLASS: Record<NonNullable<KpiCardItem['tone']>, string> = {
  neutral: 'text-[var(--text-primary)]',
  nominal: 'text-[var(--accent-kicker)]',
  warning: 'text-amber-500',
  critical: 'text-[var(--data-coral)]',
};

const TONE_BORDER_CLASS: Record<NonNullable<KpiCardItem['tone']>, string> = {
  neutral: 'border-[var(--border-hairline)]',
  nominal: 'border-[var(--accent-primary)]/30',
  warning: 'border-amber-500/40',
  critical: 'border-[var(--data-coral)]/50',
};

/**
 * Standardized 3-Band Single-Page Layout for all System Control modules:
 * - Band 1 (Top): 3-Second Issue Radar (KPIs + Visual Intelligence chart)
 * - Band 2 (Middle): Review & Decision Zone (items requiring Ron's decision)
 * - Band 3 (Bottom): Clean Detail Ledger (row click opens Right Card Info)
 */
export const SystemThreeBandPage: React.FC<SystemThreeBandPageProps> = ({
  testId,
  code,
  topModel,
  title,
  subtitle,
  headerActions,
  kpis,
  radarChart,
  reviewTitle,
  reviewCount,
  reviewEmptyText = 'Không có điểm nóng cần quyết định — Trạng thái ổn định.',
  reviewContent,
  detailTitle,
  detailActions,
  detailContent,
}) => {
  return (
    <div data-testid={testId} className="space-y-6">
      {/* Compact Page Title Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-mono-tech uppercase tracking-[0.08em] text-[var(--text-muted)]">
            <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--accent-kicker)] font-bold">
              {code}
            </span>
            <span>{topModel}</span>
          </div>
          <h1 className="mt-1 text-[20px] sm:text-[22px] font-semibold tracking-tight text-[var(--text-primary)]">
            {title}
          </h1>
          <p className="text-[12.5px] text-[var(--text-secondary)]">{subtitle}</p>
        </div>
        {headerActions && <div className="flex items-center gap-2 shrink-0">{headerActions}</div>}
      </div>

      {/* BAND 1 · ĐẦU: 3-SECOND VISUAL INTELLIGENCE RADAR */}
      <section aria-label="3-Second Issue Radar" className="space-y-3">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {kpis.map((kpi) => {
            const tone = kpi.tone ?? 'neutral';
            return (
              <div
                key={kpi.label}
                className={`rounded-xl border bg-[var(--bg-surface)] px-4 py-3 ${TONE_BORDER_CLASS[tone]}`}
              >
                <div className="text-[11.5px] text-[var(--text-muted)] truncate">{kpi.label}</div>
                <div
                  className={`mt-1 text-[24px] font-semibold tabular-nums leading-tight ${TONE_VALUE_CLASS[tone]}`}
                >
                  {kpi.value}
                </div>
                {kpi.hint && (
                  <div className="mt-1 text-[11px] text-[var(--text-secondary)] truncate">
                    {kpi.hint}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {radarChart && (
          <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
            {radarChart}
          </div>
        )}
      </section>

      {/* BAND 2 · THÂN: REVIEW & DECISION ZONE */}
      <section
        aria-label="Review and Decision Zone"
        className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">{reviewTitle}</h2>
          <span
            className={`px-2 py-0.5 rounded-full font-mono-tech text-[11px] font-semibold ${
              reviewCount > 0
                ? 'bg-[var(--data-coral)]/15 text-[var(--data-coral)]'
                : 'bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)]'
            }`}
          >
            {reviewCount > 0 ? `${reviewCount} cần xử lý` : 'Ổn định'}
          </span>
        </div>

        {reviewCount === 0 || !reviewContent ? (
          <div className="py-4 px-3 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center gap-2.5 text-[12.5px] text-[var(--text-secondary)]">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent-kicker)] shrink-0" />
            <span>{reviewEmptyText}</span>
          </div>
        ) : (
          reviewContent
        )}
      </section>

      {/* BAND 3 · CUỐI: DETAIL LEDGER */}
      <section
        aria-label="Detail Ledger"
        className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">{detailTitle}</h2>
          {detailActions && <div className="flex items-center gap-2">{detailActions}</div>}
        </div>
        {detailContent}
      </section>
    </div>
  );
};
