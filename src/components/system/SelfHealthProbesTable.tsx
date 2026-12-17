import React from 'react';
import { AlertTriangle, Eye, RotateCcw } from 'lucide-react';
import type { AISession, FileLockRecord, InspectorSelection, RuntimeIncident, RuntimeService } from '../../types/controlCenter';
import type { A2AAgentCard, A2ADlqItem } from '../../types/a2a';
import type { ButtonHealthProbeResult, SelfHealthDiagnosticReport } from '../../adapters/aiosAdapter';

export const SelfHealthProbesTable: React.FC<{
  report: SelfHealthDiagnosticReport;
  probes: ButtonHealthProbeResult[];
}> = ({ report, probes }) => {
  const realCount = report.real_sample_count ?? 0;
  const mockCount = report.mock_simulated_count ?? 0;
  return (
    <div className="space-y-3" data-testid="m16-probes-separation-panel">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <div className="p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          <div className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">1. Kết nối (Connectivity)</div>
          <div className="font-mono-tech text-[12.5px] font-bold text-[var(--text-primary)] mt-0.5" data-testid="m16-axis-connectivity">
            {report.connectivity_state ?? (report.bridge_reachable ? 'ONLINE' : 'OFFLINE')}
          </div>
        </div>
        <div className="p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          <div className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">2. Quyền hạn (Permission)</div>
          <div className="font-mono-tech text-[12.5px] font-bold text-[var(--text-primary)] mt-0.5" data-testid="m16-axis-permission">
            {report.permission_state ?? 'READ_ONLY_GUARDED'}
          </div>
        </div>
        <div className="p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          <div className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">3. Kết quả thật (Outcome)</div>
          <div className="font-mono-tech text-[12.5px] font-bold text-[var(--accent-kicker)] mt-0.5" data-testid="m16-axis-outcome">
            {report.overall_state === 'NO_DATA'
              ? 'NO_DATA · —'
              : `${report.outcome_state ?? report.overall_state} (${report.healthy_count}/${realCount})`}
          </div>
        </div>
        <div className="p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          <div className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">Mẫu mô phỏng (Tách riêng)</div>
          <div className="font-mono-tech text-[12.5px] font-bold text-[var(--text-secondary)] mt-0.5" data-testid="m16-mock-count">
            {mockCount} MOCK_SIMULATED (0 cộng gộp)
          </div>
        </div>
      </div>

      <div className="h-[350px] overflow-auto pr-1 border border-[var(--border-hairline)]">
        <table className="w-full text-left border-collapse text-[12px]">
          <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] border-b border-[var(--border-hairline)] text-[10.5px] text-[var(--text-muted)] uppercase">
            <tr>
              <th className="py-2 px-2.5">Hành động</th>
              <th className="py-2 px-2.5">Kết nối</th>
              <th className="py-2 px-2.5">Quyền</th>
              <th className="py-2 px-2.5">Kết quả</th>
              <th className="py-2 px-2.5">Độ trễ</th>
              <th className="py-2 px-2.5">Chi tiết</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {probes.map((p) => {
              const isMock = p.health === 'MOCK_SIMULATED' || p.truth_state === 'MOCK';
              const connLabel = isMock ? 'SIMULATED' : report.bridge_reachable ? 'ONLINE' : 'OFFLINE';
              const permLabel = !p.writable_now
                ? 'READ_ONLY_LOCKED'
                : p.authority_level === 'SOVEREIGN_APPROVAL_REQUIRED'
                  ? 'RON_T4_ONLY'
                  : p.authority_level;
              const toneClass =
                p.health === 'HEALTHY'
                  ? 'text-[var(--status-ok)] font-semibold'
                  : isMock
                    ? 'text-[var(--text-muted)] font-semibold'
                    : p.health === 'DEGRADED'
                      ? 'text-[var(--status-warn)] font-semibold'
                      : 'text-[var(--status-danger)] font-semibold';
              return (
                <tr key={p.action_id} className="hover:bg-[var(--bg-hover)]">
                  <td className="py-2 px-2.5 font-medium text-[var(--text-primary)]">
                    <div>{p.button_label}</div>
                    <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">{p.method} {p.endpoint}</div>
                  </td>
                  <td className="py-2 px-2.5 font-mono-tech text-[11px] text-[var(--text-secondary)]">{connLabel}</td>
                  <td className="py-2 px-2.5 font-mono-tech text-[11px] text-[var(--text-secondary)]">{permLabel}</td>
                  <td className="py-2 px-2.5 font-mono-tech text-[11px]"><span className={toneClass}>{p.health}</span></td>
                  <td className="py-2 px-2.5 font-mono-tech text-[11px] tabular-nums">{!isMock && p.latency_ms != null ? `${p.latency_ms}ms` : '—'}</td>
                  <td className="py-2 px-2.5 text-[var(--text-secondary)] max-w-[260px] truncate">{p.detail_vi}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const SelfHealthHotspotsList: React.FC<{
  openIncidents: RuntimeIncident[];
  degradedServices: RuntimeService[];
  dlqItems: A2ADlqItem[];
  brokenProbes: ButtonHealthProbeResult[];
  degradedSessions: AISession[];
  conflictLocks: FileLockRecord[];
  onSelect: (sel: InspectorSelection) => void;
  onRetryDlq: (id: string) => void;
}> = ({ openIncidents, degradedServices, dlqItems, brokenProbes, degradedSessions, conflictLocks, onSelect, onRetryDlq }) => (
  <div className="space-y-2">
    {openIncidents.map((inc) => (
      <div key={inc.id} className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2"><AlertTriangle className="w-3.5 h-3.5 text-[var(--status-danger)]" /><span className="font-mono-tech text-[10.5px] font-bold text-[var(--status-danger)]">INCIDENT · {inc.severity}</span><span className="text-[12.5px] font-semibold text-[var(--text-primary)] truncate">{inc.title}</span></div>
          <div className="text-[11.5px] text-[var(--text-secondary)] truncate">{inc.rootCause}</div>
        </div>
        <button type="button" onClick={() => onSelect({ type: 'INCIDENT', id: inc.id })} className="h-7 px-2.5 border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer"><Eye className="w-3.5 h-3.5" /><span>Xem</span></button>
      </div>
    ))}
    {degradedServices.map((svc) => (
      <div key={svc.id} className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2"><AlertTriangle className="w-3.5 h-3.5 text-[var(--status-warn)]" /><span className="font-mono-tech text-[10.5px] font-bold text-[var(--status-warn)]">PORT :{svc.port} · {svc.semanticStatus}</span><span className="text-[12.5px] font-semibold text-[var(--text-primary)] truncate">{svc.name}</span></div>
          <div className="text-[11.5px] text-[var(--text-secondary)] truncate">{svc.notes || svc.localProbe}</div>
        </div>
        <button type="button" onClick={() => onSelect({ type: 'SERVICE', id: svc.id })} className="h-7 px-2.5 border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[11px] inline-flex items-center gap-1 shrink-0 cursor-pointer"><Eye className="w-3.5 h-3.5" /><span>Xem</span></button>
      </div>
    ))}
    {dlqItems.map((item) => (
      <div key={item.dlq_id} className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2"><AlertTriangle className="w-3.5 h-3.5 text-[var(--status-danger)]" /><span className="font-mono-tech text-[10.5px] font-bold text-[var(--status-danger)]">A2A DLQ · {item.dlq_id}</span></div>
          <div className="text-[11.5px] text-[var(--text-secondary)] truncate">{item.reason}</div>
        </div>
        <button type="button" onClick={() => onRetryDlq(item.dlq_id)} className="h-7 px-2.5 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"><RotateCcw className="w-3 h-3" /><span>Giao lại</span></button>
      </div>
    ))}
    {brokenProbes.map((p) => (
      <div key={p.action_id} className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0"><span className="font-mono-tech text-[10.5px] font-bold text-[var(--status-danger)] mr-2">5-TRỤ · {p.health}</span><span className="text-[12.5px] font-semibold text-[var(--text-primary)]">{p.button_label}</span><div className="text-[11.5px] text-[var(--text-secondary)] truncate">{p.detail_vi}</div></div>
        <span className="font-mono-tech text-[11px] text-[var(--text-muted)] shrink-0">{p.latency_ms != null ? `${p.latency_ms}ms` : '—'}</span>
      </div>
    ))}
    {degradedSessions.map((s) => (
      <div key={s.id} className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0"><span className="font-mono-tech text-[10.5px] font-bold text-[var(--status-warn)] mr-2">SESSION · {s.status}</span><span className="text-[12.5px] font-semibold text-[var(--text-primary)]">{s.aiHome} · {s.actorId}</span></div>
        <button type="button" onClick={() => onSelect({ type: 'SESSION', id: s.id })} className="h-7 px-2.5 border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[11px] cursor-pointer">Xem</button>
      </div>
    ))}
    {conflictLocks.map((l) => (
      <div key={l.id} className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0"><span className="font-mono-tech text-[10.5px] font-bold text-[var(--status-danger)] mr-2">LOCK CONFLICT</span><span className="text-[12.5px] font-semibold text-[var(--text-primary)]">{l.actorId} → {l.scopePath}</span></div>
        <button type="button" onClick={() => onSelect({ type: 'LOCK', id: l.id })} className="h-7 px-2.5 border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[11px] cursor-pointer">Xem</button>
      </div>
    ))}
  </div>
);

export const SelfHealthA2aIncidentsPane: React.FC<{
  agents: A2AAgentCard[];
  incidents: RuntimeIncident[];
  onInspectIncident: (id: string) => void;
}> = ({ agents, incidents, onInspectIncident }) => (
  <div className="h-[400px] overflow-auto pr-1 space-y-3">
    <div className="text-[11.5px] font-semibold text-[var(--text-secondary)]">Danh bạ A2A Agent Cards ({agents.length})</div>
    <table className="w-full text-left border-collapse text-[12px]">
      <tbody className="divide-y divide-[var(--border-hairline)]">
        {agents.map((ag) => (
          <tr key={ag.actor_id} className="hover:bg-[var(--bg-hover)]">
            <td className="py-1.5 pr-3 font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)]">{ag.actor_id}</td>
            <td className="py-1.5 pr-3 font-medium text-[var(--text-primary)]">{ag.display_name}</td>
            <td className="py-1.5 pr-3 text-[var(--text-secondary)]">{ag.roles.join(', ')}</td>
            <td className="py-1.5 font-mono-tech text-[11px] text-[var(--status-ok)]">{ag.enabled !== false ? 'ENABLED' : 'PAUSED'}</td>
          </tr>
        ))}
      </tbody>
    </table>
    {incidents.length > 0 && (
      <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1">
        {incidents.map((inc) => (
          <div key={inc.id} onClick={() => onInspectIncident(inc.id)} className="py-1.5 px-2 hover:bg-[var(--bg-hover)] cursor-pointer flex justify-between text-[12px]">
            <span className="font-medium text-[var(--text-primary)]">{inc.id} · {inc.title}</span>
            <span className="font-mono-tech text-[11px] text-[var(--status-danger)]">{inc.severity} · {inc.status}</span>
          </div>
        ))}
      </div>
    )}
  </div>
);
