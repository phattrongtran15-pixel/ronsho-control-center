import React, { useMemo, useState } from 'react';
import { Bot, Compass, FolderKanban, Layers, Settings2 } from 'lucide-react';
import {
  UNIFIED_3DOMAIN_TABS,
  UNIFIED_ARCHITECTURE_METRICS,
  type UnifiedDomainId,
  type UnifiedTabId,
} from '../../config/unified3DomainRegistry';
import { useControlCenter } from '../../state/ControlCenterContext';
import { useSettings } from '../../state/SettingsContext';
import type { ModuleId } from '../../types/controlCenter';

const DOMAIN_META: { id: UnifiedDomainId; label: string; icon: React.ReactNode }[] = [
  { id: 'SYSTEM_CONTROL', label: 'System Control', icon: <Layers className="w-3.5 h-3.5" strokeWidth={1.75} /> },
  { id: 'AI_SPACE', label: 'AI Space', icon: <Bot className="w-3.5 h-3.5" strokeWidth={1.75} /> },
  { id: 'MORE', label: 'More', icon: <FolderKanban className="w-3.5 h-3.5" strokeWidth={1.75} /> },
];

const TAB_TARGET_MODULE: Record<Exclude<UnifiedTabId, 'MR-02'>, ModuleId> = {
  'SC-01': 'M01_EXECUTIVE',
  'SC-02': 'M03_WORK',
  'SC-03A': 'M09_ASSETS',
  'SC-03B': 'M21_SYSTEM_ARSENAL',
  'SC-04': 'M14_AGENT_LIVE_TRACE',
  'SC-05': 'M08_ARCHITECTURE',
  'AI-01': 'M17_AI_STEWARD',
  'AI-02': 'M04_AI_FLEET',
  'AI-03': 'M18_AI_NOTES',
  'MR-01': 'M15_PROJECT_HUB',
};

const MODULE_TO_TAB: Partial<Record<ModuleId, UnifiedTabId>> = {
  M01_EXECUTIVE: 'SC-01',
  M11_REPORTS: 'SC-01',
  M02_DECISIONS: 'SC-02',
  M03_WORK: 'SC-02',
  M07_VERIFICATION: 'SC-02',
  M09_ASSETS: 'SC-03A',
  M16_SELF_HEALTH: 'SC-04',
  M21_SYSTEM_ARSENAL: 'SC-03B',
  M05_SAFETY_LOCKS: 'SC-04',
  M06_RUNTIME_OPS: 'SC-04',
  M14_AGENT_LIVE_TRACE: 'SC-04',
  M08_ARCHITECTURE: 'SC-05',
  M20_AUTOMATION_CONTROL: 'SC-05',
  M17_AI_STEWARD: 'AI-01',
  M04_AI_FLEET: 'AI-02',
  M12_A2A_INSPECTOR: 'AI-02',
  M13_A2A_FLEET_COMMAND: 'AI-02',
  M18_AI_NOTES: 'AI-03',
  M10_KNOWLEDGE: 'AI-03',
  M15_PROJECT_HUB: 'MR-01',
  M19_CHAT_TRUTH: 'MR-01',
};

export const Unified3DomainShellBar: React.FC = () => {
  const { activeModule, navigate } = useControlCenter();
  const { openSettings } = useSettings();
  const currentTabId: UnifiedTabId = MODULE_TO_TAB[activeModule] ?? 'SC-01';
  const currentTab = UNIFIED_3DOMAIN_TABS.find((t) => t.tabId === currentTabId) ?? UNIFIED_3DOMAIN_TABS[0];
  const [selectedDomain, setSelectedDomain] = useState<UnifiedDomainId>(currentTab.domainId);

  const visibleTabs = useMemo(
    () => UNIFIED_3DOMAIN_TABS.filter((t) => t.domainId === selectedDomain),
    [selectedDomain]
  );

  const handleTabClick = (tabId: UnifiedTabId) => {
    if (tabId === 'MR-02') {
      openSettings('general');
      return;
    }
    navigate(TAB_TARGET_MODULE[tabId]);
  };

  return (
    <div
      data-testid="unified-3domain-shell-bar"
      className="no-print border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 sm:px-5 py-1.5 flex flex-wrap items-center justify-between gap-2"
    >
      <div className="flex items-center gap-1.5 overflow-x-auto">
        <span className="inline-flex items-center gap-1 font-mono-tech text-[10px] uppercase tracking-[0.08em] text-[var(--text-muted)] pr-1 whitespace-nowrap">
          <Compass className="w-3.5 h-3.5 text-[var(--accent-kicker)]" strokeWidth={1.75} />
          3 Miền
        </span>
        {DOMAIN_META.map((dom) => {
          const active = selectedDomain === dom.id;
          return (
            <button
              key={dom.id}
              type="button"
              onClick={() => setSelectedDomain(dom.id)}
              className={`h-7 px-2.5 text-[11px] font-semibold border whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                active
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
              }`}
            >
              {dom.icon}
              <span>{dom.label}</span>
            </button>
          );
        })}
        <span className="text-[var(--border-strong)] px-1">|</span>
        <div className="flex items-center gap-1 overflow-x-auto">
          {visibleTabs.map((tab) => {
            const isCurrent = tab.tabId === currentTabId;
            return (
              <button
                key={tab.tabId}
                type="button"
                onClick={() => handleTabClick(tab.tabId)}
                className={`h-7 px-2.5 text-[11px] border whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isCurrent
                    ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-bold'
                    : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] border-[var(--border-hairline)] hover:border-[var(--accent-primary)]'
                }`}
              >
                {tab.tabId === 'MR-02' && <Settings2 className="w-3 h-3" strokeWidth={1.75} />}
                <span>{tab.title}</span>
                <span className="font-mono-tech text-[10px] opacity-75">({tab.modulesCount})</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="hidden lg:flex items-center gap-2 font-mono-tech text-[10px] text-[var(--text-muted)] whitespace-nowrap">
        <span>{UNIFIED_ARCHITECTURE_METRICS.tabsCount} Tab</span>
        <span>·</span>
        <span>{UNIFIED_ARCHITECTURE_METRICS.realModulesCount} mô-đun thật</span>
        <span>·</span>
        <span>0 Mock</span>
      </div>
    </div>
  );
};
