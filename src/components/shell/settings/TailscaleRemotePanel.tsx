import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { buildQrMatrix } from '../../../utils/qrMatrix';
import { PANEL_PRIMARY_BUTTON_CLASS, PanelNotice, SettingsPanelFrame, type PanelTone } from './SettingsPanelFrame';
import { isUpstreamDown, workspaceFetch, type RemoteStatusResponse, type RemoteToggleRequest } from './workspaceLocalApi';

function QrSvg({ payload }: { payload: string }) {
  const path = useMemo(() => {
    const grid = buildQrMatrix(payload);
    const parts: string[] = [];
    grid.forEach((row, y) => {
      row.forEach((on, x) => {
        if (on) parts.push(`M${x} ${y}h1v1h-1z`);
      });
    });
    return { d: parts.join(''), size: grid.length };
  }, [payload]);

  return (
    <svg
      data-testid="tailscale-qr-svg"
      viewBox={`-2 -2 ${path.size + 4} ${path.size + 4}`}
      className="w-32 h-32 bg-[var(--bg-surface)] border border-[var(--border-hairline)] shrink-0"
      role="img"
      aria-label="Mã QR truy cập từ xa"
    >
      <path d={path.d} fill="var(--text-primary)" />
    </svg>
  );
}

export function TailscaleRemotePanel() {
  const [status, setStatus] = useState<RemoteStatusResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setStatus(await workspaceFetch<RemoteStatusResponse>('/api/v1/workspace/remote-status'));
    } catch (err) {
      setStatus(null);
      setError(isUpstreamDown(err) ? 'Workspace :8791 chưa chạy — chế độ chỉ đọc.' : String((err as Error).message));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async () => {
    if (!status) return;
    setBusy(true);
    setError('');
    try {
      const body: RemoteToggleRequest = { enabled: !status.serve_active, device_name: status.device_name };
      await workspaceFetch('/api/v1/workspace/remote-toggle', { method: 'POST', body });
      await load();
    } catch (err) {
      setError(String((err as Error).message));
    } finally {
      setBusy(false);
    }
  };

  const tone: PanelTone = error ? 'alert' : status?.serve_active ? 'live' : status ? 'warn' : 'idle';
  const label = error ? 'OFFLINE' : status?.serve_active ? 'SERVE ON' : status ? 'SERVE OFF' : 'CHECKING';
  const url = status?.tailscale_url || '';

  return (
    <SettingsPanelFrame
      testId="settings-panel-tailscale"
      title="Truy cập từ xa (Tailscale)"
      subtitle="Bật/tắt tailscale serve cho Workspace và quét QR trên điện thoại."
      icon={<Smartphone className="w-4 h-4" />}
      tone={tone}
      statusLabel={label}
      loading={loading}
      onRefresh={() => void load()}
    >
      {error && <PanelNotice text={error} tone="alert" />}
      {status && (
        <div className="flex flex-col sm:flex-row gap-3 items-start">
          {url ? <QrSvg payload={url} /> : null}
          <div className="space-y-1.5 min-w-0 flex-1">
            <p className="text-[12.5px] text-[var(--text-primary)] font-semibold break-words">{status.device_name || 'Thiết bị chưa đặt tên'}</p>
            <p className="font-mono-tech text-[11px] text-[var(--text-secondary)] break-all">{url || 'Chưa có URL Tailscale'}</p>
            <p className="font-mono-tech text-[11px] text-[var(--text-muted)] break-all">IP: {(status.tailscale_ips ?? []).join(', ') || '—'}</p>
            <button type="button" onClick={() => void toggle()} disabled={busy} className={PANEL_PRIMARY_BUTTON_CLASS}>
              {status.serve_active ? 'Tắt serve' : 'Bật serve'}
            </button>
          </div>
        </div>
      )}
    </SettingsPanelFrame>
  );
}
