import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  Loader2,
  ScanSearch,
  Wrench,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useSteward } from '../../state/StewardContext';
import type { ModuleId } from '../../types/controlCenter';
import type {
  DiagnosticCheckStatus,
  DiagnosticScanReport,
} from '../editorial/systemHealthPulse';

export interface M01QuickActionFabProps {
  isScanning: boolean;
  maintenanceMode: boolean;
  scanReport: DiagnosticScanReport | null;
  onRunDiagnosticScan: () => void;
  onToggleMaintenanceMode: () => void;
  onDismissReport: () => void;
  onNavigateModule: (module: ModuleId) => void;
}

function renderCheckStatusIcon(status: DiagnosticCheckStatus) {
  switch (status) {
    case 'pass':
      return <CheckCircle2 className="w-3.5 h-3.5 text-[var(--status-ok)] shrink-0 mt-0.5" />;
    case 'warn':
      return <AlertTriangle className="w-3.5 h-3.5 text-[var(--status-warn)] shrink-0 mt-0.5" />;
    case 'fail':
      return <XCircle className="w-3.5 h-3.5 text-[var(--status-danger)] shrink-0 mt-0.5" />;
  }
}

function getOverallLabel(status: DiagnosticCheckStatus, locale: 'vi' | 'en'): string {
  const isVi = locale === 'vi';
  switch (status) {
    case 'pass':
      return isVi ? 'HỆ THỐNG ĐẠT CHUẨN' : 'ALL CHECKS NOMINAL';
    case 'warn':
      return isVi ? 'CẦN LƯU Ý VẬN HÀNH' : 'WARNINGS DETECTED';
    case 'fail':
      return isVi ? 'PHÁT HIỆN ĐIỂM CHẶN P0' : 'ACTION REQUIRED';
  }
}

