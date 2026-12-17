import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  GitBranch,
  Layers,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  fetchBridgeSyncStatus,
  fetchMcpFleetRadar,
  type BridgeSyncStatusResponse,
  type McpFleetRadarResponse,
} from '../../adapters/bridgeOpsClient';
import { useControlCenter } from '../../state/ControlCenterContext';

function pressureMeta(level?: string): { label: string; toneClass: string; borderClass: string } {
  const up = String(level || 'LOW').toUpperCase();
  if (up === 'HIGH') {
    return {
      label: 'CAO (Cần theo dõi)',
      toneClass: 'text-[var(--data-coral)]',
      borderClass: 'border-[var(--data-coral)]/50 bg-[var(--data-coral)]/8',
    };
  }
  if (up === 'MODERATE') {
    return {
      label: 'TRUNG BÌNH',
      toneClass: 'text-amber-400',
      borderClass: 'border-amber-500/45 bg-amber-500/8',
    };
  }
  return {
    label: 'ỔN ĐỊNH (THẤP)',
    toneClass: 'text-emerald-400',
    borderClass: 'border-emerald-500/45 bg-emerald-500/8',
  };
}

function fmtTimeShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    hour12: false,
  }).format(d);
}

export const RadarMcpFleetCard: React.FC = () => {
  const { selectEntity, navigate } = useControlCenter();
  const [fleet, setFleet] = useState<McpFleetRadarResponse | null>(null);
  const [syncInfo, setSyncInfo] = useState<BridgeSyncStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFleet = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [fl, sy] = await Promise.all([
        fetchMcpFleetRadar(),
        fetchBridgeSyncStatus().catch(() => null),
      ]);
      setFleet(fl);
      setSyncInfo(sy);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Chưa kết nối được cổng /a2a/bridge/fleet_radar');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFleet();
  }, [loadFleet]);

  const cap = fleet?.capacity;
  const pMeta = pressureMeta(cap?.pressure_level);
  const safeReload = cap?.safe_to_reload_bridge ?? true;
  const sessions = fleet?.active_sessions ?? [];
  const worktrees = fleet?.worktree_pool ?? [];
  const blocking = fleet?.blocking_items ?? [];
  const lastReceipt = syncInfo?.last_receipt;

  return (
    <div
      data-testid="sys05-mcp-fleet-radar"
      className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] overflow-hidden"
    >
      <div className="px-3 sm:px-3.5 py-2.5 bg-[var(--bg-elevated)]/65 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Radio className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-[12px] font-bold text-[var(--text-primary)]">
              Radar Cầu nối MCP Đa phiên (B02 · B06)
            </span>
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-500/35 font-mono-tech text-[9.5px] font-bold text-emerald-400">
              {fleet?.schema || 'RON_MCP_FLEET_RADAR_V1'}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--text-muted)] truncate">
            Nguồn: <span className="font-mono-tech">/a2a/bridge/fleet_radar</span> · Cập nhật:{' '}
            {fmtTimeShort(fleet?.generated_at_utc)}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-compact-touch="true"
            onClick={() => {
              try {
                sessionStorage.setItem('ronsho_arch_initial_tab', 'MCP_BRIDGE');
              } catch {
                // ignore
              }
              navigate('M08_ARCHITECTURE');
            }}
            className="h-7 px-2.5 rounded-md border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/10 text-[var(--accent-kicker)] hover:bg-[var(--accent-primary)]/20 text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <span>Hồ sơ SYS-07</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
          <button
            type="button"
            data-compact-touch="true"
            onClick={() => void loadFleet()}
            disabled={loading}
            className="h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>Quét lại</span>
          </button>
        </div>
      </div>

      <div className="p-3 space-y-3">
        {error && (
          <div className="rounded-lg border border-amber-500/45 bg-amber-500/10 px-3 py-2 text-[11.5px] text-amber-300">
            <strong>Trạng thái kết nối:</strong> {error}.
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          <div className={`rounded-lg border px-2.5 py-2 ${pMeta.borderClass}`}>
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Áp lực tải MCP:
            </div>
            <div className={`mt-0.5 text-[12.5px] font-bold font-mono-tech ${pMeta.toneClass}`}>
              {pMeta.label}
            </div>
            <div className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
              Đọc tối đa: {cap?.safe_concurrent_read_sessions ?? 25} · Ghi:{' '}
              {cap?.safe_concurrent_isolated_write_sessions ?? 6}
            </div>
          </div>

          <div className="rounded-lg border border-sky-500/45 bg-sky-500/8 px-2.5 py-2">
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Phiên MCP sống:
            </div>
            <div className="mt-0.5 text-[13.5px] font-bold font-mono-tech text-sky-400 tabular-nums">
              {fleet?.active_sessions_count ?? 0} phiên
            </div>
            <div className="mt-0.5 text-[10px] text-[var(--text-secondary)]">
              Đang gọi lệnh: {fleet?.inflight_count ?? 0} · Khóa tệp: {fleet?.active_locks_count ?? 0}
            </div>
          </div>

          <div
            className={`rounded-lg border px-2.5 py-2 ${
              safeReload
                ? 'border-emerald-500/45 bg-emerald-500/8'
                : 'border-[var(--data-coral)]/50 bg-[var(--data-coral)]/10'
            }`}
          >
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Khiên Reload 409:
            </div>
            <div
              className={`mt-0.5 text-[12px] font-bold font-mono-tech inline-flex items-center gap-1 ${
                safeReload ? 'text-emerald-400' : 'text-[var(--data-coral)]'
              }`}
            >
              {safeReload ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
              <span>{safeReload ? 'AN TOÀN RELOAD' : `ĐANG CHẶN (${blocking.length})`}</span>
            </div>
            <div className="mt-0.5 text-[10px] text-[var(--text-secondary)] truncate">
              {safeReload ? 'Không có phiên đang ghi đè' : 'Chặn khởi động lại tránh rớt AI'}
            </div>
          </div>

          <div className="rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/8 px-2.5 py-2">
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Không gian &amp; Git:
            </div>
            <div className="mt-0.5 text-[12px] font-bold font-mono-tech text-[var(--accent-kicker)] inline-flex items-center gap-1 truncate">
              <GitBranch className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {fleet?.host_workspace?.git_branch || 'master'} · {fleet?.host_workspace?.git_head || '—'}
              </span>
            </div>
            <div className="mt-0.5 text-[10px] font-mono-tech text-[var(--text-secondary)] truncate">
              {fleet?.host_workspace?.workspace_id || 'WS-SYSTEM_AIOS'}
            </div>
          </div>
        </div>

        {blocking.length > 0 && (
          <div className="rounded-lg border border-[var(--data-coral)]/45 bg-[var(--data-coral)]/10 px-3 py-2 space-y-1 text-[11.5px]">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--data-coral)]">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Phiên đang chặn khởi động lại Bridge (HTTP 409):</span>
            </div>
            {blocking.slice(0, 5).map((b, i) => (
              <div key={`${b.kind}-${i}`} className="font-mono-tech text-[10.5px] text-[var(--text-primary)] truncate">
                • [{b.kind}] {b.actor || 'AI'} · {b.path || b.tool || b.work_id || 'Đang thực thi'}
              </div>
            ))}
          </div>
        )}

        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden">
          <div className="px-3 py-1.5 bg-[var(--bg-elevated)]/50 border-b border-[var(--border-hairline)] flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[var(--text-primary)]">
              Đội hình Phiên MCP Đang Kết nối ({sessions.length})
            </span>
            <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
              Chạm dòng để xem Work
            </span>
          </div>

          {sessions.length === 0 ? (
            <div className="px-3 py-4 text-center text-[11.5px] text-[var(--text-muted)]">
              Chưa ghi nhận phiên MCP nào đang mở trong khung TTL hiện tại.
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)]">
              {sessions.map((s) => (
                <div
                  key={s.session_key}
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    if (s.work_id) selectEntity({ type: 'WORK', id: s.work_id }, true);
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && s.work_id) {
                      e.preventDefault();
                      selectEntity({ type: 'WORK', id: s.work_id }, true);
                    }
                  }}
                  className="px-3 py-2 hover:bg-[var(--bg-hover)] cursor-pointer transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap text-[10.5px]">
                      <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 font-mono-tech font-bold text-sky-300">
                        {s.platform || 'MCP'}
                      </span>
                      <span className="font-mono-tech font-semibold text-[var(--text-primary)]">
                        {s.actor_id}
                      </span>
                      {s.chat_instance_id && (
                        <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                          {s.chat_instance_id}
                        </span>
                      )}
                    </div>
                    <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                      {s.git_branch || 'master'}@{s.git_head || '—'} · {fmtTimeShort(s.heartbeat_at_utc)}
                    </span>
                  </div>

                  <div className="text-[12px] font-medium text-[var(--text-primary)] line-clamp-1">
                    <span className="text-[var(--text-muted)] font-normal">Chủ đề: </span>
                    {s.chat_name || s.demand_summary || s.session_key}
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap text-[10.5px] font-mono-tech text-[var(--text-secondary)]">
                    <span className="truncate">
                      Mã việc:{' '}
                      <strong className="text-[var(--accent-kicker)]">
                        {s.work_id ? `${s.work_id.slice(0, 14)}…` : 'CHƯA GẮN'}
                      </strong>
                    </span>
                    <span className="truncate text-[var(--text-muted)]">
                      Phạm vi:{' '}
                      {s.scope_paths && s.scope_paths.length > 0
                        ? s.scope_paths.slice(0, 2).join(', ')
                        : 'Chỉ đọc / Toàn kho'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 text-[11px]">
          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-violet-400" />
                <span>Bể Worktree B06 ({worktrees.length} khe):</span>
              </span>
              <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                SQLite WAL · Khóa Git tuần tự
              </span>
            </div>
            {worktrees.length === 0 ? (
              <div className="text-[10.5px] text-[var(--text-muted)]">
                Đang chạy trên kho gốc dùng chung (chưa cấp phát khe phụ).
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5">
                {worktrees.map((wt) => {
                  const busy = !['IDLE', 'FREE'].includes(String(wt.status || '').toUpperCase());
                  return (
                    <div
                      key={wt.slot_id}
                      className={`px-2 py-1 rounded border font-mono-tech text-[10px] flex items-center justify-between gap-1 ${
                        busy
                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <span className="font-bold">{wt.slot_id}</span>
                      <span className="truncate">{wt.status || 'FREE'}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 space-y-1">
            <div className="font-semibold text-[var(--text-primary)]">
              Biên lai Đồng bộ Bridge :8001 gần nhất:
            </div>
            {lastReceipt ? (
              <div className="space-y-0.5 text-[10.5px] text-[var(--text-secondary)]">
                <div>
                  Trạng thái:{' '}
                  <strong className="text-emerald-400 font-mono-tech">{lastReceipt.status}</strong> · Lúc:{' '}
                  <span className="font-mono-tech">{fmtTimeShort(lastReceipt.deployed_at_utc)}</span>
                </div>
                <div className="truncate">
                  Số tệp: <strong className="text-[var(--text-primary)]">{lastReceipt.files_count ?? 0}</strong> · Yêu cầu:{' '}
                  <span className="font-mono-tech">{lastReceipt.requested_by || '—'}</span>
                </div>
                {lastReceipt.gp07_proofs && lastReceipt.gp07_proofs.length > 0 && (
                  <div className="font-mono-tech text-[10px] text-sky-400 truncate">
                    GP-07: {lastReceipt.gp07_proofs.map((p) => p.verification_id).join(', ')}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-[10.5px] text-[var(--text-muted)]">
                Cổng bảo vệ: <span className="font-mono-tech">{syncInfo?.gate || 'GP07_FAIL_CLOSED'}</span> · Dịch vụ:{' '}
                <span className="font-mono-tech">{syncInfo?.service || 'RON-AIOS-Bridge-8001'}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
