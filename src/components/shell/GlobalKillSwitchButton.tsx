import React, { useEffect, useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { useSettings } from '../../state/SettingsContext';

export const GlobalKillSwitchButton: React.FC = () => {
  const { resolvedTheme } = useSettings();
  const [ksOn, setKsOn] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    const loadState = async () => {
      try {
        const res = await fetch('/health/kill-switch', { cache: 'no-store' });
        if (!res.ok) return;
        const j = await res.json();
        if (active && typeof j?.enabled === 'boolean') {
          setKsOn(j.enabled);
        }
      } catch {
        // Bridge offline or mock mode — keep default safe open state
      }
    };
    void loadState();
    const timer = window.setInterval(loadState, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const handleToggle = async () => {
    if (busy) return;
    const nextState = !ksOn;
    if (
      nextState &&
      !window.confirm(
        'ĐÓNG BĂNG KHẨN CẤP (Sovereign Kill-Switch HTTP 423)? Toàn bộ lệnh ghi của mọi AI sẽ bị chặn ngay lập tức.'
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/health/kill-switch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: nextState,
          reason: nextState ? 'FROZEN_BY_RON_COMMAND_BAR' : 'RESUMED_BY_RON_COMMAND_BAR',
          updated_by: 'RON_HUMAN_SOVEREIGN',
        }),
      });
      if (res.ok) {
        const j = await res.json();
        setKsOn(Boolean(j?.enabled));
      }
    } catch {
      // ignore network error
    } finally {
      setBusy(false);
    }
  };

  const safeStyle =
    resolvedTheme === 'light'
      ? 'border-emerald-700/35 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
      : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25';

  return (
    <button
      type="button"
      data-testid="global-kill-switch-btn"
      onClick={() => void handleToggle()}
      disabled={busy}
      title={
        ksOn
          ? 'Sovereign Kill-Switch ĐANG ĐÓNG BĂNG (HTTP 423) — Bấm để mở khóa lại'
          : 'Sovereign Kill-Switch: AN TOÀN MỞ — Bấm để đóng băng khẩn cấp toàn hệ thống'
      }
      className={`h-7 px-2.5 rounded-full border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 shrink-0 ${
        ksOn
          ? 'border-red-600 bg-red-600 text-white hover:bg-red-700 animate-pulse'
          : safeStyle
      }`}
    >
      {ksOn ? <ShieldAlert className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
      <span className="hidden sm:inline">{ksOn ? 'ĐÓNG BĂNG (423)' : 'AN TOÀN: MỞ'}</span>
    </button>
  );
};
