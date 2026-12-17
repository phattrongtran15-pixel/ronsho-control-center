import React from 'react';
import { CheckCircle2 } from 'lucide-react';

export interface KpiCardItem {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'neutral' | 'info' | 'success' | 'nominal' | 'warning' | 'critical';
  onClick?: () => void;
  active?: boolean;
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
  belowRadarContent?: React.ReactNode;
  reviewTitle: string;
  reviewCount: number;
  reviewEmptyText?: string;
  reviewContent?: React.ReactNode;
  hideReviewBand?: boolean;
  detailTitle?: string;
  detailActions?: React.ReactNode;
  detailContent?: React.ReactNode;
}

const TONE_VALUE_CLASS: Record<NonNullable<KpiCardItem['tone']>, string> = {
  neutral: 'text-[var(--text-primary)]',
  info: 'text-sky-400',
  success: 'text-emerald-400',
  nominal: 'text-[var(--accent-kicker)]',
  warning: 'text-amber-400',
  critical: 'text-[var(--data-coral)]',
};

const TONE_BORDER_CLASS: Record<NonNullable<KpiCardItem['tone']>, string> = {
  neutral: 'border-[var(--border-strong)]',
  info: 'border-sky-500/45',
  success: 'border-emerald-500/45',
  nominal: 'border-[var(--accent-primary)]/40',
  warning: 'border-amber-500/45',
  critical: 'border-[var(--data-coral)]/50',
};

