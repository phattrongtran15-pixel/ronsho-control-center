import React from 'react';
import { Database, Globe, LogOut, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { MODULE_CATALOG, useControlCenter } from '../../state/ControlCenterContext';
import { useSettings } from '../../state/SettingsContext';
import { useAuth } from '../../state/AuthContext';
import {
  renderAppleModuleIcon,
  SfEllipsisCircle,
  SfGearShape,
  SfSidebarRight,
} from '../icons/AppleSymbols';
import type { ModuleId } from '../../types/controlCenter';

const MORE_MODULE_IDS: ModuleId[] = [
  'M02_DECISIONS',
  'M03_WORK',
  'M06_RUNTIME_OPS',
  'M08_ARCHITECTURE',
  'M18_AI_NOTES',
  'M04_AI_FLEET',
  'M12_A2A_INSPECTOR',
  'M14_AGENT_LIVE_TRACE',
  'M10_KNOWLEDGE',
  'M11_REPORTS',
];

export const MobileBottomNav: React.FC = () => {
  const { locale, toggleLocale, t, bi } = useI18n();
  const {
    snapshot,
    activeModule,
    mobileNavOpen,
    setMobileNavOpen,
    navigate,
    setImportModalOpen,
    setInspectorOpen,
  } = useControlCenter();
  const { openSettings } = useSettings();
  const { user, authError, signOutUser } = useAuth();
  const moreOpen = mobileNavOpen;
  const setMoreOpen = setMobileNavOpen;

  const isMoreActive = MORE_MODULE_IDS.includes(activeModule);

  const tabs: {
    id: string;
    label: string;
    icon: React.ReactNode;
    active: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'exec',
      label: bi('Tổng quan', 'Home'),
      icon: renderAppleModuleIcon('M01_EXECUTIVE', 19),
      active: activeModule === 'M01_EXECUTIVE',
      onClick: () => {
        setMoreOpen(false);
        navigate('M01_EXECUTIVE');
      },
    },
    {
      id: 'ai',
      label: bi('AI Chat', 'AI Chat'),
      icon: renderAppleModuleIcon('M17_AI_STEWARD', 19),
      active: activeModule === 'M17_AI_STEWARD',
      onClick: () => {
        setMoreOpen(false);
        navigate('M17_AI_STEWARD');
      },
    },
    {
      id: 'projects',
      label: bi('Dự án', 'Projects'),
      icon: renderAppleModuleIcon('M15_PROJECT_HUB', 19),
      active: activeModule === 'M15_PROJECT_HUB',
      onClick: () => {
        setMoreOpen(false);
        navigate('M15_PROJECT_HUB');
      },
    },
    {
      id: 'health',
      label: bi('Sức khỏe', 'Health'),
      icon: renderAppleModuleIcon('M16_SELF_HEALTH', 19),
      active: activeModule === 'M16_SELF_HEALTH',
      onClick: () => {
        setMoreOpen(false);
        navigate('M16_SELF_HEALTH');
      },
    },
    {
      id: 'more',
      label: t('mobile.tab.more'),
      icon: <SfEllipsisCircle size={18} />,
      active: moreOpen || isMoreActive,
      onClick: () => setMoreOpen(!moreOpen),
    },
  ];

  return (
    <>
      {/* Bottom Sheet for More Modules + Workspace Controls */}
      {moreOpen && (
        <div className="no-print md:hidden fixed inset-0 z-50 flex flex-col justify-end">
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
              {/* Remaining 7 Modules (ordered by 4-cluster taxonomy) */}
              <div className="grid grid-cols-1 gap-1.5">
                {MORE_MODULE_IDS.map((moduleId) => {
                  const meta = MODULE_CATALOG.find((m) => m.id === moduleId)!;
                  const active = activeModule === moduleId;
                  return (
                    <button
                      key={moduleId}
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        navigate(moduleId);
                      }}
                      className={`min-h-[46px] px-3.5 py-2.5 flex items-center justify-between gap-3 border text-left transition-colors ${
                        active
                          ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)] text-[var(--text-primary)] font-semibold'
                          : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-primary)]'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-[7px] inline-flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                              : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-hairline)]'
                          }`}
                        >
                          {renderAppleModuleIcon(moduleId, 15)}
                        </span>
                        <span className="truncate text-[14px]">
                          <span className="font-mono-tech text-[11px] text-[var(--accent-kicker)] mr-2">
                            {meta.domainId}
                          </span>
                          {t(`mod.${moduleId}.short`)}
                        </span>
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
                  <SfSidebarRight size={15} className="text-[var(--text-secondary)]" />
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
                  <SfGearShape size={15} />
                  <span>{t('nav.settings')}</span>
                </button>

                <button
                  type="button"
                  data-testid="mobile-logout-btn"
                  onClick={() => {
                    setMoreOpen(false);
                    void signOutUser();
                  }}
                  className="col-span-2 min-h-[44px] px-3 py-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] font-mono-tech uppercase text-[var(--status-danger)] flex items-center justify-center gap-2"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {user?.email
                      ? bi(`Đăng xuất (${user.email})`, `Sign Out (${user.email})`)
                      : bi('Đăng xuất phiên hiện tại', 'Sign Out Session')}
                  </span>
                </button>
              </div>

              {authError && (
                <div
                  role="alert"
                  data-testid="mobile-auth-error"
                  className="px-3 py-2 border border-[var(--status-danger)] bg-[var(--status-danger-bg)] text-[12px] text-[var(--status-danger)]"
                >
                  {authError}
                </div>
              )}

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
              <span className="text-[11.5px] font-medium truncate max-w-full">
                {tab.label}
              </span>
            </button>
          ))}
        </div>
      </nav>
    </>
  );
};
