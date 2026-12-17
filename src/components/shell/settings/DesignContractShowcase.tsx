import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Layers, ShieldCheck, Smartphone, Monitor } from 'lucide-react';
import {
  DESIGN_BAN_RULES,
  FIVE_V01_AUDIT_POINTS,
  LIVE_CSS_TOKEN_SPECS,
  RON_AIOS_BRAND_TITLE,
  RON_AIOS_DESIGN_VERSION,
  SETTINGS_SCOPE_PRECEDENCE,
  THIRTEEN_ACCEPTANCE_CASES,
  THREE_DOMAIN_CONCEPT_MAP,
  buildAiContractCopyText,
} from '../../../config/designContractSpec';
import { useSettings } from '../../../state/SettingsContext';
import { DesignGatePanel } from './DesignGatePanel';
import { PANEL_BUTTON_CLASS, PANEL_INPUT_CLASS, PANEL_PRIMARY_BUTTON_CLASS } from './SettingsPanelFrame';

export const DesignContractShowcase: React.FC = () => {
  const { settings, resolvedTheme } = useSettings();
  const [liveValues, setLiveValues] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const [sampleInput, setSampleInput] = useState('WRK-01a2834e · tabular-nums 100%');

  const readLiveTokens = useCallback(() => {
    if (typeof window === 'undefined') return;
    const style = window.getComputedStyle(document.documentElement);
    const next: Record<string, string> = {};
    for (const item of LIVE_CSS_TOKEN_SPECS) {
      next[item.cssVar] = style.getPropertyValue(item.cssVar).trim() || '—';
    }
    setLiveValues(next);
  }, []);

  useEffect(() => {
    const raf = window.requestAnimationFrame(readLiveTokens);
    return () => window.cancelAnimationFrame(raf);
  }, [readLiveTokens, resolvedTheme, settings.palette, settings.fontSizeScale, settings.layoutDensity]);

  const handleCopyContract = async () => {
    try {
      await navigator.clipboard?.writeText(buildAiContractCopyText());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      data-testid="settings-panel-design-contract"
      className="p-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-4 min-w-0"
    >
      {/* 1. Brand Identity + Copy Contract for AI */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
        <div className="space-y-1 min-w-0">
          <div className="font-mono-tech text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--accent-kicker)] flex items-center gap-1.5 flex-wrap">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>DESIGN &amp; TEST CONTRACT SSOT · {RON_AIOS_DESIGN_VERSION}</span>
          </div>
          <h5 className="text-[14.5px] font-bold text-[var(--text-primary)] break-words">
            {RON_AIOS_BRAND_TITLE}
          </h5>
          <p className="text-[12px] text-[var(--text-secondary)]">
            Nguồn sự thật duy nhất đồng bộ DESIGN_TOKENS.json v3.0, FEATURE_TEST_CONTRACT.json (13 ca) và Design Gate.
          </p>
        </div>
        <button
          type="button"
          data-testid="copy-ai-contract-btn"
          onClick={() => void handleCopyContract()}
          className={PANEL_PRIMARY_BUTTON_CLASS}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Đã sao chép' : 'Sao chép Contract cho AI'}</span>
        </button>
      </header>

      {/* 2. Live CSS Variable Tokens */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="font-mono-tech text-[11px] font-bold uppercase text-[var(--text-primary)]">
            1. Tokens sống từ CSS Variables ({resolvedTheme.toUpperCase()} · {settings.palette})
          </span>
          <button type="button" onClick={readLiveTokens} className="font-mono-tech text-[10.5px] text-[var(--accent-kicker)] underline cursor-pointer">
            Đọc lại biến CSS
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2" data-testid="design-contract-live-tokens">
          {LIVE_CSS_TOKEN_SPECS.map((tok) => (
            <div key={tok.cssVar} className="p-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center gap-2 min-w-0">
              <span
                className="w-5 h-5 shrink-0 border border-[var(--border-strong)]"
                style={{ backgroundColor: `var(${tok.cssVar})` }}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="font-mono-tech text-[10.5px] font-semibold text-[var(--text-primary)] truncate">
                  {tok.cssVar}
                </div>
                <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">
                  {liveValues[tok.cssVar] || (resolvedTheme === 'dark' ? tok.expectedDark : tok.expectedLight)} · {tok.roleVi}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Real Component Primitives Sample */}
      <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
        <div className="font-mono-tech text-[11px] font-bold uppercase text-[var(--text-primary)]">
          2. Mẫu linh kiện chuẩn &amp; Luật cấm (0% Iframe · 100% CSS Vars)
        </div>
        <div className="p-3 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={PANEL_PRIMARY_BUTTON_CLASS}>Hành động chính</button>
            <button type="button" className={PANEL_BUTTON_CLASS}>Nút thứ cấp</button>
            <span className="px-2 py-1 font-mono-tech text-[10.5px] font-bold border border-[var(--status-ok)] text-[var(--status-ok)]">LIVE</span>
            <span className="px-2 py-1 font-mono-tech text-[10.5px] font-bold border border-[var(--status-warn)] text-[var(--status-warn)]">STALE</span>
            <span className="px-2 py-1 font-mono-tech text-[10.5px] font-bold border border-[var(--status-unknown)] text-[var(--text-muted)]">NO_DATA (—)</span>
            <span className="px-2 py-1 font-mono-tech text-[10.5px] font-bold border border-[var(--status-danger)] text-[var(--status-danger)]">QUERY_ERROR</span>
          </div>
          <input
            type="text"
            value={sampleInput}
            onChange={(e) => setSampleInput(e.target.value)}
            aria-label="Mẫu ô nhập chuẩn JetBrains Mono"
            className={PANEL_INPUT_CLASS}
          />
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11.5px] text-[var(--text-secondary)] list-disc pl-4">
            {DESIGN_BAN_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* 4. 3-Domain Map + Responsive 1440x900 / 390x844 + MR-02 Precedence */}
      <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-tech text-[11px] font-bold uppercase text-[var(--text-primary)] inline-flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>3. Bản đồ 3 Miền · Responsive &amp; Thứ tự ưu tiên Settings (MR-02)</span>
          </span>
          <div className="flex items-center gap-2 font-mono-tech text-[10.5px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
              <Monitor className="w-3 h-3 text-[var(--accent-kicker)]" /> 1440×900
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
              <Smartphone className="w-3 h-3 text-[var(--accent-kicker)]" /> 390×844 (44px)
            </span>
          </div>
        </div>
        <div className="p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[11px] text-[var(--accent-kicker)]">
          MR-02 Scope Precedence: {SETTINGS_SCOPE_PRECEDENCE.join(' > ')}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          {THREE_DOMAIN_CONCEPT_MAP.map((d) => (
            <div key={d.code} className="p-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] space-y-1">
              <div className="font-mono-tech text-[10.5px] font-bold text-[var(--accent-kicker)]">{d.code}</div>
              <div className="text-[12.5px] font-bold text-[var(--text-primary)]">{d.name}</div>
              <p className="text-[11.5px] text-[var(--text-secondary)] leading-snug">{d.summary}</p>
            </div>
          ))}
        </div>
      </div>

      {/* 5. 5 Audit Points + 13 Test Contract Cases */}
      <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
        <div className="font-mono-tech text-[11px] font-bold uppercase text-[var(--text-primary)]">
          4. 5 Điểm rà soát v0.1 &amp; 13 Ca Nghiệm thu Hợp đồng (RONSHO_FEATURE_TEST_CONTRACT_V1)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {FIVE_V01_AUDIT_POINTS.map((a) => (
            <div key={a.id} className="px-2.5 py-1.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11.5px]">
              <span className="font-mono-tech font-bold text-[var(--accent-kicker)] mr-1.5">{a.id} · {a.title}:</span>
              <span className="text-[var(--text-secondary)]">{a.rule}</span>
            </div>
          ))}
        </div>
        <div className="overflow-x-auto border border-[var(--border-hairline)]">
          <table className="w-full text-left border-collapse text-[11.5px]" data-testid="design-contract-13-cases-table">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
              <tr>
                <th className="py-1.5 px-2.5">Mã</th>
                <th className="py-1.5 px-2.5">Ca kiểm thử</th>
                <th className="py-1.5 px-2.5">Kỳ vọng nghiệm thu Fail-Closed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] bg-[var(--bg-canvas)]">
              {THIRTEEN_ACCEPTANCE_CASES.map((tc) => (
                <tr key={tc.id}>
                  <td className="py-1.5 px-2.5 font-mono-tech font-bold text-[var(--accent-kicker)] whitespace-nowrap">{tc.id}</td>
                  <td className="py-1.5 px-2.5 font-semibold text-[var(--text-primary)] whitespace-nowrap">{tc.name}</td>
                  <td className="py-1.5 px-2.5 text-[var(--text-secondary)]">{tc.expected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 6. Embedded Live Design Gate Scanner */}
      <DesignGatePanel />
    </section>
  );
};
