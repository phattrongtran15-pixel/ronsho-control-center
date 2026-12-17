import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Cpu, Lock, RefreshCw, Unlock } from 'lucide-react';
import {
  fetchShiftBoard,
  postReleaseFileLock,
  type ShiftBoardResponse,
} from '../../adapters/bridgeOpsClient';
import { useControlCenter } from '../../state/ControlCenterContext';
import { RadarMcpFleetCard } from './RadarMcpFleetCard';

export const RadarSessionsLocksPanel: React.FC = () => {
  const { selectEntity, refreshSnapshot } = useControlCenter();
  const [board, setBoard] = useState<ShiftBoardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyLock, setBusyLock] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchShiftBoard();
      setBoard(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không đọc được /health/shift-board');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleReleaseLock = async (filePath: string, ownerChatId = '') => {
    if (!window.confirm(`Giải phóng khóa FCFS trên file:\n${filePath}?`)) return;
    setBusyLock(filePath);
    setNotice(null);
    try {
      const res = await postReleaseFileLock(filePath, ownerChatId);
      setNotice(res.ok ? `Đã giải phóng khóa: ${filePath}` : `Lỗi giải phóng khóa: ${res.detail}`);
      await Promise.all([loadData(), refreshSnapshot()]);
    } finally {
      setBusyLock(null);
    }
  };

  const activeLocks = board?.active_locks ?? [];

  const actorSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        actor: string;
        total: number;
        active: number;
        blocked: number;
        latestWorkId: string;
        latestTitle: string;
        chatBinding: string;
        ownerHealth: string;
        updatedVn: string;
      }
    >();
    for (const w of board?.work_items ?? []) {
      const actor = w.agent_id || 'UNASSIGNED';
      const cur = map.get(actor);
      const st = String(w.canonical_state || '').toUpperCase();
      const isAct = st === 'IN_PROCESS' || st === 'PENDING';
      const isBlk = st === 'BLOCKED' || w.fault_flag || w.is_stale;
      if (!cur) {
        map.set(actor, {
          actor,
          total: 1,
          active: isAct ? 1 : 0,
          blocked: isBlk ? 1 : 0,
          latestWorkId: w.work_id,
          latestTitle: w.title,
          chatBinding: w.chat_binding || '-',
          ownerHealth: w.owner_health || 'HEALTHY',
          updatedVn: w.updated_vn || '-',
        });
      } else {
        cur.total += 1;
        if (isAct) cur.active += 1;
        if (isBlk) cur.blocked += 1;
      }
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [board]);

  return (
    <div className="space-y-4">
      <RadarMcpFleetCard />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-[12px] text-[var(--text-secondary)]">
          Đồng bộ trực tiếp từ Bridge :8001 (<span className="font-mono-tech">/health/shift-board</span>) ·{' '}
          <strong className="text-[var(--text-primary)]">{actorSummaries.length} AI Actor</strong> ·{' '}
          <strong className="text-[var(--text-primary)]">{activeLocks.length} Khóa File FCFS</strong>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="h-7 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          <span>Làm mới</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-[12px] text-red-400">
          Lỗi tải Phiên AI &amp; Khóa File: {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-[12px] text-emerald-400">
          {notice}
        </div>
      )}

      {/* Active File Locks FCFS */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
        <div className="px-3.5 py-2 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div className="flex items-center gap-2 text-[12px] font-bold text-[var(--text-primary)]">
            <Lock className="w-3.5 h-3.5 text-[var(--accent-kicker)]" />
            <span>Sổ Khóa File Chống Ghi Đè FCFS (B03)</span>
          </div>
          <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
            {activeLocks.length} khóa đang giữ
          </span>
        </div>

        {activeLocks.length === 0 ? (
          <div className="px-4 py-5 text-center text-[12px] text-[var(--text-muted)]">
            Không có file nào đang bị khóa FCFS.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[11.5px]">
              <thead className="bg-[var(--bg-surface)] text-[10px] uppercase text-[var(--text-muted)] border-b border-[var(--border-hairline)]">
                <tr>
                  <th className="py-2 px-3">Đường dẫn File</th>
                  <th className="py-2 px-3">AI / Chat giữ khóa</th>
                  <th className="py-2 px-3">Work ID</th>
                  <th className="py-2 px-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {activeLocks.map((lk, idx) => (
                  <tr key={`${lk.file_path}-${idx}`} className="hover:bg-[var(--bg-hover)]">
                    <td className="py-2 px-3 font-mono-tech text-[11px] text-[var(--text-primary)] break-all">
                      {lk.file_path}
                    </td>
                    <td className="py-2 px-3 font-mono-tech text-[10.5px] text-[var(--text-secondary)]">
                      {lk.owner_actor_id || '-'} · {lk.owner_chat_id || '-'}
                    </td>
                    <td className="py-2 px-3 font-mono-tech text-[10.5px]">
                      {lk.work_id ? (
                        <button
                          type="button"
                          onClick={() => selectEntity({ type: 'WORK', id: lk.work_id! }, true)}
                          className="text-[var(--accent-kicker)] hover:underline cursor-pointer"
                        >
                          {lk.work_id.slice(0, 14)}…
                        </button>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        disabled={busyLock === lk.file_path}
                        onClick={() => void handleReleaseLock(lk.file_path, lk.owner_chat_id || '')}
                        className="px-2.5 py-1 rounded border border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Unlock className="w-3 h-3" />
                        <span>Giải phóng</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Multi-Surface AI Actors */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
        <div className="px-3.5 py-2 bg-[var(--bg-elevated)]/60 border-b border-[var(--border-hairline)] flex items-center justify-between">
          <div className="flex items-center gap-2 text-[12px] font-bold text-[var(--text-primary)]">
            <Cpu className="w-3.5 h-3.5 text-sky-400" />
            <span>Phiên AI Đa Bề Mặt &amp; Ca Đang Giữ</span>
          </div>
          <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
            Bấm dòng để mở Right Inspector
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[11.5px]">
            <thead className="bg-[var(--bg-surface)] text-[10px] uppercase text-[var(--text-muted)] border-b border-[var(--border-hairline)]">
              <tr>
                <th className="py-2 px-3">AI Actor</th>
                <th className="py-2 px-3">Chat Binding</th>
                <th className="py-2 px-3">Tổng / Chạy / Block</th>
                <th className="py-2 px-3">Tác vụ gần nhất</th>
                <th className="py-2 px-3">Sức khỏe Lease</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {actorSummaries.map((a) => (
                <tr
                  key={a.actor}
                  onClick={() => selectEntity({ type: 'WORK', id: a.latestWorkId }, true)}
                  className="hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  <td className="py-2 px-3 font-mono-tech font-bold text-[var(--text-primary)]">{a.actor}</td>
                  <td className="py-2 px-3 font-mono-tech text-[10.5px] text-[var(--text-muted)]">{a.chatBinding}</td>
                  <td className="py-2 px-3 font-mono-tech text-[11px]">
                    <span>{a.total}</span> · <span className="text-sky-400">{a.active}</span> ·{' '}
                    <span className={a.blocked > 0 ? 'text-red-400 font-bold' : 'text-[var(--text-muted)]'}>
                      {a.blocked}
                    </span>
                  </td>
                  <td className="py-2 px-3 max-w-[300px] truncate text-[var(--text-secondary)]">
                    {a.latestTitle}
                  </td>
                  <td className="py-2 px-3 font-mono-tech text-[10.5px]">
                    <span
                      className={`px-1.5 py-0.5 rounded border font-bold ${
                        a.ownerHealth === 'HEALTHY'
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
                          : 'bg-amber-500/15 text-amber-400 border-amber-500/35'
                      }`}
                    >
                      {a.ownerHealth}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
