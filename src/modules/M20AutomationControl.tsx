import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Clock, RefreshCw } from 'lucide-react';
import { SystemThreeBandPage, type KpiCardItem } from '../components/system/SystemThreeBandPage';
import { formatNullableRatio, stateBadgeClass, stateLabelVi, type AutomationSnapshotPayload, type SheetTab } from '../components/automation/automationTypes';
import { WorkerCenterPanel } from '../components/automation/WorkerCenterPanel';
import { AutomationDetailSheets } from '../components/automation/AutomationDetailSheets';
export const M20AutomationControl: React.FC = () => {
  const [data, setData] = useState<AutomationSnapshotPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isStaticFallback, setIsStaticFallback] = useState(false);
  const [activeTab, setActiveTab] = useState<SheetTab>('WORKERS');
  const [triggerFilter, setTriggerFilter] = useState<string>('ALL');
  const [routeQuery, setRouteQuery] = useState('');
  const loadSnapshot = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true); else setLoading(true);
    setError(null);
    try {
      const url = forceRefresh ? '/api/system/automation-control?refresh=1' : '/api/system/automation-control';
      const resp = await fetch(url);
      const ct = resp.headers.get('content-type') || '';
      if (resp.ok && ct.includes('application/json')) {
        const json = (await resp.json()) as AutomationSnapshotPayload & { error?: string };
        if (json.ok === false) throw new Error(json.error || 'API returned error');
        setData(json); setIsStaticFallback(false); return;
      }
      const fbResp = await fetch(`/automation_control_latest.json?t=${Date.now()}`);
      if (!fbResp.ok) throw new Error(`HTTP ${resp.status} (API offline & fallback missing)`);
      setData((await fbResp.json()) as AutomationSnapshotPayload); setIsStaticFallback(true);
    } catch (err) { setError(err instanceof Error ? err.message : String(err)); } finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { void loadSnapshot(false); }, [loadSnapshot]);
  const workerCenter = data?.worker_center ?? data?.db_controls?.worker_center ?? null;
  const filteredRoutes = useMemo(() => {
    const routes = data?.routes ?? []; const q = routeQuery.trim().toLowerCase();
    return routes.filter((r) => (triggerFilter === 'ALL' || r.trigger_code === triggerFilter) && (!q || r.route_code.toLowerCase().includes(q) || r.name_vi.toLowerCase().includes(q) || r.owner_block.toLowerCase().includes(q) || r.summary.toLowerCase().includes(q)));
  }, [data?.routes, triggerFilter, routeQuery]);
  const hotspots = useMemo(() => {
    if (!data) return [];
    const items: { id: string; level: 'WARN' | 'ERR'; title: string; detail: string }[] = [];
    for (const w of workerCenter?.workers ?? []) { if (w.status === 'DEGRADED' || w.status === 'QUERY_ERROR') items.push({ id: `wk-${w.worker_id}-${w.work_id}`, level: w.status === 'QUERY_ERROR' ? 'ERR' : 'WARN', title: `Worker cần chú ý: ${w.worker_id}`, detail: w.error_detail || w.evidence }); }
    if (workerCenter?.status === 'QUERY_ERROR') items.push({ id: 'wc-qerr', level: 'ERR', title: 'Lỗi truy vấn bảng Worker Center trong AIOS.db', detail: workerCenter.query_error || 'QUERY_ERROR' });
    for (const t of data.windows_tasks) {
      if (t.State === 'ERROR' || t.TaskName === 'QUERY_ERROR') items.push({ id: `qerr-${t.TaskName}`, level: 'ERR', title: 'Lỗi truy vấn Windows Task Scheduler', detail: t.error || 'QUERY_ERROR' });
      else if (t.State === 'Disabled') items.push({ id: `dis-${t.TaskName}`, level: 'WARN', title: `Windows Task đang tắt: ${t.TaskName}`, detail: `Lần chạy cuối: ${t.LastRun || 'Chưa ghi nhận'} · Mã: ${t.LastResult}` });
      else if (t.LastResult !== 0 && t.LastResult !== 267009) items.push({ id: `err-${t.TaskName}`, level: 'ERR', title: `Windows Task trả mã lỗi ${t.LastResult}: ${t.TaskName}`, detail: `Trạng thái: ${t.State} · Lần chạy cuối: ${t.LastRun || 'N/A'}` });
    }
    for (const d of data.daemons) { if (d.status !== 'ONLINE') items.push({ id: `dmn-${d.id}`, level: 'ERR', title: `Dịch vụ cổng :${d.port} đang OFFLINE (${d.name})`, detail: d.detail }); }
    for (const h of data.hooks) { if (!h.script_exists) items.push({ id: `hk-${h.station}-${h.script_path}`, level: 'ERR', title: `Thiếu script Hook ${h.station}`, detail: h.script_path || h.command }); }
    return items;
  }, [data, workerCenter]);
  const s = data?.summary;
  const wcSt = workerCenter?.status ?? s?.workers_status ?? 'NO_DATA';
  const kpis: KpiCardItem[] = [
    { label: 'Trung tâm Worker (WK)', value: formatNullableRatio(s?.workers_active, s?.workers_total, wcSt), hint: s?.heartbeats_total != null ? `${s.heartbeats_total} nhịp tim · ${s.durable_flows_total ?? 0} luồng B10` : stateLabelVi(wcSt), tone: wcSt === 'OK' ? 'nominal' : wcSt === 'QUERY_ERROR' ? 'critical' : wcSt === 'DEGRADED' ? 'warning' : 'neutral', onClick: () => setActiveTab('WORKERS'), active: activeTab === 'WORKERS' },
    { label: 'Hook 5 Trạm 0-Token (HK)', value: s ? `${s.hooks_verified}/${s.hooks_total}` : '—', hint: 'Chặn & nạp ngữ cảnh tự động', tone: s && s.hooks_verified === s.hooks_total ? 'nominal' : 'critical', onClick: () => setActiveTab('HOOKS'), active: activeTab === 'HOOKS' },
    { label: 'Lịch Windows (CR)', value: formatNullableRatio(s?.windows_tasks_ready, s?.windows_tasks_total, s?.windows_tasks_status), hint: s?.windows_tasks_status === 'QUERY_ERROR' ? 'Lỗi truy vấn ScheduledTask' : s ? `${s.windows_tasks_disabled ?? 0} Disabled · ${s.windows_tasks_error ?? 0} lỗi` : 'Đang tải...', tone: s?.windows_tasks_status === 'QUERY_ERROR' ? 'critical' : s && ((s.windows_tasks_disabled ?? 0) > 0 || (s.windows_tasks_error ?? 0) > 0) ? 'warning' : 'nominal', onClick: () => setActiveTab('WINDOWS'), active: activeTab === 'WINDOWS' },
    { label: 'Dịch vụ & Tuyến SSOT', value: s ? `${s.daemons_online}/${s.daemons_total} LIVE` : '—', hint: s ? `${s.active_routes}/${s.total_routes} tuyến · ${s.verification_total ?? 0} biên lai GP-07` : 'Đang tải...', tone: s && s.daemons_online === s.daemons_total ? 'nominal' : 'warning', onClick: () => setActiveTab('ROUTES'), active: activeTab === 'ROUTES' },
  ];
  const showWorkers = activeTab === 'ALL' || activeTab === 'WORKERS';
  const showHooks = activeTab === 'ALL' || activeTab === 'HOOKS';
  const showWindows = activeTab === 'ALL' || activeTab === 'WINDOWS';
  const showRoutes = activeTab === 'ALL' || activeTab === 'ROUTES';
  const showGuards = activeTab === 'ALL' || activeTab === 'GUARDS';
  return (
    <SystemThreeBandPage
      testId='module-m20-automation-control'
      code='SYS-08'
      topModel='Control System'
      title='Điều khiển Automation & Worker Center'
      subtitle='Giám sát sống 6 lớp: Trung tâm Worker (B06/B10/Supervision), Hook 5 trạm, Lịch Windows, Dịch vụ, Chốt Tier-3 và Tuyến tự động.'
      headerActions={<div className='flex items-center gap-2'>{s?.overall_health && <span className={`px-2 py-0.5 rounded border font-mono-tech text-[10.5px] font-bold ${stateBadgeClass(s.overall_health)}`}>{s.overall_health}</span>}{data?.generated_at_utc && <span className='hidden sm:inline font-mono-tech text-[11px] text-[var(--rs-text-muted)]'>UTC {data.generated_at_utc.replace('T', ' ').replace('+00:00', '')}</span>}<button type='button' onClick={() => void loadSnapshot(true)} disabled={refreshing || loading} className='h-8 px-3 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60'><RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /><span>Làm mới</span></button></div>}
      kpis={kpis}
      radarChart={<div className='space-y-3'>{isStaticFallback && <div className='rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-[12.5px] text-amber-600 dark:text-amber-300 flex items-center gap-2'><Clock className='w-4 h-4 shrink-0' /><span>Đang hiển thị bản chụp mới nhất — bấm Làm mới hoặc kiểm tra API cổng :3000.</span></div>}{error && <div className='rounded-lg border border-red-500/50 bg-red-500/10 px-4 py-3 text-[13px] text-red-600 dark:text-red-400 flex items-center gap-2'><AlertTriangle className='w-4 h-4 shrink-0' /><span>Không lấy được dữ liệu Automation sống: {error}</span></div>}<div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5'>{(data?.layers ?? []).map((layer) => (<div key={layer.code} className='rounded-lg border border-[var(--rs-border)] bg-[var(--rs-surface)] p-3 flex flex-col justify-between gap-2'><div className='flex items-center justify-between gap-1.5'><span className='font-mono-tech text-[10.5px] font-bold text-[var(--accent-kicker)]'>LỚP {layer.code}</span><span className={`px-1.5 py-0.5 rounded border font-mono-tech text-[9.5px] font-bold ${stateBadgeClass(layer.status)}`}>{layer.status}</span></div><div className='text-[12.5px] font-semibold text-[var(--rs-text)] leading-snug'>{layer.name_vi}</div><div className='font-mono-tech text-[17px] font-bold text-[var(--rs-text)] font-tabular'>{formatNullableRatio(layer.active_count, layer.total_count, layer.status)}</div><p className='text-[11px] text-[var(--rs-text-muted)] leading-snug'>{layer.summary_vi}</p></div>))}{loading && !data && <div className='col-span-full py-8 text-center text-[13px] text-[var(--rs-text-muted)]'>Đang quét Worker Center, Hooks, Windows Tasks và AIOS.db...</div>}</div></div>}
      reviewTitle='Điểm nóng Automation & Worker Center'
      reviewCount={hotspots.length}
      reviewEmptyText='Tất cả lớp Automation và Worker Center đều hoạt động ổn định.'
      reviewContent={<div className='space-y-2'>{hotspots.map((h) => (<div key={h.id} className='rounded-lg border border-[var(--rs-border)] bg-[var(--rs-canvas)] px-3 py-2 flex items-start justify-between gap-3'><div className='min-w-0'><div className='flex items-center gap-2'><span className={`px-1.5 py-0.5 rounded border font-mono-tech text-[10px] font-bold ${h.level === 'ERR' ? stateBadgeClass('ERROR') : stateBadgeClass('DEGRADED')}`}>{h.level}</span><span className='text-[13px] font-semibold text-[var(--rs-text)]'>{h.title}</span></div><p className='text-[12px] text-[var(--rs-text-muted)] mt-0.5'>{h.detail}</p></div></div>))}</div>}
      detailTitle='Bảng Kiểm Soát Chi Tiết (Worker Center & Live Sheet)'
      detailActions={<div className='flex flex-wrap items-center gap-1.5'>{([['WORKERS', `Worker Center (${workerCenter?.workers.length ?? 0})`], ['ALL', 'Tất cả'], ['HOOKS', 'Hook 5 Trạm'], ['WINDOWS', 'Lịch Windows'], ['ROUTES', `Tuyến (${filteredRoutes.length})`], ['GUARDS', 'Chốt Chặn & GP-07']] as [SheetTab, string][]).map(([id, label]) => (<button key={id} type='button' onClick={() => setActiveTab(id)} className={`h-7 px-2.5 rounded-md font-mono-tech text-[11px] font-semibold border cursor-pointer ${activeTab === id ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]' : 'bg-[var(--rs-canvas)] text-[var(--rs-text-muted)] border-[var(--rs-border)] hover:text-[var(--rs-text)]'}`}>{label}</button>))}</div>}
      detailContent={<div className='space-y-6'>{showWorkers && <WorkerCenterPanel workerCenter={workerCenter} />}<AutomationDetailSheets data={data} showHooks={showHooks} showWindows={showWindows} showRoutes={showRoutes} showGuards={showGuards} filteredRoutes={filteredRoutes} triggerFilter={triggerFilter} setTriggerFilter={setTriggerFilter} routeQuery={routeQuery} setRouteQuery={setRouteQuery} /></div>}
    />
  );
};
