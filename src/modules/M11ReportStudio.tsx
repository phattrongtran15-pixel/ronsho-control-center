import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, FileCode, FileJson, FileSpreadsheet, FileText, Maximize2, Monitor, Presentation, Printer, Smartphone } from 'lucide-react';
import { buildReportCsv, buildReportHtml, buildReportJson, buildReportMarkdown, computeReportHealthSummary, computeWorkFunnel, computeWorkStateMatrix, formatVietnamTime, shortHash, sortSessionsOnlineFirst, type ReportAutomationSummary, type ReportDomainScope, type ReportMode } from '../data/adapter';
import { useControlCenter } from '../state/ControlCenterContext';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { useI18n } from '../i18n/I18nContext';
import { useSettings } from '../state/SettingsContext';
import { CompactKpiStrip, OneNextActionStrip, ReportMasthead } from '../components/editorial/EditorialKit';
import { ReportStudioPreviewBody } from '../components/editorial/ReportStudioPreviewBody';
import { readStoredProjectCount } from '../data/projectHub';

type PreviewLayout = 'DESKTOP' | 'MOBILE' | 'PRESENTATION_16_9' | 'PRINT_A4' | 'FULLSCREEN';

function triggerBrowserDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const M11ReportStudio: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot } = useControlCenter();
  const { adapter, config: bridgeConfig } = useAiosAdapter();
  const { resolvedTheme } = useSettings();
  const [reportMode, setReportMode] = useState<ReportMode>('EXECUTIVE_BRIEF');
  const [domainScope, setDomainScope] = useState<ReportDomainScope>('ALL');
  const [layout, setLayout] = useState<PreviewLayout>('DESKTOP');
  const [exportTheme, setExportTheme] = useState<'dark' | 'light'>(resolvedTheme);
  const [onlineSessionsOnly, setOnlineSessionsOnly] = useState<boolean>(true);
  const [automationData, setAutomationData] = useState<ReportAutomationSummary | null>(null);
  const [lastExportMsg, setLastExportMsg] = useState<string | null>(null);
  const [liveProjectCount, setLiveProjectCount] = useState<number>(() => readStoredProjectCount());
  useEffect(() => { let alive = true; if (bridgeConfig.mode !== 'LIVE') return; void adapter.listProjects().then((env) => { if (alive && env.ok && Array.isArray(env.data)) setLiveProjectCount(env.data.length); }).catch(() => {}); return () => { alive = false; }; }, [adapter, bridgeConfig.mode]);
  const activeWorkflowsCount = useMemo(() => snapshot.workflows.filter((w) => !`${w.workflowState || ''} ${w.e2eThisAudit || ''}`.toUpperCase().includes('PRUNED')).length, [snapshot.workflows]);
  const openDecisionsCount = useMemo(() => snapshot.decisions.filter((d) => !['DECIDED','APPROVED','REJECTED','ACCEPTED','CLOSED','DONE'].includes(String((d as unknown as { status?: string }).status || '').toUpperCase())).length, [snapshot.decisions]);
  useEffect(() => { setExportTheme(resolvedTheme); }, [resolvedTheme]);
  useEffect(() => {
    let active = true;
    const loadAutomation = async () => {
      try {
        const resp = await fetch('/api/system/automation-control');
        const ct = resp.headers.get('content-type') || '';
        if (resp.ok && ct.includes('application/json')) {
          const json = (await resp.json()) as ReportAutomationSummary & { ok?: boolean };
          if (active && json.ok !== false && json.summary && (json.summary.windows_tasks_total ?? 0) > 0) { setAutomationData(json); return; }
        }
        const fb = await fetch(`/automation_control_latest.json?t=${Date.now()}`);
        if (fb.ok) {
          const json = (await fb.json()) as ReportAutomationSummary;
          if (active && json.summary) setAutomationData(json);
        }
      } catch { /* optional enrichment */ }
    };
    void loadAutomation();
    return () => { active = false; };
  }, []);
  const health = useMemo(() => computeReportHealthSummary(snapshot, automationData), [snapshot, automationData]);
  const funnel = useMemo(() => computeWorkFunnel(snapshot), [snapshot]);
  const workMatrix = useMemo(() => computeWorkStateMatrix(snapshot.counts), [snapshot.counts]);
  const orderedSessions = useMemo(() => sortSessionsOnlineFirst(snapshot.sessions), [snapshot.sessions]);
  const visibleSessions = useMemo(() => {
    if (!onlineSessionsOnly) return orderedSessions.slice(0, 30);
    const online = orderedSessions.filter((s) => s.status === 'ONLINE');
    return online.length > 0 ? online : orderedSessions.slice(0, 15);
  }, [orderedSessions, onlineSessionsOnly]);
  const scopeOptions: { id: ReportDomainScope; label: string; desc: string }[] = [
    { id: 'ALL', label: bi('Toàn hệ thống', 'All Domains'), desc: 'SYS + AI + PRJ' },
    { id: 'SYS', label: 'System Control', desc: bi(`${snapshot.counts.totalWorks} Work · ${health.totalServices} Dịch vụ`, `${snapshot.counts.totalWorks} Works · ${health.totalServices} Svcs`) },
    { id: 'AI', label: 'AI Workspace', desc: bi(`${health.onlineSessions} online / ${health.totalSessions} phiên`, `${health.onlineSessions} online / ${health.totalSessions} sessions`) },
    { id: 'PRJ', label: bi('Dự án & Quy trình', 'Projects & Flows'), desc: `${liveProjectCount} ${bi('dự án', 'projects')} · ${activeWorkflowsCount} flow chạy` },
  ];
  const activeScopeInfo = scopeOptions.find((s) => s.id === domainScope) || scopeOptions[0];
  const reportModes: { id: ReportMode; title: string; audience: string }[] = [
    { id: 'EXECUTIVE_BRIEF', title: bi('Tóm tắt điều hành', 'Executive Brief'), audience: bi('Anh Ron / Chủ quyền T4 (60 giây)', 'Ron / T4 Sovereign (60s)') },
    { id: 'OPERATIONAL', title: bi('Báo cáo vận hành', 'Operational Report'), audience: bi(`${health.onlineServices}/${health.totalServices} dịch vụ · ${health.winTasksTotal} lịch Windows`, `${health.onlineServices}/${health.totalServices} svcs · ${health.winTasksTotal} Win tasks`) },
    { id: 'ARCHITECTURE', title: bi('Báo cáo kiến trúc', 'Architecture Report'), audience: bi(`${health.matchedBlocks}/${health.totalBlocks} Core Blocks · ${health.totalBlockPyFiles} tệp .py`, `${health.matchedBlocks}/${health.totalBlocks} Core Blocks · ${health.totalBlockPyFiles} .py`) },
    { id: 'PERFORMANCE', title: bi('Báo cáo hiệu năng', 'Performance Report'), audience: bi(`Phễu việc · Tải theo AI · ${funnel.blockedOrHoldWorks.length} nghẽn`, `Funnel · AI load · ${funnel.blockedOrHoldWorks.length} bottlenecks`) },
    { id: 'WORK_AI', title: bi('Công việc & AI', 'Work & AI Report'), audience: bi(`${snapshot.counts.totalWorks} Work · ${health.onlineSessions} AI online`, `${snapshot.counts.totalWorks} Works · ${health.onlineSessions} AI online`) },
    { id: 'QUALITY_EVIDENCE', title: bi('Chất lượng & Bằng chứng', 'Quality & Evidence'), audience: bi(`GP-07 (${snapshot.verifications.length} biên lai) · ${snapshot.counts.openVerifierQueue} hàng đợi`, `GP-07 (${snapshot.verifications.length}) · ${snapshot.counts.openVerifierQueue} queue`) },
    { id: 'EVOLUTION', title: bi('Tiến hóa & Quy trình', 'Evolution & Flows'), audience: bi(`${snapshot.workflows.length} quy trình sống · ${health.activeRoutes}/${health.totalRoutes} tuyến Auto`, `${snapshot.workflows.length} flows · ${health.activeRoutes}/${health.totalRoutes} Auto`) },
  ];
  const activeModeInfo = reportModes.find((r) => r.id === reportMode) || reportModes[0];
  const capturedVn = formatVietnamTime(snapshot.meta.captureAt);
  const scopeSlug = domainScope.toLowerCase();
  const exportOpts = { scope: domainScope, theme: exportTheme, automation: automationData };
  const handleExportHtml = () => { const html = buildReportHtml(snapshot, reportMode, exportOpts); const fname = `ronsho_${scopeSlug}_${reportMode.toLowerCase()}_${exportTheme}_${snapshot.meta.version}.html`; triggerBrowserDownload(fname, html, 'text/html;charset=utf-8'); setLastExportMsg(bi(`Đã xuất HTML (${exportTheme === 'dark' ? 'Tối' : 'Sáng'}) [${activeScopeInfo.label}]: ${fname}`, `Exported HTML (${exportTheme}) [${activeScopeInfo.label}]: ${fname}`)); };
  const handleExportMarkdown = () => { const md = buildReportMarkdown(snapshot, reportMode, exportOpts); const fname = `ronsho_${scopeSlug}_${reportMode.toLowerCase()}_${snapshot.meta.version}.md`; triggerBrowserDownload(fname, md, 'text/markdown;charset=utf-8'); setLastExportMsg(bi(`Đã xuất Markdown [${activeScopeInfo.label}]: ${fname}`, `Exported Markdown [${activeScopeInfo.label}]: ${fname}`)); };
  const handleExportCsv = () => { const csv = buildReportCsv(snapshot, reportMode, exportOpts); const fname = `ronsho_${scopeSlug}_${reportMode.toLowerCase()}_${snapshot.meta.version}.csv`; triggerBrowserDownload(fname, csv, 'text/csv;charset=utf-8'); setLastExportMsg(bi(`Đã xuất CSV [${activeScopeInfo.label}]: ${fname}`, `Exported CSV [${activeScopeInfo.label}]: ${fname}`)); };
  const handleExportJson = () => { const json = buildReportJson(snapshot, reportMode, exportOpts); const fname = `ronsho_${scopeSlug}_${reportMode.toLowerCase()}_${snapshot.meta.version}.json`; triggerBrowserDownload(fname, json, 'application/json;charset=utf-8'); setLastExportMsg(bi(`Đã xuất JSON [${activeScopeInfo.label}]: ${fname}`, `Exported JSON [${activeScopeInfo.label}]: ${fname}`)); };
  const handlePrintPdf = () => { setLastExportMsg(bi('Đang mở hộp thoại in A4 / Lưu PDF của trình duyệt.', 'Opening browser A4 Print / Save PDF dialog.')); window.print(); };
  const previewContainerClass = layout === 'MOBILE' ? 'max-w-[390px] mx-auto border-2 border-[var(--border-strong)] rounded-[var(--ui-radius)]' : layout === 'PRESENTATION_16_9' ? 'max-w-[1040px] mx-auto aspect-[16/9] overflow-y-auto border-2 border-[var(--accent-primary)] rounded-[var(--ui-radius)]' : layout === 'PRINT_A4' ? 'max-w-[794px] mx-auto bg-[#F6F6F2] text-[#111114] border border-[#D4D4CE] rounded-[var(--ui-radius-xs)] shadow-lg' : layout === 'FULLSCREEN' ? 'fixed inset-0 z-50 overflow-y-auto bg-[var(--bg-canvas)] p-6 sm:p-10' : 'w-full border border-[var(--border-hairline)] rounded-[var(--ui-radius)]';
  const statusTextColor = health.statusCode === 'CRITICAL' ? 'text-[var(--data-coral)]' : health.statusCode === 'WARNING' ? 'text-amber-400' : 'text-[var(--data-emerald)]';
  return (
    <div className='space-y-4'>
      <ReportMasthead hideOnPrint title={t('mod.M11_REPORTS.title')} scope={bi('Xem trước song song 7 chế độ dữ liệu sống · xuất HTML (Sáng/Tối), Markdown, CSV, JSON, PDF A4.', 'Side-by-side 7-mode live preview · export HTML (Light/Dark), Markdown, CSV, JSON, PDF A4.')} summaryText={`RON-SHO Report Studio · Mode: ${activeModeInfo.id} · Scope: ${domainScope} · Live Exports: HTML/MD/CSV/JSON/PDF · HEAD: ${shortHash(snapshot.meta.gitHead, 10)}`} primaryCta={{ label: bi('Xuất HTML', 'Export HTML'), onClick: handleExportHtml }} />
      <div className='no-print space-y-4'>
        <CompactKpiStrip items={[{ id: 'modes', label: bi('Chế độ báo cáo', 'Report Modes'), value: `${reportModes.length} / 7`, sublabel: bi('100% nối dữ liệu sống', '100% live-data wired'), tone: 'ok' }, { id: 'adapters', label: bi('Định dạng xuất', 'Export Formats'), value: '5', sublabel: 'HTML · MD · CSV · JSON · PDF', tone: 'ok' }, { id: 'source-mode', label: bi('Nguồn & Nhịp chụp', 'Source & Capture'), value: snapshot.meta.dataMode, sublabel: `${shortHash(snapshot.meta.gitHead, 10)} · ${capturedVn}`, tone: 'neutral' }]} />
      </div>
      <section data-testid='m11-side-by-side-studio' className='grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4 items-start min-w-0'>
        <aside className='no-print lg:sticky lg:top-16 space-y-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-[var(--ui-radius)] p-4'>
          <div className='space-y-1.5 pb-3 border-b border-[var(--border-hairline)]'>
            <div className='text-[11.5px] font-bold uppercase tracking-wider text-[var(--text-muted)]' >{bi('0. Phạm vi Miền xuất', '0. Domain Scope')}</div>
            <div className='grid grid-cols-2 gap-1'>{scopeOptions.map((sc) => { const active = domainScope === sc.id; return (<button key={sc.id} type='button' data-testid={`studio-scope-${sc.id}`} onClick={() => setDomainScope(sc.id)} className={`px-2 py-1.5 rounded-[var(--ui-radius-xs)] border text-left transition-colors cursor-pointer ${active ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold' : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'}`}><div className='text-[11.5px] leading-tight truncate'>{sc.label}</div><div className={`text-[10px] truncate ${active ? 'opacity-80' : 'text-[var(--text-muted)]'}`}>{sc.desc}</div></button>); })}</div>
          </div>
          <div className='space-y-2'>
            <div className='text-[12px] font-bold uppercase tracking-wider text-[var(--text-muted)]' >{bi('1. Chế độ báo cáo (7)', '1. Report Mode (7)')}</div>
            <div className='space-y-1'>{reportModes.map((m) => { const active = reportMode === m.id; return (<button key={m.id} type='button' data-testid={`studio-mode-${m.id}`} onClick={() => setReportMode(m.id)} className={`w-full text-left px-3 py-2 rounded-[var(--ui-radius-xs)] border transition-colors cursor-pointer ${active ? 'bg-[var(--accent-primary)]/14 border-[var(--accent-primary)] text-[var(--text-primary)]' : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'}`}><div className='text-[13px] font-bold leading-snug'>{m.title}</div><div className='text-[11.5px] text-[var(--text-muted)] truncate'>{m.audience}</div></button>); })}</div>
          </div>
          <div className='pt-3 border-t border-[var(--border-hairline)] space-y-2'>
            <div className='text-[12px] font-bold uppercase tracking-wider text-[var(--text-muted)]'>{bi('2. Bố cục xem trước (5)', '2. Preview Layout (5)')}</div>
            <div className='grid grid-cols-2 gap-1.5'>{([{ id: 'DESKTOP', label: 'Desktop', icon: <Monitor className='w-3.5 h-3.5' /> }, { id: 'MOBILE', label: 'Mobile 390px', icon: <Smartphone className='w-3.5 h-3.5' /> }, { id: 'PRESENTATION_16_9', label: 'Slide 16:9', icon: <Presentation className='w-3.5 h-3.5' /> }, { id: 'PRINT_A4', label: bi('In A4', 'Print A4'), icon: <Printer className='w-3.5 h-3.5' /> }, { id: 'FULLSCREEN', label: bi('Toàn màn hình', 'Fullscreen'), icon: <Maximize2 className='w-3.5 h-3.5' /> }] as const).map((l) => (<button key={l.id} type='button' onClick={() => setLayout(l.id)} className={`h-8 px-2.5 rounded-[var(--ui-radius-xs)] inline-flex items-center gap-1.5 text-[12px] font-medium border transition-colors whitespace-nowrap cursor-pointer ${layout === l.id ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold' : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'}`}>{l.icon}<span className='truncate'>{l.label}</span></button>))}</div>
          </div>
          <div className='pt-3 border-t border-[var(--border-hairline)] space-y-2'>
            <div className='flex items-center justify-between gap-2'><div className='text-[12px] font-bold uppercase tracking-wider text-[var(--text-muted)]'>{bi('3. Xuất tệp thực tế (5)', '3. Live Export (5)')}</div><button type='button' onClick={() => setExportTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))} className='text-[10.5px] px-2 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer'>HTML: {exportTheme === 'dark' ? bi('Tối', 'Dark') : bi('Sáng', 'Light')}</button></div>
            <div className='grid grid-cols-2 gap-1.5'>
              <button type='button' onClick={handleExportHtml} className='h-8 px-2.5 rounded-[var(--ui-radius-xs)] inline-flex items-center justify-center gap-1.5 text-[12px] font-bold bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] hover:opacity-90 cursor-pointer'><FileCode className='w-3.5 h-3.5' /><span>HTML</span></button>
              <button type='button' onClick={handleExportMarkdown} className='h-8 px-2.5 rounded-[var(--ui-radius-xs)] inline-flex items-center justify-center gap-1.5 text-[12px] font-semibold border border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/10 text-[var(--accent-primary)] hover:bg-[var(--accent-primary)]/20 cursor-pointer'><FileText className='w-3.5 h-3.5' /><span>Markdown</span></button>
              <button type='button' onClick={handleExportCsv} className='h-8 px-2.5 rounded-[var(--ui-radius-xs)] inline-flex items-center justify-center gap-1.5 text-[12px] font-medium border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer'><FileSpreadsheet className='w-3.5 h-3.5 text-[var(--text-muted)]' /><span>CSV BOM</span></button>
              <button type='button' onClick={handleExportJson} className='h-8 px-2.5 rounded-[var(--ui-radius-xs)] inline-flex items-center justify-center gap-1.5 text-[12px] font-medium border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer'><FileJson className='w-3.5 h-3.5 text-[var(--text-muted)]' /><span>JSON</span></button>
              <button type='button' onClick={handlePrintPdf} className='col-span-2 h-8 px-2.5 rounded-[var(--ui-radius-xs)] inline-flex items-center justify-center gap-1.5 text-[12px] font-medium border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer'><Download className='w-3.5 h-3.5 text-[var(--text-muted)]' /><span>{bi('In / Lưu PDF A4', 'Print / Save PDF A4')}</span></button>
            </div>
            {lastExportMsg && (<div role='status' aria-live='polite' aria-atomic='true' className='p-2 rounded-[var(--ui-radius-xs)] bg-[var(--data-emerald)]/12 border border-[var(--data-emerald)]/40 flex items-start gap-1.5 text-[12px] text-[var(--data-emerald)] font-medium'><CheckCircle2 className='w-3.5 h-3.5 shrink-0 mt-0.5' /><span>{lastExportMsg}</span></div>)}
          </div>
        </aside>
        <div className='min-w-0'>
          <div className={`print-only-root bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5 ${previewContainerClass}`}>
            {layout === 'FULLSCREEN' && (<div className='no-print flex justify-end mb-2'><button type='button' onClick={() => setLayout('DESKTOP')} className='h-8 px-3 rounded-[var(--ui-radius-xs)] text-[12.5px] font-medium border border-[var(--border-strong)] bg-[var(--bg-elevated)] cursor-pointer'>{bi('Thoát toàn màn hình', 'Exit fullscreen')}</button></div>)}
            <div className='pb-4 border-b-2 border-[var(--border-strong)] flex flex-col sm:flex-row sm:items-end justify-between gap-3'><div><div className='text-[12px] font-semibold text-[var(--text-muted)]'>RONSHO-CENTER · {activeScopeInfo.label} ({domainScope}) · {activeModeInfo.id}</div><h2 className='font-display text-[clamp(1.35rem,2.4vw,1.85rem)] font-bold leading-tight mt-0.5'>{activeModeInfo.title}</h2><p className='text-[13px] opacity-80 mt-0.5'>{activeModeInfo.audience}</p></div><div className='text-[12px] opacity-80 sm:text-right space-y-0.5 tabular-nums'><div>{bi('Nguồn:', 'Mode:')} {snapshot.meta.dataMode} · {snapshot.meta.freshness}</div><div>{bi('Bản chụp:', 'Captured:')} {capturedVn}</div><div className='font-mono-tech text-[11.5px]'>Git HEAD: {shortHash(snapshot.meta.gitHead, 12)}</div></div></div>
            <div className='grid grid-cols-2 sm:grid-cols-4 gap-3'>
              <div className='p-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)]'><div className='text-[12px] opacity-75'>{bi('Tổng Work (AIOS.db)', 'Total Works')}</div><div className='font-display text-[24px] font-bold tabular-nums'>{workMatrix.totalWorks}</div><div className='text-[11.5px] opacity-75'>{bi(`Nghiệm thu: ${snapshot.counts.accepted} · Queue: ${snapshot.counts.openVerifierQueue}`, `Accepted: ${snapshot.counts.accepted} · Queue: ${snapshot.counts.openVerifierQueue}`)}</div></div>
              <div className='p-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)]'><div className='text-[12px] opacity-75'>{bi('Chờ anh Ron (T4)', 'Needs Ron (T4)')}</div><div className='font-display text-[24px] font-bold tabular-nums text-[var(--accent-primary)]'>{snapshot.counts.needsRon}</div><div className='text-[11.5px] opacity-75'>{bi(`${openDecisionsCount} chờ duyệt · ${snapshot.decisions.length} sổ quyết định`, `${openDecisionsCount} pending · ${snapshot.decisions.length} total decisions`)}</div></div>
              <div className='p-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)]'><div className='text-[12px] opacity-75'>{bi('Sức khỏe Hệ thống', 'System Health')}</div><div className={`font-display text-[20px] font-bold ${statusTextColor}`}>{bi(health.statusLabelVi, health.statusLabelEn)}</div><div className='text-[11.5px] opacity-75'>{health.onlineServices}/{health.totalServices} {bi('dịch vụ', 'svcs')} · {health.onlineSessions} AI online</div></div>
              <div className='p-3 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)]'><div className='text-[12px] opacity-75'>{bi('10 Khối & Kiểm định', 'Core & GP-07')}</div><div className='font-display text-[20px] font-bold tabular-nums'>{health.matchedBlocks}/{health.totalBlocks}</div><div className='text-[11.5px] opacity-75'>{health.totalBlockPyFiles} .py · {health.verifiedReceipts} GP-07</div></div>
            </div>
            <ReportStudioPreviewBody snapshot={snapshot} reportMode={reportMode} domainScope={domainScope} health={health} funnel={funnel} automationData={automationData} visibleSessions={visibleSessions} onlineSessionsOnly={onlineSessionsOnly} onToggleOnlineOnly={() => setOnlineSessionsOnly((v) => !v)} bi={bi} />
            <div className='pt-3.5 border-t border-[var(--border-hairline)] text-[12px] opacity-75 flex flex-wrap justify-between gap-2'><span>{bi('Thẩm quyền:', 'Authority:')} {snapshot.meta.authorityStatus}</span><span>Baseline: {snapshot.meta.baseline} · v{snapshot.meta.version}</span></div>
          </div>
        </div>
      </section>
      <div className='no-print'><OneNextActionStrip directive={bi('Xuất báo cáo HTML (Sáng/Tối) để trình chiếu hoặc Markdown (.md) để lưu thẳng vào Gói Di Sản B09', 'Export HTML (Light/Dark) or Markdown (.md) for B09 Heritage Pack archival')} detail={bi('Mọi tệp tải xuống đều gắn đúng phạm vi miền (ALL/SYS/AI/PRJ), mốc thời gian VN (+07) và Git HEAD thực tế.', 'Every download carries exact domain scope, VN timestamp (+07), and live Git HEAD.')} primaryAction={{ label: bi('Tải Báo cáo HTML', 'Download HTML Report'), onClick: handleExportHtml }} secondaryAction={{ label: bi('Tải Báo cáo Markdown', 'Download Markdown'), onClick: handleExportMarkdown }} /></div>
    </div>
  );
};