export const M01QuickActionFab: React.FC<M01QuickActionFabProps> = ({
  isScanning,
  maintenanceMode,
  scanReport,
  onRunDiagnosticScan,
  onToggleMaintenanceMode,
  onDismissReport,
  onNavigateModule,
}) => {
  const { locale } = useI18n();
  const { dockMode } = useSteward();
  const isVi = locale === 'vi';
  const [expanded, setExpanded] = useState(false);

  // Step aside cleanly when RON-SHO Assistant panel is open so FAB never overlaps the composer
  if (dockMode !== 'closed') return null;

  return (
    <div
      data-testid="m01-quick-action-fab"
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => {
        if (!isScanning && !scanReport) setExpanded(false);
      }}
      className="fixed right-4 sm:right-6 bottom-[144px] md:bottom-[104px] z-30 no-print flex flex-col items-end gap-2.5 pointer-events-none"
    >
      {/* Anchored Diagnostic Scan Report Popover (shown during scan or when results exist) */}
      {(isScanning || scanReport) && (
        <aside
          role="region"
          aria-label={isVi ? 'Kết quả quét chẩn đoán hệ thống' : 'System diagnostic scan report'}
          data-testid="m01-diagnostic-report"
          className="pointer-events-auto w-[min(420px,calc(100vw-2rem))] max-h-[58vh] overflow-y-auto bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[0_20px_48px_-12px_rgba(0,0,0,0.65)]"
        >
          {/* Report Header */}
          <div className="px-3.5 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)] flex items-center justify-between gap-2 sticky top-0 z-10">
            <div className="flex items-center gap-2 min-w-0">
              {isScanning ? (
                <Loader2 className="w-3.5 h-3.5 text-[var(--accent-primary)] animate-spin shrink-0" />
              ) : (
                <ScanSearch className="w-3.5 h-3.5 text-[var(--accent-kicker)] shrink-0" />
              )}
              <span className="text-[11px] font-mono-tech font-bold uppercase tracking-[0.11em] text-[var(--text-primary)] truncate">
                {isScanning
                  ? isVi
                    ? 'Đang quét chẩn đoán toàn hệ thống...'
                    : 'Running system-wide diagnostic scan...'
                  : `${scanReport?.scanId} · ${getOverallLabel(scanReport!.overallStatus, locale)}`}
              </span>
            </div>

            {!isScanning && (
              <button
                type="button"
                onClick={onDismissReport}
                data-testid="m01-diagnostic-close"
                aria-label={isVi ? 'Đóng báo cáo chẩn đoán' : 'Close diagnostic report'}
                className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {isScanning ? (
            <div className="p-4 space-y-2.5">
              <div className="text-[12px] text-[var(--text-secondary)]">
                {isVi
                  ? 'Đang đối soát cổng dịch vụ, mã băm 10 khối lõi, lỗ hổng P0 và tải tài nguyên thực...'
                  : 'Auditing service ports, 10 core block checksums, P0 safety gates, and live telemetry headroom...'}
              </div>
              <div className="h-1 w-full bg-[var(--bg-elevated)] overflow-hidden">
                <div className="h-full w-2/3 bg-[var(--accent-primary)] animate-pulse" />
              </div>
            </div>
          ) : scanReport ? (
            <div className="p-3.5 space-y-3">
              {/* Summary Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)] text-[11px] font-mono-tech tabular-nums">
                <div className="flex items-center gap-3">
                  <span className="text-[var(--status-ok)] font-semibold">
                    {scanReport.passCount} {isVi ? 'ĐẠT' : 'PASS'}
                  </span>
                  <span className="text-[var(--status-warn)] font-semibold">
                    {scanReport.warnCount} {isVi ? 'CẢNH BÁO' : 'WARN'}
                  </span>
                  <span className="text-[var(--status-danger)] font-semibold">
                    {scanReport.failCount} {isVi ? 'LỖI' : 'FAIL'}
                  </span>
                </div>
                <span className="text-[var(--text-muted)]">
                  {scanReport.durationMs}ms · {scanReport.completedAtLabel}
                </span>
              </div>

              {/* Check Rows */}
              <ul className="divide-y divide-[var(--border-hairline)]">
                {scanReport.checks.map((check) => (
                  <li key={check.id} className="py-2 first:pt-0 last:pb-0 flex items-start gap-2.5">
                    {renderCheckStatusIcon(check.status)}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-semibold text-[var(--text-primary)] leading-snug">
                          {check.label}
                        </span>
                        {check.targetModule && (
                          <button
                            type="button"
                            onClick={() => {
                              onDismissReport();
                              onNavigateModule(check.targetModule!);
                            }}
                            className="inline-flex items-center gap-0.5 text-[10.5px] font-mono-tech font-semibold text-[var(--accent-kicker)] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {check.targetModuleShort ?? check.targetModule}
                            <ArrowUpRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                      <p className="text-[11.5px] text-[var(--text-muted)] leading-snug mt-0.5">
                        {check.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Footer Actions */}
              <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onRunDiagnosticScan}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono-tech font-semibold uppercase tracking-[0.08em] border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ScanSearch className="w-3 h-3" />
                  {isVi ? 'Quét lại' : 'Re-run Scan'}
                </button>
                <button
                  type="button"
                  onClick={onDismissReport}
                  className="text-[11px] font-mono-tech uppercase tracking-[0.08em] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  {isVi ? 'Đóng' : 'Dismiss'}
                </button>
              </div>
            </div>
          ) : null}
        </aside>
      )}

      {/* Floating Action Button Bar — Single-Click Triggers + Collapsible FAB Toggle */}
      <div className="pointer-events-auto flex items-stretch bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-[0_14px_34px_-8px_rgba(0,0,0,0.62)] max-w-[calc(100vw-2rem)]">
        {expanded && (
          <>
            {/* 1-Click System-Wide Diagnostic Scan Trigger */}
            <button
              type="button"
              onClick={onRunDiagnosticScan}
              disabled={isScanning}
              data-testid="m01-fab-scan"
              aria-label={isVi ? 'Chạy quét chẩn đoán toàn hệ thống' : 'Run system-wide diagnostic scan'}
              className="h-10 px-3 sm:px-3.5 inline-flex items-center gap-2 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11px] font-bold uppercase tracking-[0.09em] hover:brightness-110 disabled:opacity-70 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isScanning ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <ScanSearch className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">
                {isScanning
                  ? isVi
                    ? 'Đang quét...'
                    : 'Scanning...'
                  : isVi
                    ? 'Quét chẩn đoán'
                    : 'Diagnostic Scan'}
              </span>
              <span className="sm:hidden">
                {isScanning ? (isVi ? 'Quét...' : 'Scan...') : isVi ? 'Quét' : 'Scan'}
              </span>
            </button>

            {/* 1-Click Maintenance Mode Toggle */}
            <button
              type="button"
              onClick={onToggleMaintenanceMode}
              data-testid="m01-fab-maintenance"
              aria-pressed={maintenanceMode}
              aria-label={
                maintenanceMode
                  ? isVi
                    ? 'Tắt xem trước bảo trì UI cục bộ (Local UI Preview)'
                    : 'Disable Local UI Preview maintenance mode'
                  : isVi
                    ? 'Bật xem trước bảo trì UI cục bộ (Local UI Preview)'
                    : 'Enable Local UI Preview maintenance mode'
              }
              title={
                isVi
                  ? 'Local UI Preview — chỉ mô phỏng giao diện bảo trì cục bộ, không hạ tải dịch vụ thật'
                  : 'Local UI Preview — previews standby UI locally only; does not throttle real backend services'
              }
              className={`h-10 px-3 sm:px-3.5 inline-flex items-center gap-2 border-l border-[var(--border-hairline)] font-mono-tech text-[11px] font-semibold uppercase tracking-[0.08em] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                maintenanceMode
                  ? 'bg-[var(--status-warn-bg)] text-[var(--status-warn)]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'
              }`}
            >
              <Wrench className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {maintenanceMode
                  ? isVi
                    ? 'Local UI Preview: BẬT'
                    : 'Local UI Preview: ON'
                  : isVi
                    ? 'Bảo trì (UI Preview)'
                    : 'Maint. (UI Preview)'}
              </span>
              <span className="sm:hidden">
                {maintenanceMode ? (isVi ? 'UI Prev: BẬT' : 'UI Prev: ON') : isVi ? 'UI Preview' : 'UI Prev.'}
              </span>
            </button>
          </>
        )}

        {/* Compact FAB Collapse / Expand Trigger */}
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          data-testid="m01-fab-toggle"
          aria-expanded={expanded}
          aria-label={
            expanded
              ? isVi
                ? 'Thu gọn thanh hành động nhanh'
                : 'Collapse quick actions FAB'
              : isVi
                ? 'Mở thanh hành động nhanh M01'
                : 'Expand M01 quick actions FAB'
          }
          className={`h-10 w-10 inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
            expanded
              ? 'border-l border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              : 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] hover:brightness-110'
          }`}
        >
          {expanded ? <ChevronRight className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};
