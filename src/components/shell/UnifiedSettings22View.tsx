import React, { useMemo, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, Search, SlidersHorizontal } from 'lucide-react';
import { UNIFIED_SETTINGS_GROUPS } from '../../config/unified3DomainRegistry';
import type { SettingsSectionId } from '../../state/SettingsContext';

interface UnifiedSettings22ViewProps {
  activeSection: SettingsSectionId;
  onSelectSection: (section: SettingsSectionId) => void;
}

const ITEM_TO_SECTION: Record<string, SettingsSectionId> = {
  'General/Profile': 'profile',
  'Appearance (9 Palette + Light/Dark)': 'appearance',
  Shortcuts: 'shortcuts',
  'Plain Vietnamese & Density (DC-03)': 'general',
  'Harness & Bridge :8001 Ping': 'integrations',
  'Remote Tailscale QR Mobile': 'integrations',
  'Ollama Local Server': 'ai-providers',
  'Browser Playwright & CDP :9333': 'integrations',
  'Backup/Restore JSON': 'data',
  'AI Providers (4 hãng / 8 Keys)': 'ai-providers',
  'AI Models & Live Stats': 'ai-models',
  'AI Routing Policy': 'ai-routing',
  'AI Usage & Quota Ledger': 'ai-usage',
  'AI Memory & 5-Layer Soul Config': 'ai-memory',
  'Agent Behavior & 8 Modes': 'ai-routing',
  'Projects Git Repo/Branch': 'general',
  'AI Tools Registry (55)': 'ai-tools',
  'Operations SLA (DC-01)': 'operations',
  'AI Security & Approval Guardrails (GP-07)': 'ai-security',
  'AI Diagnostics & Defect Radar': 'ai-diagnostics',
  'Design Gate (Rule 11)': 'appearance',
  'Upgrade Changelog': 'data',
};

export const UnifiedSettings22View: React.FC<UnifiedSettings22ViewProps> = ({
  activeSection,
  onSelectSection,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [filterText, setFilterText] = useState('');

  const filteredGroups = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return UNIFIED_SETTINGS_GROUPS;
    return UNIFIED_SETTINGS_GROUPS.map((g) => ({
      ...g,
      items: g.items.filter((item) => item.toLowerCase().includes(q) || g.labelVi.toLowerCase().includes(q)),
    })).filter((g) => g.items.length > 0);
  }, [filterText]);

  return (
    <div
      data-testid="unified-settings-22-view"
      className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-2 text-[12px] font-semibold text-[var(--text-primary)] cursor-pointer whitespace-nowrap"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent-kicker)]" strokeWidth={1.75} />
          <span>Cài đặt Hợp nhất (22 mục thật · 5 cụm)</span>
          {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>

        <span className="inline-flex items-center gap-1 font-mono-tech text-[10px] text-[var(--data-emerald)] whitespace-nowrap">
          <CheckCircle2 className="w-3 h-3" strokeWidth={1.75} />
          Đã bỏ 6 mục vỏ/mock · gộp 4 mục trùng
        </span>
      </div>

      {expanded && (
        <div className="space-y-3 pt-1 border-t border-[var(--border-hairline)]">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Lọc nhanh trong 22 mục cài đặt hợp nhất..."
              className="w-full h-8 pl-8 pr-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12px] text-[var(--text-primary)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {filteredGroups.map((group) => (
              <div
                key={group.groupId}
                className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 space-y-1.5"
              >
                <div className="font-mono-tech text-[10.5px] font-bold uppercase tracking-[0.06em] text-[var(--accent-kicker)]">
                  {group.labelVi} ({group.items.length})
                </div>
                <div className="flex flex-wrap gap-1">
                  {group.items.map((item) => {
                    const target = ITEM_TO_SECTION[item] ?? 'general';
                    const isActive = activeSection === target;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => onSelectSection(target)}
                        className={`px-2 py-1 text-[11px] border whitespace-nowrap cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--accent-primary)]'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
