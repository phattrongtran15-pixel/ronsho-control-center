import React, { useState } from 'react';
import {
  Activity,
  BookOpen,
  Bot,
  CheckSquare,
  Cpu,
  Database,
  FileBarChart2,
  FolderArchive,
  Globe,
  KanbanSquare,
  LayoutDashboard,
  MoreHorizontal,
  PanelRight,
  Scale,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { MODULE_CATALOG, useControlCenter } from '../../state/ControlCenterContext';
import { useSettings } from '../../state/SettingsContext';
import type { ModuleId } from '../../types/controlCenter';

const MORE_MODULES: { id: ModuleId; icon: React.ReactNode }[] = [
  { id: 'M02_DECISIONS', icon: <Scale className="w-4 h-4" /> },
  { id: 'M04_AI_FLEET', icon: <Bot className="w-4 h-4" /> },
  { id: 'M05_SAFETY_LOCKS', icon: <ShieldCheck className="w-4 h-4" /> },
  { id: 'M07_VERIFICATION', icon: <CheckSquare className="w-4 h-4" /> },
  { id: 'M08_ARCHITECTURE', icon: <Cpu className="w-4 h-4" /> },
  { id: 'M09_ASSETS', icon: <FolderArchive className="w-4 h-4" /> },
  { id: 'M10_KNOWLEDGE', icon: <BookOpen className="w-4 h-4" /> },
];

export const MobileBottomNav: React.FC = () => {
  const { locale, toggleLocale, t, bi } = useI18n();
  const {
    snapshot,
    activeModule,
    navigate,
    setImportModalOpen,
    setInspectorOpen,
  } = useControlCenter();
  const { openSettings } = useSettings();
  const [moreOpen, setMoreOpen] = useState(false);

  const isMoreActive = MORE_MODULES.some((m) => m.id === activeModule);

  const tabs: {
    id: string;
    label: string;
    icon: React.ReactNode;
    active: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'exec',
      label: t('mobile.tab.exec'),
      icon: <LayoutDashboard className="w-[18px] h-[18px]" />,
      active: activeModule === 'M01_EXECUTIVE',
      onClick: () => {
        setMoreOpen(false);
        navigate('M01_EXECUTIVE');
      },
    },
    {
      id: 'work',
      label: t('mobile.tab.work'),
      icon: <KanbanSquare className="w-[18px] h-[18px]" />,
      active: activeModule === 'M03_WORK',
      onClick: () => {
        setMoreOpen(false);
        navigate('M03_WORK');
      },
    },
    {
      id: 'ops',
      label: t('mobile.tab.ops'),
      icon: <Activity className="w-[18px] h-[18px]" />,
      active: activeModule === 'M06_RUNTIME_OPS',
      onClick: () => {
        setMoreOpen(false);
        navigate('M06_RUNTIME_OPS');
      },
    },
    {
      id: 'reports',
      label: t('mobile.tab.reports'),
      icon: <FileBarChart2 className="w-[18px] h-[18px]" />,
      active: activeModule === 'M11_REPORTS',
      onClick: () => {
        setMoreOpen(false);
        navigate('M11_REPORTS');
      },
    },
    {
      id: 'more',
      label: t('mobile.tab.more'),
      icon: <MoreHorizontal className="w-[18px] h-[18px]" />,
      active: moreOpen || isMoreActive,
      onClick: () => setMoreOpen((v) => !v),
    },
  ];

  return (
    <>
      {/* Bottom Sheet for More Modules + Workspace Controls */}
      {moreOpen && (
        <div className="no-print md:hidden fixed inset-0 z-40 flex flex-col justify-end">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMoreOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('mobile.moreTitle')}
            className="relative z-10 bg-[var(--bg-surface)] border-t border-[var(--border-strong)] max-h-[82vh] flex flex-col pb-[calc(64px+env(safe-area-inset-bottom))]"
          >
            <div className="px-4 h-12 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <span className="font-mono-tech text-[11px] font-bold tracking-[0.12em] uppercase text-[var(--accent-kicker)]">
                {t('mobile.moreTitle')}
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label={t('common.close')}
                className="w-10 h-10 inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-3 space-y-4">
              {/* Remaining 7 Modules */}
              <div className="grid grid-cols-1 gap-1.5">
                {MORE_MODULES.map((item) => {
                  const meta = MODULE_CATALOG.find((m) => m.id === item.id)!;
                  const active = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        navigate(item.id);
                      }}
                      className={`min-h-[46px] px-3.5 py-2.5 flex items-center justify-between gap-3 border text-left transition-colors ${
                        active
                          ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)] text-[var(--text-primary)] font-semibold'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span className={active ? 'text-[var(--accent-primary)]' : 'text-[var(--text-muted)]'}>
                          {item.icon}
                        </span>
                        <span className="truncate text-[14px]">
                          <span className="font-mono-tech text-[11.5px] text-[var(--text-muted)] mr-2">
                            {meta.code}
                          </span>
                          {t(`mod.${item.id}.short`)}
                        </span>
                      </span>
                      <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)] shrink-0">
                        {meta.reportCode}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* System Utilities Strip */}
              <div className="pt-3 border-t border-[var(--border-hairline)] grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setImportModalOpen(true);
                  }}
                  className="min-h-[44px] px-3 py-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] font-mono-tech uppercase text-[var(--text-primary)] flex items-center gap-2"
                >
                  <Database className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                  <span className="truncate">{snapshot.meta.dataMode}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleLocale()}
                  className="min-h-[44px] px-3 py-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] font-mono-tech uppercase text-[var(--text-primary)] flex items-center gap-2"
                >
                  <Globe className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                  <span>{locale === 'vi' ? 'VI → EN' : 'EN → VI'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    setInspectorOpen(true);
                  }}
                  className="min-h-[44px] px-3 py-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] font-mono-tech uppercase text-[var(--text-primary)] flex items-center gap-2"
                >
                  <PanelRight className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
                  <span>{t('nav.inspector')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    openSettings('appearance');
                  }}
                  className="min-h-[44px] px-3 py-2 border border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-mono-tech font-bold uppercase flex items-center gap-2"
                >
                  <Settings className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('nav.settings')}</span>
                </button>
              </div>

              <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)] px-1 flex items-center justify-between">
                <span>{bi('Chế độ đọc-chỉ (An toàn)', 'Read-Only Safe Mode')}</span>
                <span>{snapshot.meta.freshness}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fixed 5-Slot Bottom Navigation Bar */}
      <nav
        aria-label={bi('Điều hướng chính trên di động', 'Mobile primary navigation')}
        className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--bg-surface)] border-t border-[var(--border-hairline)]"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid grid-cols-5 h-[60px]">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={tab.onClick}
              aria-current={tab.active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 min-w-0 px-1 transition-colors ${
                tab.active ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
              }`}
            >
              {tab.active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-2 right-2 h-[2px]"
                  style={{ backgroundColor: 'var(--accent-primary)' }}
                />
              )}
              <span className={tab.active ? 'text-[var(--accent-primary)]' : ''}>{tab.icon}</span>
              <span className="font-mono-tech text-[10px] font-semibold tracking-[0.04em] uppercase truncate max-w-full">
                {tab.label}
              </span>
            </button>
          ))}
        </div>
      </nav>
    </>
  );
};
