import React, { useMemo, useState } from 'react';
import { AlertTriangle, Bot, Cpu, GitBranch, HeartPulse, Info, ShieldAlert } from 'lucide-react';
import { formatAgeVi, stateBadgeClass, stateLabelVi, type WorkerCenterPayload } from './automationTypes';
type WorkerFilter = 'ALL' | 'DAEMON_B06' | 'SUPERVISION_LEASE' | 'B10_SUPERVISOR';
interface WorkerCenterPanelProps { workerCenter?: WorkerCenterPayload | null; }
const KIND_LABEL: Record<string, string> = { DAEMON_B06: 'Daemon B06', SUPERVISION_LEASE: 'Phiên Lease', B10_SUPERVISOR: 'Luồng B10' };
export const WorkerCenterPanel: React.FC<WorkerCenterPanelProps> = ({ workerCenter }) => {
  const [kindFilter, setKindFilter] = useState<WorkerFilter>('ALL');
  const workers = workerCenter?.workers ?? [];
  const filtered = useMemo(() => (kindFilter === 'ALL' ? workers : workers.filter((w) => w.worker_kind === kindFilter)), [workers, kindFilter]);
  const st = workerCenter?.status ?? 'NO_DATA';
  const cnt = workerCenter?.counts;
  const fmtVal = (v: number | null | undefined): string => (st === 'QUERY_ERROR' ? 'LỖI' : st === 'NO_DATA' || v === null || v === undefined ? 'NO_DATA' : v.toLocaleString('vi-VN'));
  return (
    <section data-testid='sys08-worker-center' className='space-y-4'>
      <div className='flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--rs-border)] bg-[var(--rs-canvas)] px-3.5 py-2.5'>
        <div className='flex items-center gap-2 min-w-0'><Bot className='w-4 h-4 text-[var(--rs-accent)] shrink-0' strokeWidth={1.75} /><span className='text-[13px] font-semibold text-[var(--rs-text)] truncate'>Trung tâm Worker &amp; Tiến trình thực thi (B06 · B10 · Supervision)</span></div>
        <div className='flex flex-wrap items-center gap-2'><span className={`px-2 py-0.5 rounded border font-mono-tech text-[10.5px] font-semibold ${stateBadgeClass(st)}`}>{stateLabelVi(st)}</span>{workerCenter?.provenance?.authoritative_source && <span className='hidden md:inline font-mono-tech text-[10.5px] text-[var(--rs-text-muted)]'>{workerCenter.provenance.authoritative_source}</span>}</div>
      </div>
      {st === 'QUERY_ERROR' && <div className='rounded-lg border border-red-500/45 bg-red-500/10 px-3.5 py-2.5 text-[12.5px] text-red-600 dark:text-red-400 flex items-center gap-2'><ShieldAlert className='w-4 h-4 shrink-0' strokeWidth={1.75} /><span>Lỗi truy vấn Worker từ AIOS.db: {workerCenter?.query_error || 'QUERY_ERROR'} (cấm quy về 0 hoặc ONLINE).</span></div>}
      {st === 'NO_DATA' && <div className='rounded-lg border border-[var(--rs-border-strong)] bg-[var(--rs-elevated)] px-3.5 py-2.5 text-[12.5px] text-[var(--rs-text-secondary)] flex items-center gap-2'><Info className='w-4 h-4 shrink-0 text-[var(--rs-text-muted)]' strokeWidth={1.75} /><span>Chưa có dữ liệu Worker / Heartbeat trong AIOS.db (NO_DATA — không ép về 0 hoặc OK).</span></div>}
      <div className='grid grid-cols-2 lg:grid-cols-4 gap-2.5'>
        <div className='rounded-lg border border-[var(--rs-border)] bg-[var(--rs-canvas)] p-3'>
          <div className='flex items-center gap-1.5 text-[11px] text-[var(--rs-text-muted)]'><Bot className='w-3.5 h-3.5 shrink-0' strokeWidth={1.75} /><span className='truncate'>Worker đang theo dõi</span></div>
          <div className='mt-1 font-mono-tech text-[19px] font-bold text-[var(--rs-text)] font-tabular'>{cnt?.workers_ok != null && cnt?.workers_total != null ? `${cnt.workers_ok}/${cnt.workers_total}` : fmtVal(cnt?.workers_total)}</div>
          <div className='text-[11px] text-[var(--rs-text-muted)]'>{cnt?.workers_degraded ? `${cnt.workers_degraded} cần chú ý` : stateLabelVi(st)}</div>
        </div>
        <div className='rounded-lg border border-[var(--rs-border)] bg-[var(--rs-canvas)] p-3'>
          <div className='flex items-center gap-1.5 text-[11px] text-[var(--rs-text-muted)]'><HeartPulse className='w-3.5 h-3.5 shrink-0' strokeWidth={1.75} /><span className='truncate'>Nhịp tim Daemon (B06)</span></div>
          <div className='mt-1 font-mono-tech text-[19px] font-bold text-[var(--rs-text)] font-tabular'>{fmtVal(cnt?.heartbeats_total)}</div>
          <div className='text-[11px] text-[var(--rs-text-muted)] truncate'>{cnt?.active_leases != null ? `${cnt.active_leases} lease sống · ${cnt.stale_reclaimable ?? 0} quá hạn` : 'b06_daemon_heartbeats'}</div>
        </div>
        <div className='rounded-lg border border-[var(--rs-border)] bg-[var(--rs-canvas)] p-3'>
          <div className='flex items-center gap-1.5 text-[11px] text-[var(--rs-text-muted)]'><Cpu className='w-3.5 h-3.5 shrink-0' strokeWidth={1.75} /><span className='truncate'>Luồng bền vững (B10)</span></div>
          <div className='mt-1 font-mono-tech text-[19px] font-bold text-[var(--rs-text)] font-tabular'>{fmtVal(cnt?.durable_flows_total)}</div>
          <div className='text-[11px] text-[var(--rs-text-muted)] truncate'>{cnt?.worktree_slots_total != null ? `${cnt.worktree_slots_total} khe Worktree cô lập` : 'b10_durable_flows'}</div>
        </div>
        <div className='rounded-lg border border-[var(--rs-border)] bg-[var(--rs-canvas)] p-3'>
          <div className='flex items-center gap-1.5 text-[11px] text-[var(--rs-text-muted)]'><AlertTriangle className='w-3.5 h-3.5 shrink-0' strokeWidth={1.75} /><span className='truncate'>Hàng đợi lỗi (DLQ)</span></div>
          <div className={`mt-1 font-mono-tech text-[19px] font-bold font-tabular ${(cnt?.dlq_open ?? 0) > 0 ? 'text-red-500' : 'text-[var(--rs-text)]'}`}>{fmtVal(cnt?.dlq_open)}</div>
          <div className='text-[11px] text-[var(--rs-text-muted)]'>b10_dlq_queue đang mở</div>
        </div>
      </div>
      <div className='flex flex-wrap items-center gap-1.5'>
        {([['ALL', `Tất cả (${workers.length})`], ['DAEMON_B06', 'Daemon B06'], ['SUPERVISION_LEASE', 'Phiên Lease'], ['B10_SUPERVISOR', 'Luồng B10']] as [WorkerFilter, string][]).map(([id, label]) => (
          <button key={id} type='button' onClick={() => setKindFilter(id)} className={`h-7 px-2.5 rounded-md text-[11.5px] font-medium border cursor-pointer whitespace-nowrap ${kindFilter === id ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)] font-semibold' : 'bg-[var(--rs-canvas)] text-[var(--rs-text-secondary)] border-[var(--rs-border)] hover:text-[var(--rs-text)]'}`}>{label}</button>
        ))}
      </div>
      <div className='overflow-x-auto rounded-lg border border-[var(--rs-border)]'>
        <table className='w-full text-left text-[12px] min-w-[780px]'>
          <thead className='bg-[var(--rs-elevated)] text-[10.5px] font-mono-tech uppercase text-[var(--rs-text-muted)] border-b border-[var(--rs-border)]'>
            <tr><th className='px-3 py-2'>Worker ID</th><th className='px-3 py-2'>Loại</th><th className='px-3 py-2'>Trạng thái</th><th className='px-3 py-2'>Nhịp tim cuối</th><th className='px-3 py-2'>Work ID đang giữ</th><th className='px-3 py-2'>Lỗi / Cảnh báo</th><th className='px-3 py-2'>Bằng chứng thực thi</th></tr>
          </thead>
          <tbody className='divide-y divide-[var(--rs-border)] bg-[var(--rs-surface)]'>
            {filtered.length === 0 ? <tr><td colSpan={7} className='px-3 py-6 text-center text-[var(--rs-text-muted)]'>Không có bản ghi Worker khớp bộ lọc hiện tại.</td></tr> : filtered.map((w, idx) => (
              <tr key={`${w.worker_id}-${w.work_id}-${idx}`} className='hover:bg-[var(--rs-hover)]'>
                <td className='px-3 py-2 font-mono-tech font-semibold text-[var(--rs-text)] whitespace-nowrap'>{w.worker_id}</td>
                <td className='px-3 py-2 text-[var(--rs-text-secondary)] whitespace-nowrap'>{KIND_LABEL[w.worker_kind] ?? w.worker_kind}</td>
                <td className='px-3 py-2 whitespace-nowrap'><span className={`px-1.5 py-0.5 rounded border font-mono-tech text-[10px] font-bold ${stateBadgeClass(w.status)}`}>{w.status}</span></td>
                <td className='px-3 py-2 font-mono-tech text-[11px] text-[var(--rs-text-secondary)] whitespace-nowrap font-tabular'><div>{formatAgeVi(w.heartbeat_age_sec)}</div><div className='text-[10px] text-[var(--rs-text-muted)]'>{w.heartbeat_utc ? w.heartbeat_utc.slice(0, 19).replace('T', ' ') : '—'}</div></td>
                <td className='px-3 py-2 font-mono-tech text-[11px] text-[var(--accent-kicker)] whitespace-nowrap'>{w.work_id ? w.work_id.slice(0, 22) : '—'}</td>
                <td className='px-3 py-2 text-[11.5px] text-amber-600 dark:text-amber-400 max-w-[200px] truncate' title={w.error_detail || ''}>{w.error_detail || 'Không có lỗi'}</td>
                <td className='px-3 py-2 font-mono-tech text-[11px] text-[var(--rs-text-muted)] max-w-[260px] truncate' title={w.evidence}>{w.evidence}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(workerCenter?.worktree_slots?.length ?? 0) > 0 && (
        <div className='rounded-lg border border-[var(--rs-border)] bg-[var(--rs-canvas)] p-3 space-y-2'>
          <div className='flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--rs-text-secondary)]'><GitBranch className='w-3.5 h-3.5 text-[var(--rs-accent)]' strokeWidth={1.75} /><span>Khe Worktree Cô Lập (b06_worktree_pool · {workerCenter?.worktree_slots.length} khe)</span></div>
          <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2'>{(workerCenter?.worktree_slots ?? []).map((slot) => (<div key={slot.slot_id} className='rounded border border-[var(--rs-border)] bg-[var(--rs-surface)] px-2.5 py-2 text-[11px]'><div className='flex items-center justify-between gap-1 font-mono-tech'><span className='font-bold text-[var(--rs-text)]'>{slot.slot_id}</span><span className={`px-1.5 py-0.5 rounded border text-[9.5px] font-bold ${stateBadgeClass(slot.slot_state === 'WARM_IDLE' ? 'OK' : 'DEGRADED')}`}>{slot.slot_state}</span></div><div className='mt-1 font-mono-tech text-[10px] text-[var(--rs-text-muted)] truncate'>{slot.holder_actor_id || 'Chưa cấp phát'} · {slot.work_id ? slot.work_id.slice(0, 14) : 'Trống'}</div></div>))}</div>
        </div>
      )}
    </section>
  );
};
