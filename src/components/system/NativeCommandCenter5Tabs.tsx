import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Maximize2, Minimize2, RefreshCw } from 'lucide-react';
import { useSettings } from '../../state/SettingsContext';

export type CommandCenterTabKey = 'work' | 'sessions' | 'health' | 'traces' | 'ai';

const TAB_TITLES: Record<CommandCenterTabKey, string> = {
  work: 'Điều độ Công việc (8 Trạm · 8 Góc nhìn)',
  sessions: 'AI & Phiên Làm Việc · Khóa File FCFS',
  health: 'Sức Khỏe Hệ Thống · 4-Hop · Gatus · OEE',
  traces: 'Agent Live Trace (SSE)',
  ai: 'Góc Nhìn AI · Hướng Dẫn & Công Cụ',
};

interface NativeCommandCenter5TabsProps {
  initialTab?: CommandCenterTabKey;
  standalonePage?: boolean;
}

export const NativeCommandCenter5Tabs: React.FC<NativeCommandCenter5TabsProps> = ({
  initialTab = 'work',
  standalonePage = false,
}) => {
  const { resolvedTheme } = useSettings();
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [expanded, setExpanded] = useState(false);

  const bootTabRef = useRef<CommandCenterTabKey>(initialTab);
  const bootThemeRef = useRef(resolvedTheme);

  const iframeSrc = useMemo(() => {
    const tabParam = standalonePage ? bootTabRef.current : initialTab;
    const singleParam = standalonePage ? '&single=1' : '';
    return `/health/dashboard?tab=${encodeURIComponent(tabParam)}&embed=1${singleParam}&theme=${encodeURIComponent(
      bootThemeRef.current
    )}&_r=${reloadNonce}`;
  }, [standalonePage, initialTab, reloadNonce]);

  const sendMessage = (payload: Record<string, string>) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(payload, window.location.origin);
    } catch {
      // Ignore while iframe is still booting
    }
  };

  useEffect(() => {
    sendMessage({ type: 'RONSHO_THEME_SYNC', theme: resolvedTheme });
  }, [resolvedTheme]);

  useEffect(() => {
    if (standalonePage) {
      sendMessage({ type: 'RONSHO_TAB_SYNC', tab: initialTab });
    }
  }, [initialTab, standalonePage]);

  const handleIframeLoad = () => {
    sendMessage({ type: 'RONSHO_THEME_SYNC', theme: resolvedTheme });
    if (standalonePage) {
      sendMessage({ type: 'RONSHO_TAB_SYNC', tab: initialTab });
    }
  };

  const title = TAB_TITLES[initialTab];
  const directHref = `/health/dashboard?tab=${encodeURIComponent(initialTab)}`;

  return (
    <div
      data-testid="native-command-center-5tabs"
      className={
        expanded
          ? 'fixed inset-2 z-50 flex flex-col rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-canvas)] shadow-2xl overflow-hidden'
          : 'flex flex-col flex-1 h-full min-h-[560px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden'
      }
    >
      <div className="shrink-0 flex items-center justify-between gap-2 px-2.5 py-1 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <span className="text-[11px] font-medium text-[var(--text-muted)] truncate">
          {title}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              bootTabRef.current = initialTab;
              bootThemeRef.current = resolvedTheme;
              setReloadNonce((n) => n + 1);
            }}
            className="h-6 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[10.5px] text-[var(--text-secondary)] inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Tải lại</span>
          </button>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="h-6 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[10.5px] text-[var(--text-secondary)] inline-flex items-center gap-1 cursor-pointer"
          >
            {expanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            <span>{expanded ? 'Thu gọn' : 'Toàn màn hình'}</span>
          </button>
          <a
            href={directHref}
            target="_blank"
            rel="noopener noreferrer"
            className="h-6 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[10.5px] text-[var(--text-secondary)] inline-flex items-center gap-1"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Tab riêng</span>
          </a>
        </div>
      </div>

      <iframe
        ref={iframeRef}
        key={iframeSrc}
        src={iframeSrc}
        onLoad={handleIframeLoad}
        title={title}
        className="w-full border-0 block flex-1 min-h-0"
        style={{
          height: expanded
            ? 'calc(100vh - 48px)'
            : standalonePage
              ? 'calc(100vh - 102px)'
              : '100%',
        }}
      />
    </div>
  );
};
