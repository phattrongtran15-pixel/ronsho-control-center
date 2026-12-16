import React from 'react';
import { Activity, CheckCircle2, Clock, Search, ShieldCheck, Terminal, Workflow } from 'lucide-react';
import { stateBadgeClass, type AutomationSnapshotPayload, type RouteItem } from './automationTypes';
interface Props { data: AutomationSnapshotPayload | null; showHooks: boolean; showWindows: boolean; showRoutes: boolean; showGuards: boolean; filteredRoutes: RouteItem[]; triggerFilter: string; setTriggerFilter: (tg: string) => void; routeQuery: string; setRouteQuery: (q: string) => void; }
export const AutomationDetailSheets: React.FC<Props> = ({ data, showHooks, showWindows, showRoutes, showGuards, filteredRoutes, triggerFilter, setTriggerFilter, routeQuery, setRouteQuery }) => {
  const vTot = data?.db_controls.verification_totals;
  return (
    <div className='space-y-6'>
      {showHooks && (
        <section className='space-y-2'>
          <div className='flex items-center gap-2 text-[12px] font-mono-tech uppercase tracking-[0.06em] text-[var(--rs-text-muted)]'><Terminal className='w-3.5 h-3.5 text-[var(--rs-accent)]' strokeWidth={1.75} /><span>Lớp 1 · Hook 5 Trạm trong .agents/hooks.json ({data?.hooks.length ?? 0} điểm móc)</span></div>
          <div className='overflow-x-auto rounded-lg border border-[var(--rs-border)]'>
            <table className='w-full text-left text-[12.5px] min-w-[680px]'>
              <thead className='bg-[var(--rs-elevated)] text-[11px] font-mono-tech uppercase text-[var(--rs-text-muted)] border-b border-[var(--rs-border)]'><tr><th className='px-3 py-2'>Trạm Hook</th><th className='px-3 py-2'>Matcher</th><th className='px-3 py-2'>Timeout</th><th className='px-3 py-2'>Script thực thi</th><th className='px-3 py-2'>Tệp đĩa</th></tr></thead>
              <tbody className='divide-y divide-[var(--rs-border)] bg-[var(--rs-surface)]'>{(data?.hooks ?? []).map((hk, idx) => (<tr key={`${hk.station}-${idx}`} className='hover:bg-[var(--rs-hover)]'><td className='px-3 py-2 font-mono-tech font-bold text-[var(--rs-text)]'>{hk.station}</td><td className='px-3 py-2 font-mono-tech text-[11.5px] text-[var(--rs-text-muted)] max-w-[240px] break-all'>{hk.matcher}</td><td className='px-3 py-2 font-mono-tech font-tabular'>{hk.timeout}s</td><td className='px-3 py-2 font-mono-tech text-[11.5px] text-[var(--rs-text)] break-all'>{hk.script_path || hk.command}</td><td className='px-3 py-2'><span className={`px-1.5 py-0.5 rounded border font-mono-tech text-[10px] font-bold ${stateBadgeClass(hk.script_exists ? 'OK' : 'ERROR')}`}>{hk.script_exists ? 'VERIFIED' : 'MISSING'}</span></td></tr>))}</tbody>
            </table>
          </div>
        </section>
      )}
      {showWindows && (
        <section className='space-y-2'>
          <div className='flex items-center gap-2 text-[12px] font-mono-tech uppercase tracking-[0.06em] text-[var(--rs-text-muted)]'><Clock className='w-3.5 h-3.5 text-[var(--rs-accent)]' strokeWidth={1.75} /><span>Lớp 2 · Windows Task Scheduler (RON_AIOS_* / RON_SHO_*)</span></div>
          <div className='overflow-x-auto rounded-lg border border-[var(--rs-border)]'>
            <table className='w-full text-left text-[12.5px] min-w-[680px]'>
              <thead className='bg-[var(--rs-elevated)] text-[11px] font-mono-tech uppercase text-[var(--rs-text-muted)] border-b border-[var(--rs-border)]'><tr><th className='px-3 py-2'>Tên Tác Vụ</th><th className='px-3 py-2'>Trạng thái</th><th className='px-3 py-2'>Lần chạy cuối</th><th className='px-3 py-2'>Lần kế tiếp</th><th className='px-3 py-2'>Mã LastResult</th></tr></thead>
              <tbody className='divide-y divide-[var(--rs-border)] bg-[var(--rs-surface)]'>{(data?.windows_tasks ?? []).map((t) => (<tr key={t.TaskName} className='hover:bg-[var(--rs-hover)]'><td className='px-3 py-2 font-mono-tech font-semibold text-[var(--rs-text)]'>{t.TaskName}</td><td className='px-3 py-2'><span className={`px-1.5 py-0.5 rounded border font-mono-tech text-[10px] font-bold ${stateBadgeClass(t.State)}`}>{t.State}</span></td><td className='px-3 py-2 font-mono-tech text-[11.5px] text-[var(--rs-text-muted)]'>{t.LastRun || '—'}</td><td className='px-3 py-2 font-mono-tech text-[11.5px] text-[var(--rs-text-muted)]'>{t.NextRun || '—'}</td><td className='px-3 py-2 font-mono-tech'><span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${t.LastResult === 0 || t.LastResult === 267009 ? stateBadgeClass('PASS') : stateBadgeClass('ERROR')}`}>{t.LastResult === 267009 ? 'RUNNING (267009)' : t.LastResult}</span></td></tr>))}</tbody>
            </table>
          </div>
        </section>
      )}
      {showRoutes && (
        <section className='space-y-2'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div className='flex items-center gap-2 text-[12px] font-mono-tech uppercase tracking-[0.06em] text-[var(--rs-text-muted)]'><Workflow className='w-3.5 h-3.5 text-[var(--rs-accent)]' strokeWidth={1.75} /><span>Lớp 5 · Tuyến Automation ({filteredRoutes.length}/{data?.routes.length ?? 0})</span></div>
            <div className='flex flex-wrap items-center gap-1.5'>
              {['ALL', 'HK', 'CR', 'DM', 'EV', 'LG', 'OD'].map((tg) => (<button key={tg} type='button' onClick={() => setTriggerFilter(tg)} className={`h-6 px-2 rounded font-mono-tech text-[10.5px] border cursor-pointer ${triggerFilter === tg ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]' : 'bg-[var(--rs-canvas)] text-[var(--rs-text-muted)] border-[var(--rs-border)]'}`}>{tg}</button>))}
              <div className='relative'><Search className='w-3.5 h-3.5 text-[var(--rs-text-muted)] absolute left-2 top-1/2 -translate-y-1/2' /><input type='text' value={routeQuery} onChange={(e) => setRouteQuery(e.target.value)} placeholder='Tìm mã tuyến / khối...' className='h-6 pl-7 pr-2 rounded border border-[var(--rs-border)] bg-[var(--rs-canvas)] text-[11.5px] text-[var(--rs-text)] outline-none' /></div>
            </div>
          </div>
          <div className='overflow-x-auto rounded-lg border border-[var(--rs-border)]'>
            <table className='w-full text-left text-[12.5px] min-w-[700px]'>
              <thead className='bg-[var(--rs-elevated)] text-[11px] font-mono-tech uppercase text-[var(--rs-text-muted)] border-b border-[var(--rs-border)]'><tr><th className='px-3 py-2'>Mã Tuyến</th><th className='px-3 py-2'>Khối</th><th className='px-3 py-2'>Trigger</th><th className='px-3 py-2'>Vòng đời</th><th className='px-3 py-2'>Tên &amp; Mô tả vận hành</th></tr></thead>
              <tbody className='divide-y divide-[var(--rs-border)] bg-[var(--rs-surface)]'>{filteredRoutes.map((r) => (<tr key={r.route_code} className='hover:bg-[var(--rs-hover)] align-top'><td className='px-3 py-2 font-mono-tech font-bold text-[var(--accent-kicker)] whitespace-nowrap'>{r.route_code}</td><td className='px-3 py-2 font-mono-tech text-[11.5px]'>{r.owner_block}</td><td className='px-3 py-2 font-mono-tech text-[11px] whitespace-nowrap'>{r.trigger_code} · {r.trigger_type}</td><td className='px-3 py-2'><span className={`px-1.5 py-0.5 rounded border font-mono-tech text-[10px] font-bold ${stateBadgeClass(r.lifecycle_state)}`}>{r.lifecycle_state}</span></td><td className='px-3 py-2 space-y-1'><div className='font-semibold text-[var(--rs-text)]'>{r.name_vi}</div><div className='text-[11.5px] text-[var(--rs-text-muted)]'>{r.summary}</div>{r.runtime_status_note && <div className='text-[11px] text-amber-600 dark:text-amber-400'>Ghi chú sống: {r.runtime_status_note}</div>}</td></tr>))}</tbody>
            </table>
          </div>
        </section>
      )}
      {showGuards && (
        <section className='space-y-4'>
          <div className='grid grid-cols-1 md:grid-cols-3 gap-3'>{(data?.daemons ?? []).map((d) => (<div key={d.id} className='rounded-lg border border-[var(--rs-border)] bg-[var(--rs-canvas)] p-3 space-y-1'><div className='flex items-center justify-between gap-2'><span className='font-mono-tech text-[12px] font-bold text-[var(--rs-text)] truncate'><Activity className='w-3.5 h-3.5 inline mr-1 text-[var(--rs-accent)]' strokeWidth={1.75} />:{d.port} · {d.name}</span><span className={`px-1.5 py-0.5 rounded border font-mono-tech text-[10px] font-bold ${stateBadgeClass(d.status)}`}>{d.status}</span></div><p className='font-mono-tech text-[11px] text-[var(--rs-text-muted)] break-all'>{d.detail}</p></div>))}</div>
          <div className='space-y-2'>
            <div className='flex items-center gap-2 text-[12px] font-mono-tech uppercase tracking-[0.06em] text-[var(--rs-text-muted)]'><ShieldCheck className='w-3.5 h-3.5 text-[var(--rs-accent)]' strokeWidth={1.75} /><span>Chốt Chặn Tier-3 (b08_tier3_blocking_hooks · {data?.db_controls.blocking_hooks.length ?? 0} luật)</span></div>
            <div className='overflow-x-auto rounded-lg border border-[var(--rs-border)]'>
              <table className='w-full text-left text-[12.5px] min-w-[680px]'>
                <thead className='bg-[var(--rs-elevated)] text-[11px] font-mono-tech uppercase text-[var(--rs-text-muted)] border-b border-[var(--rs-border)]'><tr><th className='px-3 py-2'>Pattern</th><th className='px-3 py-2'>Phạm vi</th><th className='px-3 py-2'>Mục tiêu</th><th className='px-3 py-2'>Số lần chặn</th><th className='px-3 py-2'>Quy tắc đúng</th></tr></thead>
                <tbody className='divide-y divide-[var(--rs-border)] bg-[var(--rs-surface)]'>{(data?.db_controls.blocking_hooks ?? []).map((bh) => (<tr key={bh.hook_id} className='hover:bg-[var(--rs-hover)]'><td className='px-3 py-2 font-mono-tech font-bold text-[var(--rs-text)]'>{bh.pattern_id}</td><td className='px-3 py-2 font-mono-tech text-[11px]'>{bh.scope_zone_or_skill}</td><td className='px-3 py-2 font-mono-tech text-[11px]'>{bh.match_target}</td><td className='px-3 py-2 font-mono-tech font-tabular'>{bh.blocked_hits}</td><td className='px-3 py-2 text-[12px] text-[var(--rs-text-muted)]'>{bh.right_way_rule}</td></tr>))}</tbody>
              </table>
            </div>
          </div>
          <div className='space-y-2'>
            <div className='flex items-center gap-2 text-[12px] font-mono-tech uppercase tracking-[0.06em] text-[var(--rs-text-muted)]'><CheckCircle2 className='w-3.5 h-3.5 text-[var(--rs-accent)]' strokeWidth={1.75} /><span>10 Biên lai GP-07 gần nhất (Tổng sổ: {vTot?.total ?? data?.summary.verification_total ?? '—'} · PASS: {vTot?.pass_count ?? data?.summary.verification_pass_count ?? '—'})</span></div>
            <div className='overflow-x-auto rounded-lg border border-[var(--rs-border)]'>
              <table className='w-full text-left text-[12px] min-w-[680px]'>
                <thead className='bg-[var(--rs-elevated)] text-[11px] font-mono-tech uppercase text-[var(--rs-text-muted)] border-b border-[var(--rs-border)]'><tr><th className='px-3 py-2'>Biên lai</th><th className='px-3 py-2'>Work ID</th><th className='px-3 py-2'>Verifier AI</th><th className='px-3 py-2'>Kết quả</th><th className='px-3 py-2'>Thời gian UTC</th></tr></thead>
                <tbody className='divide-y divide-[var(--rs-border)] bg-[var(--rs-surface)]'>{(data?.db_controls.recent_verifications ?? []).map((v) => (<tr key={v.verification_id} className='hover:bg-[var(--rs-hover)]'><td className='px-3 py-2 font-mono-tech font-bold text-[var(--rs-text)]'>{v.verification_id}</td><td className='px-3 py-2 font-mono-tech text-[11px]'>{v.work_id}</td><td className='px-3 py-2 font-mono-tech'>{v.verifier_id}</td><td className='px-3 py-2'><span className={`px-1.5 py-0.5 rounded border font-mono-tech text-[10px] font-bold ${stateBadgeClass(v.verdict)}`}>{v.verdict}</span></td><td className='px-3 py-2 font-mono-tech text-[11px] text-[var(--rs-text-muted)]'>{v.created_at_utc}</td></tr>))}</tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
