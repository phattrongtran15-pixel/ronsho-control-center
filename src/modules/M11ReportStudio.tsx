import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCode,
  FileJson,
  FileSpreadsheet,
  Maximize2,
  Monitor,
  Presentation,
  Printer,
  Smartphone,
  XCircle,
} from 'lucide-react';
import {
  buildReportCsv,
  buildReportHtml,
  buildReportJson,
  computeWorkStateMatrix,
  formatVietnamTime,
  shortHash,
  type ReportMode,
} from '../data/adapter';
import { useControlCenter } from '../state/ControlCenterContext';
import { useI18n } from '../i18n/I18nContext';
import {
  CompactKpiStrip,
  OneNextActionStrip,
  ReportMasthead,
} from '../components/editorial/EditorialKit';
import { StatusIndicator } from '../components/ui/Primitives';
import { readStoredProjectCount } from '../data/projectHub';

type PreviewLayout = 'DESKTOP' | 'MOBILE' | 'PRESENTATION_16_9' | 'PRINT_A4' | 'FULLSCREEN';
type ExportDomainScope = 'ALL' | 'SYS' | 'AI' | 'PRJ';

function triggerBrowserDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const M11ReportStudio: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot, navigate } = useControlCenter();
  const [reportMode, setReportMode] = useState<ReportMode>('EXECUTIVE_BRIEF');
  const [domainScope, setDomainScope] = useState<ExportDomainScope>('ALL');
  const [layout, setLayout] = useState<PreviewLayout>('DESKTOP');
  const [lastExportMsg, setLastExportMsg] = useState<string | null>(null);
  const liveProjectCount = readStoredProjectCount();

  const scopeOptions: { id: ExportDomainScope; label: string; desc: string }[] = [
    { id: 'ALL', label: bi('Toàn hệ thống', 'All Domains'), desc: 'SYS + AI + PRJ' },
    { id: 'SYS', label: 'System Control', desc: bi('Điều hành · 170 Work · Hạ tầng', 'Exec · 170 Works · Infra') },
    { id: 'AI', label: 'AI Workspace', desc: bi('6 AI · A2A · Live SSE', '6 AI · A2A · Live SSE') },
    { id: 'PRJ', label: bi('Dự án Sống', 'Live Projects'), desc: `${liveProjectCount} ${bi('dự án', 'projects')}` },
  ];

  const activeScopeInfo = scopeOptions.find((s) => s.id === domainScope) || scopeOptions[0];

  const reportModes: { id: ReportMode; title: string; audience: string }[] = [
    { id: 'EXECUTIVE_BRIEF', title: bi('Tóm tắt điều hành', 'Executive Brief'), audience: bi('Ron / Chủ quyền T4 (60 giây)', 'Ron / T4 Sovereign (60s)') },
    { id: 'OPERATIONAL', title: bi('Báo cáo vận hành', 'Operational Report'), audience: bi('Vận hành ca, pulse & sự cố', 'Shift ops, pulse & incidents') },
    { id: 'ARCHITECTURE', title: bi('Báo cáo kiến trúc', 'Architecture Report'), audience: bi('10 Core Blocks & lệch SHA-256', '10 Core Blocks & SHA-256 drift') },
    { id: 'PERFORMANCE', title: bi('Báo cáo hiệu năng', 'Performance Report'), audience: bi('OEE, độ trễ & điểm nghẽn', 'OEE, latency & bottlenecks') },
    { id: 'WORK_AI', title: bi('Công việc & AI', 'Work & AI Report'), audience: bi('170 Work & 9 phiên AI', '170 Works & 9 AI Sessions') },
    { id: 'QUALITY_EVIDENCE', title: bi('Chất lượng & Bằng chứng', 'Quality & Evidence'), audience: bi('GP-07, 50 Queue & Bằng chứng', 'GP-07, 50 Queue & Evidence') },
    { id: 'EVOLUTION', title: bi('Tiến hóa & 24 OW', 'Evolution & 24 OW'), audience: bi('24 OW, học 3AM & tái sử dụng', '24 OWs, 3AM learning & reuse') },
  ];

  const workMatrix = computeWorkStateMatrix(snapshot.counts);
  const activeModeInfo = reportModes.find((r) => r.id === reportMode) || reportModes[0];
  const capturedVn = formatVietnamTime(snapshot.meta.captureAt);

  const scopeSlug = domainScope.toLowerCase();

  const handleExportHtml = () => {
    const html = buildReportHtml(snapshot, reportMode);
    const fname = `ronsho_${scopeSlug}_${reportMode.toLowerCase()}_${snapshot.meta.version}.html`;
    triggerBrowserDownload(fname, html, 'text/html;charset=utf-8');
    setLastExportMsg(bi(`Đã xuất HTML [${activeScopeInfo.label}]: ${fname}`, `Exported HTML [${activeScopeInfo.label}]: ${fname}`));
  };

  const handleExportCsv = () => {
    const csv = buildReportCsv(snapshot, reportMode);
    const fname = `ronsho_${scopeSlug}_${reportMode.toLowerCase()}_${snapshot.meta.version}.csv`;
    triggerBrowserDownload(fname, csv, 'text/csv;charset=utf-8');
    setLastExportMsg(bi(`Đã xuất CSV [${activeScopeInfo.label}]: ${fname}`, `Exported CSV [${activeScopeInfo.label}]: ${fname}`));
  };

  const handleExportJson = () => {
    const json = buildReportJson(snapshot, reportMode);
    const fname = `ronsho_${scopeSlug}_${reportMode.toLowerCase()}_${snapshot.meta.version}.json`;
    triggerBrowserDownload(fname, json, 'application/json;charset=utf-8');
    setLastExportMsg(bi(`Đã xuất JSON [${activeScopeInfo.label}]: ${fname}`, `Exported JSON [${activeScopeInfo.label}]: ${fname}`));
  };

  const handlePrintPdf = () => {
    setLastExportMsg(bi('Đang mở hộp thoại in A4 / Lưu PDF của trình duyệt.', 'Opening browser A4 Print / Save PDF dialog.'));
    window.print();
  };

  const previewContainerClass =
    layout === 'MOBILE'
      ? 'max-w-[390px] mx-auto border-2 border-[var(--border-strong)] rounded-[var(--ui-radius)]'
      : layout === 'PRESENTATION_16_9'
        ? 'max-w-[1040px] mx-auto aspect-[16/9] overflow-y-auto border-2 border-[var(--accent-primary)] rounded-[var(--ui-radius)]'
        : layout === 'PRINT_A4'
          ? 'max-w-[794px] mx-auto bg-[#F6F6F2] text-[#111114] border border-[#D4D4CE] rounded-[var(--ui-radius-xs)] shadow-lg'
          : layout === 'FULLSCREEN'
            ? 'fixed inset-0 z-50 overflow-y-auto bg-[var(--bg-canvas)] p-6 sm:p-10'
            : 'w-full border border-[var(--border-hairline)] rounded-[var(--ui-radius)]';

  return (
    <div className="space-y-4">
      <ReportMasthead
        hideOnPrint
        title={t('mod.M11_REPORTS.title')}
        scope={bi(
          'Xem trước song song 7 chế độ · xuất HTML, CSV, JSON, PDF A4.',
          'Side-by-side 7-mode preview · export HTML, CSV, JSON, PDF A4.'
        )}
        summaryText={`RON-SHO Report Studio · Mode: ${activeModeInfo.id} · Live Exports: HTML/CSV/JSON/PDF · HEAD: ${shortHash(snapshot.meta.gitHead, 10)}`}
        primaryCta={{
          label: bi('Xuất HTML', 'Export HTML'),
          onClick: handleExportHtml,
        }}
      />

      <div className="no-print space-y-4">
        <CompactKpiStrip
          items={[
            {
              id: 'modes',
              label: bi('Chế độ', 'Modes'),
              value: reportModes.length,
              sublabel: bi('Gắn nhãn nguồn gốc', 'Provenance-stamped'),
              tone: 'neutral',
            },
            {
              id: 'adapters',
              label: bi('Xuất trực tiếp', 'Live Exports'),
              value: '4 / 8',
              sublabel: 'HTML · CSV · JSON · PDF',
              tone: 'ok',
            },
            {
              id: 'source-mode',
              label: 'HEAD',
              value: snapshot.meta.dataMode,
              sublabel: `${shortHash(snapshot.meta.gitHead, 10)} · ${capturedVn}`,
              tone: 'neutral',
            },
            {
              id: 'not-impl',
              label: 'NOT_IMPL',
              value: 4,
              sublabel: 'XLSX · PPTX · DOCX · Voice',
              tone: 'warn',
            },
          ]}
        />
      </div>

      {/* SIDE-BY-SIDE 2-COLUMN LIVE PREVIEW STUDIO (Action-Result Locality) */}
      <section
        data-testid="m11-side-by-side-studio"
        className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4 items-start min-w-0"
      >
        {/* LEFT RAIL: DOMAIN SCOPE, MODE, LAYOUT & EXPORT CONTROLS */}
        <aside className="no-print lg:sticky lg:top-16 space-y-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[var(--ui-radius)] p-4">
          {/* 0. Domain Scope Selector */}
          <div className="space-y-1.5 pb-3 border-b border-[var(--border-hairline)]">
            <div className="text-[11.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {bi('0. Phạm vi Miền xuất', '0. Domain Scope')}
            </div>
            <div className="grid grid-cols-2 gap-1">
              {scopeOptions.map((sc) => {
                const active = domainScope === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    data-testid={`studio-scope-${sc.id}`}
                    onClick={() => setDomainScope(sc.id)}
                    className={`px-2 py-1.5 rounded-[var(--ui-radius-xs)] border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                        : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <div className="text-[11.5px] leading-tight truncate">{sc.label}</div>
                    <div className={`text-[10px] truncate ${active ? 'opacity-80' : 'text-[var(--text-muted)]'}`}>
                      {sc.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 7 Report Modes */}
          <div className="space-y-2">
            <div className="text-[12px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {bi('1. Chế độ báo cáo (7)', '1. Report Mode (7)')}
            </div>
            <div className="space-y-1">
              {reportModes.map((m) => {
                const active = reportMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`studio-mode-${m.id}`}
                    onClick={() => setReportMode(m.id)}
                    className={`w-full text-left px-3 py-2 rounded-[var(--ui-radius-xs)] border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--accent-primary)]/14 border-[var(--accent-primary)] text-[var(--text-primary)]'
                        : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <div className="text-[13px] font-bold leading-snug">{m.title}</div>
                    <div className="text-[11.5px] text-[var(--text-muted)] truncate">{m.audience}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 5 Preview Layouts */}
          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
            <div className="text-[12px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {bi('2. Bố cục xem trước (5)', '2. Preview Layout (5)')}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'DESKTOP', label: 'Desktop', icon: <Monitor className="w-3.5 h-3.5" /> },
                  { id: 'MOBILE', label: 'Mobile 390px', icon: <Smartphone className="w-3.5 h-3.5" /> },
                  { id: 'PRESENTATION_16_9', label: 'Slide 16:9', icon: <Presentation className="w-3.5 h-3.5" /> },
                  { id: 'PRINT_A4', label: bi('In A4', 'Print A4'), icon: <Printer className="w-3.5 h-3.5" /> },
                  { id: 'FULLSCREEN', label: bi('Toàn màn hình', 'Fullscreen'), icon: <Maximize2 className="w-3.5 h-3.5" /> },
                ] as const
              ).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLayout(l.id)}
                  className={`h-8 px-2.5 rounded-[var(--ui-radius-xs)] inline-flex items-center gap-1.5 text-[12px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                    layout === l.id
                      ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                      : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {l.icon}
                  <span className="truncate">{l.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Live Exports */}
          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2">
            <div className="text-[12px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {bi('3. Xuất tệp thực tế', '3. Live Export')}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={handleExportHtml}
                className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] inline-flex items-center justify-center gap-1.5 text-[12px] font-bold bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] hover:opacity-90 cursor-pointer"
              >
                <FileCode className="w-3.5 h-3.5" />
                <span>HTML</span>
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] inline-flex items-center justify-center gap-1.5 text-[12px] font-medium border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>CSV BOM</span>
              </button>
              <button
                type="button"
                onClick={handleExportJson}
                className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] inline-flex items-center justify-center gap-1.5 text-[12px] font-medium border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer"
              >
                <FileJson className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>JSON</span>
              </button>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] inline-flex items-center justify-center gap-1.5 text-[12px] font-medium border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                <span>PDF A4</span>
              </button>
            </div>

            {lastExportMsg && (
              <div role="status" className="p-2 rounded-[var(--ui-radius-xs)] bg-[var(--data-emerald)]/12 border border-[var(--data-emerald)]/40 flex items-start gap-1.5 text-[12px] text-[var(--data-emerald)] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{lastExportMsg}</span>
              </div>
            )}

            <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--text-muted)]">
              {['XLSX', 'PPTX', 'DOCX', 'Voice'].map((fmt) => (
                <span key={fmt} className="inline-flex items-center gap-1">
                  <XCircle className="w-3 h-3" />
                  <span>{fmt}: NOT_IMPL</span>
                </span>
              ))}
            </div>
          </div>
        </aside>

        {/* RIGHT CANVAS: LIVE PROVENANCE REPORT PREVIEW */}
        <div className="min-w-0">
          <div className={`print-only-root bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5 ${previewContainerClass}`}>
            {layout === 'FULLSCREEN' && (
              <div className="no-print flex justify-end mb-2">
                <button
                  type="button"
                  onClick={() => setLayout('DESKTOP')}
                  className="h-8 px-3 rounded-[var(--ui-radius-xs)] text-[12.5px] font-medium border border-[var(--border-strong)] bg-[var(--bg-elevated)] cursor-pointer"
                >
                  {bi('Thoát toàn màn hình', 'Exit fullscreen')}
                </button>
              </div>
            )}

            <div className="pb-4 border-b-2 border-[var(--border-strong)] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <div className="text-[12px] font-semibold text-[var(--text-muted)]">
                  RONSHO-CENTER · {activeScopeInfo.label} ({domainScope}) · {activeModeInfo.id}
                </div>
                <h2 className="font-display text-[clamp(1.35rem,2.4vw,1.85rem)] font-bold leading-tight mt-0.5">
                  {activeModeInfo.title}
                </h2>
                <p className="text-[13px] opacity-80 mt-0.5">{activeModeInfo.audience}</p>
              </div>
              <div className="text-[12px] opacity-80 sm:text-right space-y-0.5 tabular-nums">
                <div>{bi('Nguồn:', 'Mode:')} {snapshot.meta.dataMode} · {snapshot.meta.freshness}</div>
                <div>{bi('Bản chụp:', 'Captured:')} {capturedVn}</div>
                <div className="font-mono-tech text-[11.5px]">Git HEAD: {shortHash(snapshot.meta.gitHead, 12)}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)]">
                <div className="text-[12px] opacity-75">{bi('Tổng Work', 'Total Works')}</div>
                <div className="font-display text-[24px] font-bold tabular-nums">{workMatrix.totalWorks}</div>
                <div className="text-[11.5px] opacity-75">{bi('Tách 50 queue', 'Excl. 50 queue')}</div>
              </div>
              <div className="p-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)]">
                <div className="text-[12px] opacity-75">{bi('Chờ Ron', 'Needs Ron')}</div>
                <div className="font-display text-[24px] font-bold tabular-nums text-[var(--accent-primary)]">
                  {snapshot.counts.needsRon}
                </div>
                <div className="text-[11.5px] opacity-75">{bi('Cổng chủ quyền T4', 'T4 Sovereign Gate')}</div>
              </div>
              <div className="p-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)]">
                <div className="text-[12px] opacity-75">{bi('Trạng thái Pulse', 'Pulse status')}</div>
                <div className="font-display text-[20px] font-bold text-[var(--data-coral)]">DEGRADED</div>
                <div className="text-[11.5px] opacity-75">{bi('Đang chạy:', 'In-flight:')} {snapshot.counts.inFlight}</div>
              </div>
              <div className="p-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)]">
                <div className="text-[12px] opacity-75">{bi('Độ phủ E2E', 'E2E coverage')}</div>
                <div className="font-display text-[17px] font-bold pt-1 break-words">NOT_SCORABLE</div>
                <div className="text-[11.5px] opacity-75">{bi('0 lượt chạy cô lập', '0 isolated runs')}</div>
              </div>
            </div>

            {reportMode === 'ARCHITECTURE' ? (
              <div className="space-y-2.5">
                <h3 className="text-[13.5px] font-bold">
                  {bi('Kiểm toán toàn vẹn 10 Core Blocks (94 tệp Python)', '10 Core Blocks integrity audit (94 Python files)')}
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[12.5px]">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] text-[12px] opacity-75">
                        <th className="py-2 pr-3">{bi('Khối', 'Block')}</th>
                        <th className="py-2 px-3">{bi('Đối chiếu', 'Comparison')}</th>
                        <th className="py-2 px-3 text-right">Py</th>
                        <th className="py-2 pl-3">SHA-256</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {snapshot.blocks.map((b) => (
                        <tr key={`rep-${b.id}`}>
                          <td className="py-2 pr-3 font-medium">{b.id} · {b.name}</td>
                          <td className="py-2 px-3 font-mono-tech text-[11.5px]">{b.comparison}</td>
                          <td className="py-2 px-3 text-right tabular-nums">{b.pythonFiles}</td>
                          <td className="py-2 pl-3 font-mono-tech text-[11.5px]">{shortHash(b.sha256, 16)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : reportMode === 'QUALITY_EVIDENCE' ? (
              <div className="space-y-2">
                <h3 className="text-[13.5px] font-bold">
                  {bi('Hồ sơ kiểm định độc lập GP-07', 'Independent GP-07 verification dossiers')}
                </h3>
                {snapshot.verifications.map((v) => (
                  <div key={`rv-${v.id}`} className="p-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] flex flex-wrap justify-between gap-2 text-[12.5px]">
                    <div>
                      <strong className="font-mono-tech text-[12px]">{v.id}</strong> ({v.workId}): {v.title}
                      <div className="text-[12px] opacity-75">
                        Builder: {v.builderFamily} vs Verifier: {v.verifierFamily} · {v.testResult}
                      </div>
                    </div>
                    <StatusIndicator label={v.verdict} level={v.verdict === 'VERIFIED' ? 'nominal' : 'warning'} />
                  </div>
                ))}
              </div>
            ) : reportMode === 'WORK_AI' ? (
              <div className="space-y-2">
                <h3 className="text-[13.5px] font-bold">
                  {bi('Trạng thái 9 phiên Tác nhân AI & Work trọng yếu', '9 AI Agent Sessions & Priority Works')}
                </h3>
                {snapshot.sessions.map((s) => (
                  <div key={`rs-${s.id}`} className="p-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[12.5px]">
                    <div>
                      <strong>{s.aiHome}</strong> <span className="font-mono-tech text-[11.5px] opacity-75">({s.platform} · {s.actorId})</span>
                      <div className="text-[12px] opacity-80">{s.checkpoint}</div>
                    </div>
                    <StatusIndicator label={s.status} level={s.status === 'ONLINE' ? 'nominal' : s.status === 'DEGRADED' ? 'critical' : 'warning'} />
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                <h3 className="text-[13.5px] font-bold">
                  {bi('Danh mục lỗ hổng kiểm toán (GAP01–GAP08)', 'Audit gap register (GAP01–GAP08)')}
                </h3>
                {snapshot.gaps.map((g) => (
                  <div key={`rg-${g.id}`} className="p-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] text-[12.5px] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold">
                        <span className="font-mono-tech text-[12px] mr-1">{g.id}</span> ({g.severity}) · {g.title}
                      </span>
                      <span className="font-mono-tech text-[11.5px] opacity-75">{g.affectedBlocks.join(', ')}</span>
                    </div>
                    <p className="opacity-80">{g.summary}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3.5 border-t border-[var(--border-hairline)] text-[12px] opacity-75 flex flex-wrap justify-between gap-2">
              <span>{bi('Thẩm quyền:', 'Authority:')} {snapshot.meta.authorityStatus}</span>
              <span>Baseline: {snapshot.meta.baseline} · Candidate v{snapshot.meta.version}</span>
            </div>
          </div>
        </div>
      </section>

      <div className="no-print">
        <OneNextActionStrip
          directive={bi(
            'Xuất gói Tóm tắt điều hành (HTML + JSON Provenance) để trình Ron rà soát trước cổng Q0',
            'Export Executive Brief (HTML + Provenance JSON) for Ron review prior to Q0 Gate'
          )}
          detail={bi(
            'Mọi tệp tải xuống đều chứa nhãn nguồn trung thực và mốc Git HEAD để lưu trữ kiểm toán.',
            'Every download carries exact source mode labels and Git HEAD checksums for audit archival.'
          )}
          primaryAction={{
            label: bi('Tải Tóm tắt điều hành HTML', 'Download Executive Brief HTML'),
            onClick: handleExportHtml,
          }}
          secondaryAction={{
            label: bi('Quay về Tổng quan Điều hành', 'Return to Executive Overview'),
            onClick: () => navigate('M01_EXECUTIVE'),
          }}
        />
      </div>
    </div>
  );
};