/**
 * Standardized Unified Vertical Grid Layout (1 : 2 : 2 : 6 : 6 : 6 · 1U = 48px):
 * - Band 1 (1U = 48px): Top CommandBar (rendered in App shell, flush with Sidebar header)
 * - Band 2 (2U = 96px): Page Identity Header + Actions (non-overlapping, flush with Sidebar Band 2)
 * - Band 3 (2U = 96px): 4 KPI Cards Strip (flush with Sidebar Band 3)
 * - Band 4 (6U = 288px): Visual Intelligence Radar / Charts (flush with Sidebar Band 4)
 * - Band 5 (6U = 288px): Review & Decision Queue (STRICT fixed height + internal scroll; never jumps)
 * - Band 6 (6U = 288px): Detail Ledger (fixed height + internal scroll; consistent cadence)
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
  belowRadarContent,
  reviewTitle,
  reviewCount,
  reviewEmptyText = 'Không có điểm nóng cần quyết định — Trạng thái ổn định.',
  reviewContent,
  hideReviewBand = false,
  detailTitle,
  detailActions,
  detailContent,
}) => {
  return (
    <div data-testid={testId} className="w-full pb-20 md:pb-0">
      {/* BAND 2 (STICKY PAGE HEADLINE — stays locked below CommandBar when scrolling) */}
      <header
        data-testid="system-page-header"
        data-grid-band="2"
        data-grid-units="2"
        className="w-full md:sticky md:top-12 md:z-20 md:h-[76px] md:min-h-[76px] md:max-h-[76px] border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-md flex items-center"
      >
        <div className="w-full max-w-[1440px] mx-auto px-0 md:px-6 lg:px-8 py-2 md:py-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[10.5px] sm:text-[11px] font-mono-tech uppercase tracking-[0.08em] text-[var(--text-muted)]">
              <span className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--accent-kicker)] font-bold whitespace-nowrap shrink-0">
                {code}
              </span>
              <span className="truncate">{topModel}</span>
            </div>
            <h1 className="mt-0.5 text-[15px] sm:text-[20px] font-semibold tracking-tight text-[var(--text-primary)] leading-tight truncate">
              {title}
            </h1>
            <p className="mt-0.5 text-[11.5px] sm:text-[12px] text-[var(--text-secondary)] leading-snug line-clamp-1">
              {subtitle}
            </p>
          </div>
          {headerActions && <div className="flex items-center gap-2 shrink-0">{headerActions}</div>}
        </div>
      </header>

      {/* BAND 3 (2U = 96px on lg+ single-row; auto-height on mobile/md when KPIs wrap to 2 rows) */}
      <section
        aria-label="Key Metrics"
        data-testid="system-band-3"
        data-grid-band="3"
        data-grid-units="2"
        className="w-full lg:h-[96px] lg:min-h-[96px] lg:max-h-[96px] border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center"
      >
        <div className="w-full max-w-[1440px] mx-auto px-0 md:px-6 lg:px-8 py-2.5 lg:py-2 lg:h-full">
          <div
            className={`grid grid-cols-2 gap-2 sm:gap-2.5 lg:h-full ${
              kpis.length >= 6
                ? 'sm:grid-cols-3 lg:grid-cols-6'
                : kpis.length >= 5
                  ? 'lg:grid-cols-5'
                  : 'lg:grid-cols-4'
            }`}
          >
            {kpis.map((kpi) => {
              const tone = kpi.tone ?? 'neutral';
              const interactiveClass = kpi.onClick
                ? 'cursor-pointer active:scale-[0.98] hover:bg-[var(--bg-hover)]/60 hover:border-[var(--accent-primary)]/60 transition-all text-left'
                : '';
              const activeClass = kpi.active ? 'ring-1 ring-[var(--accent-primary)]' : '';
              const content = (
                <>
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="text-[11px] text-[var(--text-muted)] truncate leading-tight">
                      {kpi.label}
                    </div>
                    {kpi.onClick && (
                      <span className="text-[9.5px] font-mono-tech text-[var(--text-muted)] opacity-75 shrink-0">
                        Lọc ↗
                      </span>
                    )}
                  </div>
                  <div
                    className={`mt-0.5 text-[17px] sm:text-[22px] font-semibold tabular-nums leading-tight ${TONE_VALUE_CLASS[tone]}`}
                  >
                    {kpi.value}
                  </div>
                  {kpi.hint && (
                    <div className="mt-0.5 text-[10.5px] text-[var(--text-secondary)] truncate leading-tight">
                      {kpi.hint}
                    </div>
                  )}
                </>
              );

              if (kpi.onClick) {
                return (
                  <button
                    key={kpi.label}
                    type="button"
                    onClick={kpi.onClick}
                    className={`interactive-surface relative overflow-hidden rounded-xl border bg-[var(--bg-surface)] px-3 py-2 sm:px-3.5 lg:h-full flex flex-col justify-center ${TONE_BORDER_CLASS[tone]} ${interactiveClass} ${activeClass}`}
                  >
                    {content}
                  </button>
                );
              }

              return (
                <div
                  key={kpi.label}
                  className={`interactive-surface relative overflow-hidden rounded-xl border bg-[var(--bg-surface)] px-3 py-2 sm:px-3.5 lg:h-full flex flex-col justify-center ${TONE_BORDER_CLASS[tone]} ${activeClass}`}
                >
                  {content}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* BAND 4 (6U = 288px on lg+; auto-height on mobile/md so stacked charts never clip) */}
      {radarChart && (
        <section
          aria-label="3-Second Issue Radar"
          data-testid="system-band-4"
          data-grid-band="4"
          data-grid-units="6"
          className="w-full lg:h-[288px] lg:min-h-[288px] lg:max-h-[288px] border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-col"
        >
          <div className="w-full max-w-[1440px] mx-auto px-0 md:px-6 lg:px-8 py-2.5 flex-1 min-h-0 flex flex-col">
            <div className="border-glow-surface relative flex-1 min-h-0 overflow-visible lg:overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 sm:p-3">
              {radarChart}
            </div>
          </div>
        </section>
      )}

      {belowRadarContent && (<section aria-label="Work Issuance Ledger" data-testid="system-band-4b" className="w-full border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]"><div className="w-full max-w-[1440px] mx-auto px-0 md:px-6 lg:px-8 py-2.5">{belowRadarContent}</div></section>)}

      {/* BAND 5 (6U = 288px) · REVIEW & DECISION ZONE */}
      {!hideReviewBand && (
        <section
          aria-label="Review and Decision Zone"
          data-testid="system-band-5"
          data-grid-band="5"
          data-grid-units="6"
          className="w-full md:h-[288px] md:min-h-[288px] md:max-h-[288px] border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-col"
        >
          <div className="w-full max-w-[1440px] mx-auto px-0 md:px-6 lg:px-8 py-2.5 flex-1 min-h-0 flex flex-col">
            <div className="border-glow-surface relative flex-1 min-h-0 flex flex-col overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)]">
              <div className="shrink-0 px-4 py-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 bg-[var(--bg-surface)]">
                <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                  {reviewTitle}
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-full font-mono-tech text-[11px] font-semibold shrink-0 ${
                    reviewCount > 0
                      ? 'bg-[var(--data-coral)]/15 text-[var(--data-coral)]'
                      : 'bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)]'
                  }`}
                >
                  {reviewCount > 0 ? `${reviewCount} cần xử lý` : 'Ổn định'}
                </span>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto px-4 py-2.5">
                {reviewCount === 0 || !reviewContent ? (
                  <div className="h-full min-h-[120px] flex items-center justify-center">
                    <div className="w-full py-3.5 px-3.5 rounded-lg bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center gap-2.5 text-[12.5px] text-[var(--text-secondary)]">
                      <CheckCircle2 className="w-4 h-4 text-[var(--accent-kicker)] shrink-0" />
                      <span>{reviewEmptyText}</span>
                    </div>
                  </div>
                ) : (
                  reviewContent
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* BAND 6 · DETAIL LEDGER (Full viewport height below sticky CommandBar + sticky Page Headline) */}
      {detailContent && (
        <section
          aria-label="Detail Ledger"
          data-testid="system-band-6"
          data-grid-band="6"
          data-grid-units="6"
          className="w-full md:h-[max(620px,calc(100dvh-7.75rem))] md:min-h-[600px] border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-col"
        >
          <div className="w-full max-w-[1440px] mx-auto px-0 md:px-6 lg:px-8 py-2.5 flex-1 min-h-0 flex flex-col">
            <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
              {detailTitle && (
                <div className="shrink-0 px-4 py-2 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-surface)]">
                  <h2 className="text-[13.5px] font-semibold text-[var(--text-primary)] truncate">
                    {detailTitle}
                  </h2>
                  {detailActions && <div className="w-full sm:w-auto flex items-center gap-2">{detailActions}</div>}
                </div>
              )}
              <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2 flex flex-col">
                {detailContent}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
