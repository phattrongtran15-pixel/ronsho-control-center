import React from 'react';
import { Database, Globe, LogOut, X } from 'lucide-react';
import { useI18n } from '../../i18n/I18nContext';
import { useControlCenter } from '../../state/ControlCenterContext';
import { useSettings } from '../../state/SettingsContext';
import { useAuth } from '../../state/AuthContext';
import { useSteward } from '../../state/StewardContext';
import { StewardGlyph } from '../steward/StewardGlyph';
import {
  renderAppleModuleIcon,
  SfEllipsisCircle,
  SfGearShape,
  SfSidebarRight,
} from '../icons/AppleSymbols';
import type { ModuleId } from '../../types/controlCenter';

const MORE_SYSTEM_MODULES: { id: ModuleId; code: string; vi: string; en: string }[] = [
  { id: 'CMD_WORK', code: 'SYS-03', vi: 'Điều độ Công việc', en: 'Work Dispatch' },
  { id: 'M09_ASSETS', code: 'SYS-04', vi: 'Quản trị Tài sản', en: 'Asset Governance' },
  { id: 'M16_SELF_HEALTH', code: 'SYS-05', vi: 'Giám sát Hệ thống', en: 'System Monitor' },
  { id: 'M14_AGENT_LIVE_TRACE', code: 'SYS-06', vi: 'Nhật ký Thực thi', en: 'Execution Trace' },
  { id: 'M08_ARCHITECTURE', code: 'SYS-07', vi: 'Kiến trúc Hệ thống', en: 'System Architecture' },
  { id: 'M20_AUTOMATION_CONTROL', code: 'SYS-08', vi: 'Điều khiển Automation', en: 'Automation Control' },
  { id: 'M21_SYSTEM_ARSENAL', code: 'SC-03B', vi: 'System Arsenal', en: 'System Arsenal' },
];

const MORE_MODULE_IDS: ModuleId[] = MORE_SYSTEM_MODULES.map((m) => m.id);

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
  const { openCompanion, proactiveAuditReport } = useSteward();
  const proactiveCount = proactiveAuditReport?.summary.totalFindings ?? 0;
  const moreOpen = mobileNavOpen;
  const setMoreOpen = setMobileNavOpen;

  const isMoreActive = MORE_MODULE_IDS.includes(activeModule);
  const openDecisionCount = snapshot.decisions.length;
  const isMissionActive =
    activeModule === 'M03_WORK' ||
    activeModule === 'CMD_WORK' ||
    activeModule === 'M02_DECISIONS' ||
    activeModule === 'M07_VERIFICATION';

  const tabs: {
    id: string;
    label: string;
    icon: React.ReactNode;
    badge?: number;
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
      id: 'mission',
      label: bi('Công việc', 'Work'),
      icon: renderAppleModuleIcon('M03_WORK', 19),
      badge: openDecisionCount > 0 ? openDecisionCount : undefined,
      active: isMissionActive,
      onClick: () => {
        setMoreOpen(false);
        navigate('M03_WORK');
      },
    },
    {
      id: 'ai',
      label: bi('AI Chat', 'AI Chat'),
      icon: renderAppleModuleIcon('M17_AI_STEWARD', 19),
      active: activeModule === 'M17_AI_STEWARD' || activeModule === 'M18_AI_NOTES',
      onClick: () => {
        setMoreOpen(false);
        navigate('M17_AI_STEWARD');
      },
    },
    {
      id: 'projects',
      label: bi('Dự án', 'Projects'),
      icon: renderAppleModuleIcon('M15_PROJECT_HUB', 19),
      active:
        activeModule === 'M15_PROJECT_HUB' ||
        activeModule === 'M19_CHAT_TRUTH' ||
        activeModule === 'M10_KNOWLEDGE' ||
        activeModule === 'M11_REPORTS',
      onClick: () => {
        setMoreOpen(false);
        navigate('M15_PROJECT_HUB');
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
            className="relative z-10 bg-[var(--bg-surface)] border-t border-[var(--border-strong)] rounded-t-2xl max-h-[82vh] flex flex-col pb-[calc(64px+env(safe-area-inset-bottom))]"
          >
            <div className="pt-2 flex justify-center">
              <span className="w-10 h-1 rounded-full bg-[var(--border-strong)]" />
            </div>
            <div className="px-4 h-11 border-b border-[var(--border-hairline)] flex items-center justify-between">
              <span className="font-mono-tech text-[11px] font-bold tracking-[0.12em] uppercase text-[var(--accent-kicker)]">
                {bi('Control System & Tiện ích', 'Control System & Utilities')}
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
              <button
                type="button"
                data-testid="mobile-open-assistant-btn"
                onClick={() => {
                  setMoreOpen(false);
                  openCompanion('floating');
                }}
                className="w-full min-h-[48px] px-3.5 py-2.5 rounded-xl border border-[var(--accent-primary)] bg-[var(--accent-primary)]/12 text-[var(--text-primary)] flex items-center justify-between gap-3 text-left cursor-pointer"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <StewardGlyph size={22} />
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-bold truncate">RON-SHO Assistant (AUTO)</span>
                    <span className="block text-[11px] text-[var(--text-secondary)] truncate">Mở trợ lý &amp; Tự kiểm thử 3 Miền</span>
                  </span>
                </span>
                {proactiveCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[var(--data-coral)] text-white font-mono-tech text-[10.5px] font-bold shrink-0">
                    {proactiveCount}
                  </span>
                )}
              </button>

              {/* Remaining System Top Models (SYS-03, SYS-04, SYS-05) */}
              <div className="grid grid-cols-1 gap-1.5">
                {MORE_SYSTEM_MODULES.map((item) => {
                  const active = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setMoreOpen(false);
                        navigate(item.id);
                      }}
                      className={`min-h-[48px] px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 border text-left transition-colors ${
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
                          {renderAppleModuleIcon(item.id, 15)}
                        </span>
                        <span className="truncate text-[14px]">
                          <span className="font-mono-tech text-[11px] text-[var(--accent-kicker)] mr-2">
                            {item.code}
                          </span>
                          {bi(item.vi, item.en)}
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
              <span className={`relative ${tab.active ? 'text-[var(--accent-primary)]' : ''}`}>
                {tab.icon}
                {tab.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--data-coral)] text-white text-[9.5px] font-bold font-mono-tech leading-none inline-flex items-center justify-center shadow-sm">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </span>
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
