import React, { useMemo, useState } from 'react';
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
  EditorialDonutCard,
  EditorialHorizontalBarsCard,
  EvidenceLedgerCard,
  OneNextActionStrip,
  ReportMasthead,
  VerdictHero,
} from '../components/editorial/EditorialKit';
import { buildModuleSparkline24h } from '../components/editorial/sparkline';
import { MiniSparkline } from '../components/ui/Charts';
import { StatusIndicator } from '../components/ui/Primitives';

type PreviewLayout = 'DESKTOP' | 'MOBILE' | 'PRESENTATION_16_9' | 'PRINT_A4' | 'FULLSCREEN';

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
  const [layout, setLayout] = useState<PreviewLayout>('DESKTOP');
  const [lastExportMsg, setLastExportMsg] = useState<string | null>(null);

  const reportModes: { id: ReportMode; title: string; audience: string }[] = [
    { id: 'EXECUTIVE_BRIEF', title: bi('Tóm tắt điều hành', 'Executive Brief'), audience: bi('Ron / Chủ quyền T4 (60 giây)', 'Ron / T4 Sovereign (60s)') },
    { id: 'OPERATIONAL', title: bi('Báo cáo vận hành', 'Operational Report'), audience: bi('Vận hành ca, pulse & sự cố', 'Shift ops, pulse & incidents') },
    { id: 'ARCHITECTURE', title: bi('Báo cáo kiến trúc', 'Architecture Report'), audience: bi('10 Core Blocks & lệch SHA-256', '10 Core Blocks & SHA-256 drift') },
    { id: 'PERFORMANCE', title: bi('Báo cáo hiệu năng', 'Performance Report'), audience: bi('OEE, độ trễ & điểm nghẽn', 'OEE, latency & bottlenecks') },
    { id: 'WORK_AI', title: bi('Công việc & AI', 'Work & AI Report'), audience: bi('170 Work & 9 phiên AI', '170 Works & 9 AI Sessions') },
    { id: 'QUALITY_EVIDENCE', title: bi('Chất lượng & Bằng chứng', 'Quality & Evidence'), audience: bi('GP-07, 50 Queue & Bằng chứng', 'GP-07, 50 Queue & Evidence') },
    { id: 'EVOLUTION', title: bi('Tiến hóa & 24 OW', 'Evolution & 24 OW'), audience: bi('24 OW, học 3AM & tái sử dụng', '24 OWs, 3AM learning & reuse') },
  ];

  const isDemo = snapshot.meta.dataMode === 'DEMO';
  const workMatrix = computeWorkStateMatrix(snapshot.counts);
  const activeModeInfo = reportModes.find((r) => r.id === reportMode) || reportModes[0];
  const capturedVn = formatVietnamTime(snapshot.meta.captureAt);
  const reportModes24h = useMemo(
    () => buildModuleSparkline24h('report_readiness', reportModes.length, snapshot.meta.captureAt),
    [reportModes.length, snapshot.meta.captureAt]
  );

  const handleExportHtml = () => {
    const html = buildReportHtml(snapshot, reportMode);
    const fname = `ronsho_${reportMode.toLowerCase()}_${snapshot.meta.version}.html`;
    triggerBrowserDownload(fname, html, 'text/html;charset=utf-8');
    setLastExportMsg(bi(`Đã xuất tệp HTML thực tế: ${fname}`, `Exported real HTML file: ${fname}`));
  };

  const handleExportCsv = () => {
    const csv = buildReportCsv(snapshot, reportMode);
    const fname = `ronsho_${reportMode.toLowerCase()}_${snapshot.meta.version}.csv`;
    triggerBrowserDownload(fname, csv, 'text/csv;charset=utf-8');
    setLastExportMsg(bi(`Đã xuất tệp CSV UTF-8 BOM: ${fname}`, `Exported UTF-8 BOM CSV: ${fname}`));
  };

  const handleExportJson = () => {
    const json = buildReportJson(snapshot, reportMode);
    const fname = `ronsho_${reportMode.toLowerCase()}_${snapshot.meta.version}.json`;
    triggerBrowserDownload(fname, json, 'application/json;charset=utf-8');
    setLastExportMsg(bi(`Đã xuất gói JSON Provenance: ${fname}`, `Exported JSON provenance bundle: ${fname}`));
  };

  const handlePrintPdf = () => {
    setLastExportMsg(bi('Đang mở hộp thoại in A4 / Lưu PDF của trình duyệt.', 'Opening browser A4 Print / Save PDF dialog.'));
    window.print();
  };

  const previewContainerClass =
    layout === 'MOBILE'
      ? 'max-w-[390px] mx-auto border-2 border-[var(--border-strong)]'
      : layout === 'PRESENTATION_16_9'
        ? 'max-w-[1120px] mx-auto aspect-[16/9] overflow-y-auto border-2 border-[var(--accent-primary)]'
        : layout === 'PRINT_A4'
          ? 'max-w-[794px] mx-auto bg-[#F6F6F2] text-[#111114] border border-[#D4D4CE] shadow-lg'
          : layout === 'FULLSCREEN'
            ? 'fixed inset-0 z-50 overflow-y-auto bg-[var(--bg-canvas)] p-6 sm:p-10'
            : 'w-full border border-[var(--border-hairline)]';

  return (
    <div className="space-y-5">
      <div className="no-print space-y-5">
        {/* LAYER 1 · REPORT MASTHEAD */}
        <ReportMasthead
          title={t('mod.M11_REPORTS.title')}
          scope={bi(
            'Sinh 7 chế độ báo cáo gắn nhãn provenance, ghi rõ các định dạng chưa triển khai.',
            'Generates 7 provenance-stamped report modes with explicit NOT_IMPLEMENTED flags.'
          )}
          summaryText={`RON-SHO Report Studio · Mode: ${activeModeInfo.id} · Live Exports: HTML/CSV/JSON/PDF · NOT_IMPLEMENTED: XLSX/PPTX/DOCX/Voice · HEAD: ${shortHash(snapshot.meta.gitHead, 10)}`}
          primaryCta={{
            label: bi('Xuất báo cáo HTML', 'Export HTML report'),
            onClick: handleExportHtml,
          }}
        />

        {/* LAYER 2 · EXECUTIVE VERDICT HERO */}
        <VerdictHero
          watermark="PDF"
          verdictTitle={bi(
            '4 định dạng xuất thực tế (HTML, CSV UTF-8 BOM, JSON Provenance, Print A4/PDF) sẵn sàng trên 5 bố cục trình bày.',
            '4 real export pipelines (HTML, UTF-8 BOM CSV, Provenance JSON, Print A4/PDF) ready across 5 responsive preview layouts.'
          )}
          verdictBody={bi(
            'Mọi báo cáo đều gắn cứng chế độ nguồn (DEMO/IMPORTED/CONNECTED), thời điểm chụp theo giờ Việt Nam (+07), Git HEAD và Baseline để không bao giờ trộn lẫn dữ liệu thật với bản mẫu.',
            'Every exported artifact stamps Mode (DEMO/IMPORTED/CONNECTED), Vietnam time (+07), Git HEAD, and Baseline to prevent fixture conflation.'
          )}
          metaItems={[
            { label: bi('Chế độ nguồn', 'Data mode'), value: snapshot.meta.dataMode, mono: true },
            { label: 'Git HEAD', value: shortHash(snapshot.meta.gitHead, 10), copyable: snapshot.meta.gitHead, mono: true },
            { label: bi('Bản chụp', 'Captured'), value: capturedVn },
          ]}
          primaryTile={{
            kicker: bi('Chế độ báo cáo sẵn sàng', 'Report modes ready'),
            value: reportModes.length,
            tone: 'neutral',
            chart: (
              <MiniSparkline
                data={reportModes24h}
                label={bi('Báo cáo', 'Modes')}
                isFixture={isDemo}
                metricLabel={bi('Báo cáo', 'Reports')}
                valueUnit={bi('chế độ', 'modes')}
                tone="neutral"
                ariaLabel={bi(
                  `Xu hướng 24 giờ chế độ báo cáo sẵn sàng, hiện có ${reportModes.length} chế độ`,
                  `Last 24 hours report mode readiness trend, currently ${reportModes.length}`
                )}
              />
            ),
            subtext: bi('Dùng chung một nguồn chân lý Provenance', 'All powered by one provenance snapshot'),
            onClick: () => setReportMode('EXECUTIVE_BRIEF'),
          }}
          secondaryTile={{
            kicker: bi('Định dạng xuất thực tế', 'Live export adapters'),
            value: 4,
            tone: 'neutral',
            subtext: 'HTML · CSV · JSON · Print A4/PDF',
          }}
          tertiaryTile={{
            kicker: bi('Chưa triển khai', 'Not implemented'),
            value: 4,
            tone: 'neutral',
            subtext: 'XLSX · PPTX · DOCX · Voice',
          }}
        />

        {/* LAYER 3 · VISUAL STORY */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
          <EditorialDonutCard
            title={bi('Sẵn sàng adapter xuất bản', 'Export adapter readiness')}
            subtitle={bi('Trung thực tuyệt đối: 4 adapter xuất tệp thật so với 4 định dạng NOT_IMPLEMENTED.', 'Strict honesty: 4 real client-side exporters vs 4 NOT_IMPLEMENTED formats.')}
            centerValue="4/8"
            centerLabel="Adapters"
            slices={[
              { label: bi('Đã triển khai (HTML/CSV/JSON/PDF)', 'Implemented (HTML/CSV/JSON/PDF)'), value: 4, color: 'var(--data-emerald)' },
              { label: 'NOT_IMPLEMENTED (XLSX/PPTX/DOCX/Voice)', value: 4, color: 'var(--text-muted)' },
            ]}
          />

          <EditorialHorizontalBarsCard
            title={bi('Phạm vi bao phủ dữ liệu trong gói xuất', 'Snapshot entities included in exports')}
            subtitle={bi('Các thực thể kiểm toán được đóng gói tự động cùng siêu dữ liệu provenance.', 'Audited entities bundled automatically alongside snapshot provenance headers.')}
            items={[
              { id: 'exp-wrk', label: bi('Hồ sơ Work chỉ mục', 'Indexed Work dossiers'), value: snapshot.works.length, maxValue: 25, color: 'var(--accent-primary)' },
              { id: 'exp-ow', label: bi('Hợp đồng vận hành (24 OW)', 'Operational Workflows (24 OWs)'), value: snapshot.workflows.length, maxValue: 25, color: 'var(--data-cyan)' },
              { id: 'exp-blk', label: bi('Khối kiến trúc lõi (10 Blocks)', 'Core Blocks (B01-B10)'), value: snapshot.blocks.length, maxValue: 25, color: 'var(--data-emerald)' },
              { id: 'exp-gap', label: bi('Lỗ hổng kiểm toán (GAP01-08)', 'Audit Gaps (GAP01-08)'), value: snapshot.gaps.length, maxValue: 25, color: 'var(--data-coral)' },
            ]}
          />
        </section>

        {/* LAYER 4 · EVIDENCE LEDGER */}
        <EvidenceLedgerCard
          title={bi('Cấu hình chế độ báo cáo, bố cục & xuất bản', 'Report mode, preview layout & export center')}
          subtitle={bi('Chọn chế độ báo cáo và bố cục xem trước trước khi xuất HTML, CSV, JSON hoặc in PDF A4.', 'Choose a report mode and preview layout before downloading HTML, CSV, JSON, or printing A4 PDF.')}
          filters={reportModes.map((m) => ({ id: m.id, label: m.title }))}
          activeFilter={reportMode}
          onFilterChange={(id) => setReportMode(id as ReportMode)}
        >
          <div className="p-4 sm:p-5 grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* 5 Preview Layouts */}
            <div className="xl:col-span-5 p-4 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2.5">
              <div className="text-[13px] font-semibold text-[var(--text-muted)]">
                {bi('Bố cục xem trước (5 chế độ)', 'Preview layout (5 modes)')}
              </div>
              <div className="flex flex-wrap gap-1.5">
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
                    className={`h-9 px-3 inline-flex items-center gap-1.5 text-[13px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                      layout === l.id
                        ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {l.icon}
                    <span>{l.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Real Export Controls */}
            <div className="xl:col-span-7 p-4 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-3">
              <div className="text-[13px] font-semibold text-[var(--text-muted)]">
                {bi('Xuất tệp thực tế & định dạng chưa triển khai', 'Live exports vs NOT_IMPLEMENTED')}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportHtml}
                  className="h-9 px-4 inline-flex items-center gap-1.5 text-[13px] font-semibold bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] hover:opacity-90 whitespace-nowrap cursor-pointer"
                >
                  <FileCode className="w-3.5 h-3.5" />
                  <span>{bi('Xuất HTML', 'Export HTML')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="h-9 px-3.5 inline-flex items-center gap-1.5 text-[13px] font-medium border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>{bi('Xuất CSV', 'Export CSV')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="h-9 px-3.5 inline-flex items-center gap-1.5 text-[13px] font-medium border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
                >
                  <FileJson className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>{bi('Xuất JSON', 'Export JSON')}</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="h-9 px-3.5 inline-flex items-center gap-1.5 text-[13px] font-medium border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>{bi('In / PDF (A4)', 'Print / PDF (A4)')}</span>
                </button>
              </div>

              <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-[var(--text-muted)]">
                {['Excel (.xlsx)', 'PowerPoint (.pptx)', 'Word (.docx)', 'Voice Briefing'].map((fmt) => (
                  <span key={fmt} className="inline-flex items-center gap-1">
                    <XCircle className="w-3.5 h-3.5" />
                    <span>{fmt}: NOT_IMPLEMENTED</span>
                  </span>
                ))}
              </div>

              {lastExportMsg && (
                <div role="status" className="flex items-center gap-2 text-[13px] text-[var(--data-emerald)] font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{lastExportMsg}</span>
                </div>
              )}
            </div>
          </div>
        </EvidenceLedgerCard>
      </div>

      {/* Live Provenance Report Preview Canvas */}
      <div className={`print-only-root bg-[var(--bg-surface)] p-5 sm:p-7 space-y-6 ${previewContainerClass}`}>
        {layout === 'FULLSCREEN' && (
          <div className="no-print flex justify-end mb-2">
            <button
              type="button"
              onClick={() => setLayout('DESKTOP')}
              className="h-9 px-3.5 text-[13px] font-medium border border-[var(--border-strong)] bg-[var(--bg-elevated)] cursor-pointer"
            >
              {bi('Thoát toàn màn hình', 'Exit fullscreen')}
            </button>
          </div>
        )}

        <div className="pb-4 border-b-2 border-[var(--border-strong)] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="text-[12.5px] font-semibold text-[var(--text-muted)]">
              RON-SHO Control Center · {activeModeInfo.id}
            </div>
            <h2 className="font-display text-[clamp(1.5rem,3vw,2.1rem)] font-bold leading-tight mt-1">
              {activeModeInfo.title}
            </h2>
            <p className="text-[13.5px] opacity-80 mt-0.5">{activeModeInfo.audience}</p>
          </div>
          <div className="text-[12.5px] opacity-80 sm:text-right space-y-0.5 tabular-nums">
            <div>{bi('Nguồn:', 'Mode:')} {snapshot.meta.dataMode} · {snapshot.meta.freshness}</div>
            <div>{bi('Bản chụp:', 'Captured:')} {capturedVn}</div>
            <div className="font-mono-tech text-[12px]">Git HEAD: {shortHash(snapshot.meta.gitHead, 12)}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 border border-[var(--border-hairline)]">
            <div className="text-[12.5px] opacity-75">{bi('Tổng Work', 'Total Works')}</div>
            <div className="font-display text-[28px] font-bold tabular-nums">{workMatrix.totalWorks}</div>
            <div className="text-[12.5px] opacity-75">{bi('Tách 50 queue', 'Excl. 50 queue')}</div>
          </div>
          <div className="p-3.5 border border-[var(--border-hairline)]">
            <div className="text-[12.5px] opacity-75">{bi('Chờ Ron', 'Needs Ron')}</div>
            <div className="font-display text-[28px] font-bold tabular-nums text-[var(--accent-primary)]">
              {snapshot.counts.needsRon}
            </div>
            <div className="text-[12.5px] opacity-75">{bi('Cổng chủ quyền T4', 'T4 Sovereign Gate')}</div>
          </div>
          <div className="p-3.5 border border-[var(--border-hairline)]">
            <div className="text-[12.5px] opacity-75">{bi('Trạng thái Pulse', 'Pulse status')}</div>
            <div className="font-display text-[24px] font-bold text-[var(--data-coral)]">DEGRADED</div>
            <div className="text-[12.5px] opacity-75">{bi('Đang chạy:', 'In-flight:')} {snapshot.counts.inFlight}</div>
          </div>
          <div className="p-3.5 border border-[var(--border-hairline)]">
            <div className="text-[12.5px] opacity-75">{bi('Độ phủ E2E', 'E2E coverage')}</div>
            <div className="font-display text-[20px] font-bold pt-1 break-words">NOT_SCORABLE</div>
            <div className="text-[12.5px] opacity-75">{bi('0 lượt chạy cô lập', '0 isolated runs')}</div>
          </div>
        </div>

        {reportMode === 'ARCHITECTURE' ? (
          <div className="space-y-3">
            <h3 className="text-[14px] font-bold">
              {bi('Kiểm toán toàn vẹn 10 Core Blocks (94 tệp Python)', '10 Core Blocks integrity audit (94 Python files)')}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-[12.5px] opacity-75">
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
                      <td className="py-2 px-3 font-mono-tech text-[12px]">{b.comparison}</td>
                      <td className="py-2 px-3 text-right tabular-nums">{b.pythonFiles}</td>
                      <td className="py-2 pl-3 font-mono-tech text-[12px]">{shortHash(b.sha256, 16)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : reportMode === 'QUALITY_EVIDENCE' ? (
          <div className="space-y-2.5">
            <h3 className="text-[14px] font-bold">
              {bi('Hồ sơ kiểm định độc lập GP-07', 'Independent GP-07 verification dossiers')}
            </h3>
            {snapshot.verifications.map((v) => (
              <div key={`rv-${v.id}`} className="p-3 border border-[var(--border-hairline)] flex flex-wrap justify-between gap-2 text-[13px]">
                <div>
                  <strong className="font-mono-tech text-[12.5px]">{v.id}</strong> ({v.workId}): {v.title}
                  <div className="text-[12.5px] opacity-75">
                    Builder: {v.builderFamily} vs Verifier: {v.verifierFamily} · {v.testResult}
                  </div>
                </div>
                <StatusIndicator label={v.verdict} level={v.verdict === 'VERIFIED' ? 'nominal' : 'warning'} />
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2.5">
            <h3 className="text-[14px] font-bold">
              {bi('Đăng bộ lỗ hổng kiểm toán (GAP01-GAP08)', 'Audit gap register (GAP01-GAP08)')}
            </h3>
            {snapshot.gaps.map((g) => (
              <div key={`rg-${g.id}`} className="p-3 border border-[var(--border-hairline)] text-[13px] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">
                    <span className="font-mono-tech text-[12.5px] mr-1">{g.id}</span> ({g.severity}) · {g.title}
                  </span>
                  <span className="font-mono-tech text-[12px] opacity-75">{g.affectedBlocks.join(', ')}</span>
                </div>
                <p className="opacity-80">{g.summary}</p>
              </div>
            ))}
          </div>
        )}

        <div className="pt-4 border-t border-[var(--border-hairline)] text-[12.5px] opacity-75 flex flex-wrap justify-between gap-2">
          <span>{bi('Thẩm quyền:', 'Authority:')} {snapshot.meta.authorityStatus}</span>
          <span>Baseline: {snapshot.meta.baseline} · Candidate v{snapshot.meta.version}</span>
        </div>
      </div>

      {/* LAYER 5 · ONE NEXT ACTION */}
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
            label: bi('Quay về Toàn cảnh điều hành (M01)', 'Return to Executive Overview (M01)'),
            onClick: () => navigate('M01_EXECUTIVE'),
          }}
        />
      </div>
    </div>
  );
};
