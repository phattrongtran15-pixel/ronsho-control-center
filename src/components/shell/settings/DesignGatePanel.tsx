import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { PANEL_PRIMARY_BUTTON_CLASS, PanelNotice, SettingsPanelFrame, type PanelTone } from './SettingsPanelFrame';
import { isUpstreamDown, workspaceFetch, type DesignGateResponse, type DesignGateResult } from './workspaceLocalApi';

function resultFrom(payload: DesignGateResponse | DesignGateResult): DesignGateResult | null {
  if ('gate_result' in payload && payload.gate_result) return payload.gate_result;
  if ('checked_files' in payload) return payload;
  return null;
}

export function DesignGatePanel() {
  const [gate, setGate] = useState<DesignGateResult | null>(null);
  const [contractPath, setContractPath] = useState('');
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await workspaceFetch<DesignGateResponse>('/api/v1/workspace/design-gate', { timeoutMs: 15000 });
      setGate(resultFrom(data));
      setContractPath(data.contract_path || '');
    } catch (err) {
      setGate(null);
      setError(isUpstreamDown(err) ? 'Workspace :8791 chưa chạy — không đọc được cổng thiết kế.' : String((err as Error).message));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async () => {
    setRunning(true);
    setError('');
    try {
      const data = await workspaceFetch<DesignGateResponse | DesignGateResult>('/api/v1/workspace/design-gate/run', {
        method: 'POST',
        body: {},
        timeoutMs: 60000,
      });
      setGate(resultFrom(data));
    } catch (err) {
      setError(String((err as Error).message));
    } finally {
      setRunning(false);
    }
  };

  const tone: PanelTone = error ? 'alert' : gate ? (gate.passed ? 'live' : 'warn') : 'idle';
  const label = error ? 'OFFLINE' : gate ? (gate.passed ? 'PASS' : `${gate.violations_count} LỖI`) : 'CHECKING';

  return (
    <SettingsPanelFrame
      testId="settings-panel-design-gate"
      title="Cổng thiết kế (Design Gate)"
      subtitle="Quét DESIGN_CONTRACT của Workspace: cấm màu cứng, chữ zinc tối, viền trắng mờ."
      icon={<ShieldCheck className="w-4 h-4" />}
      tone={tone}
      statusLabel={label}
      loading={loading}
      onRefresh={() => void load()}
    >
      {error && <PanelNotice text={error} tone="alert" />}
      {gate && (
        <div className="grid grid-cols-3 gap-2" data-testid="settings-panel-design-gate-metrics">
          {[
            { k: 'Tệp đã quét', v: String(gate.checked_files) },
            { k: 'Vi phạm', v: String(gate.violations_count) },
            { k: 'Bộ máy', v: gate.engine || '—' },
          ].map((cell) => (
            <div key={cell.k} className="px-2 py-1.5 border border-[var(--border-hairline)] min-w-0">
              <p className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)] truncate">{cell.k}</p>
              <p className="text-[13px] font-bold text-[var(--text-primary)] truncate">{cell.v}</p>
            </div>
          ))}
        </div>
      )}
      {gate && (gate.violations ?? []).length > 0 && (
        <ul className="space-y-1 max-h-32 overflow-y-auto">
          {(gate.violations ?? []).slice(0, 20).map((v, i) => (
            <li key={`${v.file}-${v.line}-${i}`} className="font-mono-tech text-[10.5px] text-[var(--data-coral)] break-all">
              {v.file || '?'}:{v.line ?? '?'} {v.rule || ''} {v.match || ''}
            </li>
          ))}
        </ul>
      )}
      {contractPath && <PanelNotice text={contractPath} tone="idle" />}
      <button type="button" onClick={() => void run()} disabled={running || !!error} className={PANEL_PRIMARY_BUTTON_CLASS}>
        {running ? 'Đang quét…' : 'Chạy quét ngay'}
      </button>
    </SettingsPanelFrame>
  );
}
