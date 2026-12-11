import React, { useMemo, useState } from 'react';
import { Activity, ExternalLink, Maximize2, Minimize2, RefreshCw } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';

export const M14NativeLiveTrace: React.FC = () => {
  const { deepFocusMode, setDeepFocusMode } = useControlCenter();
  const [reloadNonce, setReloadNonce] = useState(0);

  const iframeSrc = useMemo(() => `/traces/ui?_r=${reloadNonce}`, [reloadNonce]);
  const directHref = '/traces/ui';

  return (
    <section
      data-testid="module-m14-native-live-trace"
      className="flex flex-col gap-3 w-full"
    >
      {/* Compact Unified Native Report Header Bar */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono-tech text-[10.5px] font-bold tracking-[0.12em] uppercase px-2 py-0.5 rounded border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[var(--accent-kicker)] shrink-0">
            SYS-05
          </span>
          <div className="min-w-0">
            <h1 className="text-[15px] font-bold text-[var(--text-primary)] leading-tight truncate flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              <span>Agent Live Trace v2.9.2 (Nguyên bản · LIVE SSE)</span>
            </h1>
            <p className="text-[11.5px] text-[var(--text-muted)] truncate">
              Luồng theo dõi thời gian thực SSE trực tiếp qua cổng hợp nhất :3000 (Work Command đã hợp nhất tại SYS-02).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11.5px] text-[var(--text-secondary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Tải lại</span>
          </button>

          <button
            type="button"
            onClick={() => setDeepFocusMode(!deepFocusMode)}
            className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11.5px] text-[var(--text-secondary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            {deepFocusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{deepFocusMode ? 'Thu gọn' : 'Toàn màn hình'}</span>
          </button>

          <a
            href={directHref}
            target="_blank"
            rel="noopener noreferrer"
            className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11.5px] text-[var(--text-secondary)] inline-flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Mở tab mới</span>
          </a>
        </div>
      </div>

      {/* Zero-Rewrite Borderless Native Report Frame */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[#0b0e14] overflow-hidden shadow-sm">
        <iframe
          key={iframeSrc}
          src={iframeSrc}
          title={view === 'LIVE_TRACE' ? 'RON-SHO Agent Live Trace v2.9.2' : 'RON-SHO Work Command Center'}
          className="w-full border-0 block"
          style={{
            height: deepFocusMode ? 'calc(100vh - 115px)' : 'calc(100vh - 185px)',
            minHeight: '680px',
          }}
        />
      </div>
    </section>
  );
};
