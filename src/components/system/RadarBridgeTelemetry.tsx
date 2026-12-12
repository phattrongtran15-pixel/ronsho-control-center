import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ExternalLink,
  Film,
  Lock,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {
  fetchBridgePulse,
  fetchWireLog,
  postKillSwitch,
  type BridgePulseResponse,
  type WireLogEntry,
} from '../../adapters/bridgeOpsClient';
import { useControlCenter } from '../../state/ControlCenterContext';

export const RadarBridgeTelemetry: React.FC = () => {
  const { navigate } = useControlCenter();
  const [pulse, setPulse] = useState<BridgePulseResponse | null>(null);
  const [gatusEndpoints, setGatusEndpoints] = useState<Array<{ name: string; ok: boolean; latency?: string }>>([]);
  const [wireEntries, setWireEntries] = useState<WireLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [killBusy, setKillBusy] = useState(false);
  const [killConfirm, setKillConfirm] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [p, w, gRes] = await Promise.all([
        fetchBridgePulse(),
        fetchWireLog(20),
        fetch('/health/gatus-status', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      setPulse(p);
      setWireEntries(w.entries ?? []);
      if (gRes && Array.isArray(gRes.endpoints)) {
        setGatusEndpoints(
          gRes.endpoints.map((ep: Record<string, unknown>) => ({
            name: String(ep.name ?? ep.key ?? 'Endpoint'),
            ok: Boolean(ep.ok ?? ep.success ?? ep.status === 'UP'),
            latency: ep.latency_ms != null ? `${ep.latency_ms}ms` : undefined,
          }))
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleToggleKillSwitch = async () => {
    if (!pulse) return;
    const nextEnabled = !pulse.kill_switch.enabled;
    if (nextEnabled && !killConfirm) {
      setKillConfirm(true);
      return;
    }
    setKillBusy(true);
    setKillConfirm(false);
    try {
      const res = await postKillSwitch(
        nextEnabled,
        nextEnabled ? 'LOCKED_BY_RON_CONTROL_CENTER' : 'RESUMED_BY_RON_CONTROL_CENTER'
      );
      if (res.ok) {
        await loadAll();
      }
    } finally {
      setKillBusy(false);
    }
  };

  const dual = pulse?.latest_dual_probe;
  const oeeList = pulse?.multi_ai_oee_24h ?? [];
  const incidents = pulse?.recent_incidents ?? [];
  const isLocked = Boolean(pulse?.kill_switch?.enabled);

  return (
    <div className="space-y-4">
      {/* Row 1: Kill Switch + 4-Hop Dual Probe + Jump to Live Trace */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div
            className={`px-3 py-1.5 rounded-lg border text-[12px] font-bold inline-flex items-center gap-2 ${
              isLocked
                ? 'border-red-500/50 bg-red-500/15 text-red-400'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
            }`}
          >
            {isLocked ? <Lock className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
            <span>{isLocked ? 'AN TOÀN: ĐANG KHÓA (KILL SWITCH)' : 'AN TOÀN: MỞ'}</span>
          </div>

          {dual && (
            <div className="flex flex-wrap items-center gap-2 text-[11.5px] font-mono-tech text-[var(--text-secondary)]">
              <span className="px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                4-Hop: <strong className="text-emerald-400">{dual.diagnosis}</strong>
              </span>
              <span className="px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                Local :8001 <strong>{dual.local_ms}ms</strong>
              </span>
              <span className="px-2 py-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                Tailscale <strong>{dual.tailscale_ms}ms</strong>
              </span>
            </div>
          )}

          {pulse && (
            <span className="text-[11.5px] font-mono-tech text-[var(--text-muted)]">
              In-flight: {pulse.in_flight_count} · Stuck: {pulse.stuck_count} · Browser Tabs: {pulse.browser_tabs_active}
            </span>
          )}
        </div>

        {gatusEndpoints.length > 0 && (
          <div className="w-full flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-hairline)]">
            <span className="text-[10.5px] font-mono-tech uppercase text-[var(--text-muted)] font-bold">
              Gatus:
            </span>
            {gatusEndpoints.map((ep) => (
              <span
                key={ep.name}
                className={`px-2 py-0.5 rounded-full border font-mono-tech text-[10.5px] font-bold inline-flex items-center gap-1.5 ${
                  ep.ok
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                    : 'border-red-500/40 bg-red-500/10 text-red-400'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                {ep.name}
                {ep.latency ? ` (${ep.latency})` : ''}
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleToggleKillSwitch()}
            disabled={killBusy || !pulse}
            className={`h-8 px-3 rounded-lg text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
              isLocked
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : killConfirm
                  ? 'bg-red-600 text-white hover:bg-red-500'
                  : 'border border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>
              {isLocked
                ? 'Mở khóa hệ thống'
                : killConfirm
                  ? 'Xác nhận KHÓA ngay?'
                  : 'Khóa khẩn cấp (Kill Switch)'}
            </span>
          </button>

          {killConfirm && (
            <button
              type="button"
              onClick={() => setKillConfirm(false)}
              className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-muted)] cursor-pointer"
            >
              Hủy
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('M14_AGENT_LIVE_TRACE')}
            className="h-8 px-3 rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[var(--accent-kicker)] text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--accent-primary)]/20"
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Mở Agent Live Trace</span>
          </button>

          <button
            type="button"
            onClick={() => void loadAll()}
            disabled={loading}
            className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11.5px] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-[12px] text-red-400">
          Không đọc được dữ liệu Bridge Telemetry: {error}
        </div>
      )}

      {/* Row 2: OEE 24h + Black-Box Incident GIFs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-[13px] font-bold text-[var(--text-primary)]">
              <Radio className="w-4 h-4 text-[var(--accent-kicker)]" />
              <span>Hiệu suất OEE 24h theo nền tảng AI</span>
            </div>
            <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
              {oeeList.length} nguồn
            </span>
          </div>
          <div className="space-y-2.5 max-h-[240px] overflow-y-auto pr-1">
            {oeeList.length === 0 ? (
              <div className="text-[12px] text-[var(--text-muted)] py-4 text-center">
                Chưa có dữ liệu OEE 24h.
              </div>
            ) : (
              oeeList.map((row) => (
                <div
                  key={row.platform}
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2"
                >
                  <div className="flex items-center justify-between text-[12px] mb-1">
                    <span className="font-semibold text-[var(--text-primary)]">{row.platform}</span>
                    <span className="font-mono-tech text-[11.5px] text-emerald-400 font-bold">
                      {row.success_rate_pct}% · {row.ok_calls}/{row.total_calls} · {row.avg_ms}ms
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.min(100, Math.max(2, row.success_rate_pct))}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-[13px] font-bold text-[var(--text-primary)]">
              <Film className="w-4 h-4 text-amber-400" />
              <span>Hộp đen sự cố (Incident GIF / JPG)</span>
            </div>
            <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
              {incidents.length} bản ghi
            </span>
          </div>
          <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
            {incidents.length === 0 ? (
              <div className="text-[12px] text-[var(--text-muted)] py-4 text-center">
                Không có sự cố hộp đen gần đây.
              </div>
            ) : (
              incidents.slice(0, 8).map((inc) => (
                <a
                  key={inc.incident_id}
                  href={`/health/incidents/${encodeURIComponent(inc.filename)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] px-3 py-2 flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                      {inc.reason} · {inc.size_kb} KB
                    </div>
                    <div className="text-[11px] font-mono-tech text-[var(--text-muted)] truncate">
                      {inc.detail || inc.filename}
                    </div>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                </a>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Wire Log DLP (fixed-height scroll) */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2 text-[13px] font-bold text-[var(--text-primary)]">
            <Terminal className="w-4 h-4 text-sky-400" />
            <span>Wire Log DLP (20 lệnh Bridge gần nhất)</span>
          </div>
          <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
            {wireEntries.length} dòng
          </span>
        </div>
        <div className="max-h-[220px] overflow-y-auto rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          <table className="w-full text-left border-collapse text-[11.5px] font-mono-tech">
            <thead className="sticky top-0 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
              <tr>
                <th className="py-1.5 px-2.5">Giờ VN</th>
                <th className="py-1.5 px-2.5">Nguồn AI</th>
                <th className="py-1.5 px-2.5">Tool / Path</th>
                <th className="py-1.5 px-2.5">HTTP</th>
                <th className="py-1.5 px-2.5">Độ trễ</th>
                <th className="py-1.5 px-2.5">Tóm tắt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {wireEntries.map((e, idx) => (
                <tr key={`${e.ts_vn}-${idx}`} className="hover:bg-[var(--bg-hover)]">
                  <td className="py-1.5 px-2.5 whitespace-nowrap text-[var(--text-muted)]">{e.ts_vn}</td>
                  <td className="py-1.5 px-2.5 whitespace-nowrap text-[var(--text-primary)]">{e.client_platform}</td>
                  <td className="py-1.5 px-2.5 whitespace-nowrap text-sky-400">{e.tool_name || e.path}</td>
                  <td className="py-1.5 px-2.5 whitespace-nowrap">
                    <span className={e.http_status >= 400 ? 'text-red-400' : 'text-emerald-400'}>
                      {e.http_status}
                    </span>
                  </td>
                  <td className="py-1.5 px-2.5 whitespace-nowrap text-[var(--text-muted)]">{e.latency_ms}ms</td>
                  <td className="py-1.5 px-2.5 text-[var(--text-secondary)] truncate max-w-[360px]">
                    {e.action_summary || e.stage}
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
