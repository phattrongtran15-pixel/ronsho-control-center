import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronRight, FileText, Moon, Sun } from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { getModuleMeta, useControlCenter } from '../../state/ControlCenterContext';
import { getWorkspaceDomainMeta } from '../../data/moduleTaxonomy';
import { PALETTE_PRESETS, useSettings } from '../../state/SettingsContext';
import { PAGE_TRANSITION_PRESETS } from '../../state/pageTransitions';
import { useI18n } from '../../i18n/I18nContext';
import { useAiosAdapter } from '../../state/AiosAdapterContext';
import { useSteward } from '../../state/StewardContext';
import { StewardGlyph } from '../steward/StewardGlyph';
import { GlobalKillSwitchButton } from './GlobalKillSwitchButton';
import {
  AIOS_BRIDGE_PREFIX,
  AIOS_BRIDGE_TIMEOUT_MS,
  AIOS_SAME_ORIGIN_PROXY_PREFIX,
  formatTruthMetric,
  makeTruthMetric,
  shouldUseSameOriginProxy,
} from '../../adapters/aiosAdapter';
import {
  SfGearShape,
  SfMagnifyingGlass,
  SfMotionSparkle,
  SfPaintPalette,
  SfSidebarRight,
  SfStethoscopePulse,
} from '../icons/AppleSymbols';

export const CommandBar: React.FC = () => {
  const { locale, t, bi } = useI18n();
  const { settings, resolvedTheme, openSettings, updateSettings, toggleDarkLight } = useSettings();
  const {
    snapshot,
    activeModule,
    selection,
    focusMode,
    presentationMode,
    inspectorOpen,
    canGoBack,
    canGoForward,
    goBack,
    goForward,
    setInspectorOpen,
    setCommandPaletteOpen,
    navigate,
  } = useControlCenter();

  const {
    config: bridgeConfig,
    connectionBadge,
    lastError: bridgeError,
    lastHealth,
    diagnosticReport,
    isProbing,
    isWriteBlocked,
    updateConfig: updateBridgeConfig,
    switchMode: switchBridgeMode,
    testConnection,
  } = useAiosAdapter();
  const { dockMode, openCompanion, closeCompanion, proactiveAuditReport } = useSteward();
  const proactiveAlertCount = (proactiveAuditReport?.summary.totalFindings ?? 0) + diagnosticReport.sick_count;
  const assistantOpen = dockMode !== 'closed';
  const toggleAssistant = () => {
    if (assistantOpen) closeCompanion();
    else openCompanion('sidebar');
  };

  const [paletteMenuOpen, setPaletteMenuOpen] = useState(false);
  const [bridgeMenuOpen, setBridgeMenuOpen] = useState(false);
  const palettePopoverRef = useRef<HTMLDivElement | null>(null);
  const bridgePopoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!paletteMenuOpen && !bridgeMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (palettePopoverRef.current && !palettePopoverRef.current.contains(e.target as Node)) {
        setPaletteMenuOpen(false);
      }
      if (bridgePopoverRef.current && !bridgePopoverRef.current.contains(e.target as Node)) {
        setBridgeMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPaletteMenuOpen(false);
        setBridgeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [paletteMenuOpen, bridgeMenuOpen]);

  const badgeMeta = (() => {
    switch (connectionBadge) {
      case 'LIVE_AIOS_DB':
        return {
          label: 'LIVE (AIOS.db)',
          dotClass: 'bg-emerald-400',
          borderClass: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
        };
      case 'MOCK_FALLBACK':
        return {
          label: 'MOCK (Fallback)',
          dotClass: 'bg-amber-400',
          borderClass: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
        };
      case 'UNKNOWN_OFFLINE':
        return {
          label: 'UNKNOWN',
          dotClass: 'bg-rose-400',
          borderClass: 'border-rose-500/40 bg-rose-500/10 text-rose-300',
        };
      default:
        return {
          label: 'MOCK',
          dotClass: 'bg-sky-400',
          borderClass: 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]',
        };
    }
  })();

  const bridgeLatencyDisplay = formatTruthMetric(
    makeTruthMetric(
      diagnosticReport.bridge_latency_ms ?? lastHealth?.latency_ms ?? null,
      diagnosticReport.bridge_reachable ? 'VERIFIED' : 'UNKNOWN',
      diagnosticReport.bridge_reachable ? 'aios_db' : 'unknown',
      diagnosticReport.checked_at_utc,
      'ms'
    )
  );

  const currentMeta = getModuleMeta(activeModule);
  const currentPalette = PALETTE_PRESETS.find((p) => p.id === settings.palette) ?? PALETTE_PRESETS[0];
  const sidebarHidden = focusMode || presentationMode;
  const shortVersion = snapshot.meta.version.split('-')[0] || snapshot.meta.version;
  const versionTag = shortVersion.startsWith('v') ? shortVersion : `v${shortVersion}`;
  const statusTag =
    snapshot.meta.freshness === 'STALE'
      ? 'Stale'
      : snapshot.meta.dataMode === 'CONNECTED'
        ? bi('Trực tiếp', 'Live')
        : snapshot.meta.dataMode === 'IMPORTED'
          ? bi('Đã nhập', 'Imported')
          : 'Fixture';

  return (
    <header
      data-testid="top-header"
      className="no-print sticky top-0 z-30 shrink-0 h-[44px] md:h-12 top-header-surface bg-[var(--bg-canvas)]/95 backdrop-blur-md border-b border-[var(--border-hairline)] flex items-center min-w-0"
    >
      {/* MOBILE (< md): Airy Notion/Linear single-row header (only 2 clean actions) */}
      <div className="flex md:hidden items-center justify-between gap-3 px-4 w-full min-w-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => navigate('M01_EXECUTIVE')}
            aria-label="RON-SHO Executive"
            className="shrink-0"
          >
            <BrandLogo compact size={26} />
          </button>
          <div className="min-w-0 flex items-center gap-2">
            <span className="font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)] shrink-0">
              {currentMeta.domainId}
            </span>
            <span className="font-display text-[13.5px] font-bold text-[var(--text-primary)] truncate">
              {t(`mod.${activeModule}.short`)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label={bi('Tìm kiếm toàn cục', 'Global Search')}
            data-compact-touch="true" className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
          >
            <SfMagnifyingGlass size={17} />
          </button>
          <button
            type="button"
            onClick={() => openSettings('general')}
            aria-label={t('nav.settings')}
            data-compact-touch="true" className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
          >
            <SfGearShape size={17} />
          </button>
        </div>
      </div>

      {/* DESKTOP (md+): Unified Slim 44px Breadcrumb + Hover Utility Bar */}
      <div className="hidden md:flex flex-1 items-center justify-between gap-3 px-4 lg:px-5 min-w-0">
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          {sidebarHidden && (
            <button
              type="button"
              onClick={() => navigate('M01_EXECUTIVE')}
              aria-label="RON-SHO Control Center Home"
              className="inline-flex items-center text-left hover:opacity-85 transition-opacity cursor-pointer shrink-0 pr-3 border-r border-[var(--border-hairline)]"
            >
              <BrandLogo size={22} versionTag={versionTag} statusLabel={statusTag} />
            </button>
          )}

          {/* Back / Forward Navigation */}
          <div className="flex items-center rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] shrink-0 overflow-hidden">
            <button
              type="button"
              onClick={goBack}
              disabled={!canGoBack}
              aria-label={t('nav.back')}
              title={t('nav.back')}
              className="w-7 h-7 inline-flex items-center justify-center text-[var(--text-primary)] disabled:opacity-30 hover:bg-[var(--bg-hover)] transition-colors cursor-pointer disabled:cursor-default"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={goForward}
              disabled={!canGoForward}
              aria-label={t('nav.forward')}
              title={t('nav.forward')}
              className="w-7 h-7 inline-flex items-center justify-center border-l border-[var(--border-hairline)] text-[var(--text-primary)] disabled:opacity-30 hover:bg-[var(--bg-hover)] transition-colors cursor-pointer disabled:cursor-default"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Unified Breadcrumb Path */}
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12px] min-w-0 truncate">
            <button
              type="button"
              onClick={() => navigate('M01_EXECUTIVE')}
              className="font-mono-tech text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
            >
              RONSHO-CENTER
            </button>
            <ChevronRight className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
            <span className="text-[var(--text-secondary)] hidden sm:inline whitespace-nowrap">
              {bi(
                getWorkspaceDomainMeta(currentMeta.workspaceDomain).labelVi,
                getWorkspaceDomainMeta(currentMeta.workspaceDomain).labelEn
              )}
            </span>
            <ChevronRight className="w-3 h-3 text-[var(--text-muted)] hidden sm:inline shrink-0" />
            <span className="font-mono-tech text-[10.5px] font-bold text-[var(--accent-kicker)] shrink-0">
              {currentMeta.domainId}
            </span>
            <span className="font-semibold text-[var(--text-primary)] truncate">
              {t(`mod.${activeModule}.short`)}
            </span>
            {selection && (
              <>
                <ChevronRight className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                <span className="font-mono-tech text-[11px] text-[var(--accent-kicker)] truncate">
                  {selection.id}
                </span>
              </>
            )}
          </nav>
        </div>

        {/* Right workspace controls: AIOS Adapter Status Badge + Whisper-light Hover-Expandable Cluster */}
        <div className="flex items-center gap-2 shrink-0">
          {/* AIOS Adapter Status Pill + Quick Bridge Config Popover */}
          <div ref={bridgePopoverRef} className="relative">
            <button
              type="button"
              data-testid="aios-bridge-badge"
              onClick={() => setBridgeMenuOpen((v) => !v)}
              aria-expanded={bridgeMenuOpen}
              aria-label={bi('Trạng thái kết nối AIOS.db Bridge & Cấu hình nhanh', 'AIOS.db Bridge status & Quick config')}
              title={`${badgeMeta.label} · ${bridgeConfig.baseUrl}${AIOS_BRIDGE_PREFIX}`}
              className={`h-7 px-2.5 rounded-[var(--ui-radius-xs)] border font-mono-tech text-[10.5px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer hover:border-[var(--border-strong)] ${badgeMeta.borderClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${badgeMeta.dotClass}`} />
              <span>{badgeMeta.label}</span>
              {diagnosticReport.sick_count > 0 && (
                <span
                  data-testid="aios-bridge-sick-pill"
                  className="ml-0.5 px-1 py-0.2 rounded-[4px] bg-[var(--data-coral)] text-white text-[9.5px] font-bold leading-tight tabular-nums"
                >
                  !{diagnosticReport.sick_count}
                </span>
              )}
            </button>

            {bridgeMenuOpen && (
              <div
                role="dialog"
                data-testid="aios-bridge-popover"
                aria-label={bi('Cấu hình nhanh RON-SHO Bridge AIOS.db', 'Quick RON-SHO Bridge AIOS.db Config')}
                className="absolute right-0 top-full mt-2 w-[360px] rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl p-3.5 space-y-3 z-50"
              >
                <div className="flex items-start justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
                  <div>
                    <div className="text-[13px] font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                      <SfStethoscopePulse size={14} className="text-[var(--accent-primary)]" />
                      <span>{bi('Cầu nối RON-SHO AIOS.db', 'RON-SHO AIOS.db Bridge')}</span>
                    </div>
                    <div className="font-mono-tech text-[10px] text-[var(--text-muted)] mt-0.5">
                      {shouldUseSameOriginProxy()
                        ? `Proxy: ${AIOS_SAME_ORIGIN_PROXY_PREFIX}/* → Bridge · ${AIOS_BRIDGE_TIMEOUT_MS}ms`
                        : `Prefix: ${AIOS_BRIDGE_PREFIX} · Timeout: ${AIOS_BRIDGE_TIMEOUT_MS}ms · Retry ×1`}
                    </div>
                  </div>
                  <div className="inline-flex rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 shrink-0">
                    <button
                      type="button"
                      data-testid="bridge-mode-mock"
                      onClick={() => switchBridgeMode('MOCK')}
                      className={`px-2 py-0.5 font-mono-tech text-[10.5px] font-bold rounded-[var(--ui-radius-xs)] cursor-pointer ${
                        bridgeConfig.mode === 'MOCK'
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      MOCK
                    </button>
                    <button
                      type="button"
                      data-testid="bridge-mode-live"
                      onClick={() => switchBridgeMode('LIVE')}
                      className={`px-2 py-0.5 font-mono-tech text-[10.5px] font-bold rounded-[var(--ui-radius-xs)] cursor-pointer ${
                        bridgeConfig.mode === 'LIVE'
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      LIVE
                    </button>
                  </div>
                </div>

                {/* Bridge URL & Optional Local Bridge Auth Headers */}
                <div className="space-y-2">
                  <label className="block">
                    <span className="block text-[11px] font-semibold text-[var(--text-secondary)] mb-1">
                      Bridge URL (Local RON-SHO HTTP)
                    </span>
                    <input
                      type="url"
                      data-testid="bridge-url-input"
                      value={bridgeConfig.baseUrl}
                      onChange={(e) => updateBridgeConfig({ baseUrl: e.target.value })}
                      placeholder="http://127.0.0.1:8001"
                      className="w-full h-8 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] outline-none font-mono-tech text-[11.5px] text-[var(--text-primary)]"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="block text-[10.5px] font-medium text-[var(--text-muted)] mb-1">
                        X-API-Key (tùy chọn)
                      </span>
                      <input
                        type="password"
                        autoComplete="off"
                        value={bridgeConfig.apiKey}
                        onChange={(e) => updateBridgeConfig({ apiKey: e.target.value })}
                        placeholder="Local Bridge key"
                        className="w-full h-7 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] outline-none font-mono-tech text-[11px] text-[var(--text-primary)]"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-[10.5px] font-medium text-[var(--text-muted)] mb-1">
                        Bearer Token (tùy chọn)
                      </span>
                      <input
                        type="password"
                        autoComplete="off"
                        value={bridgeConfig.bearerToken}
                        onChange={(e) => updateBridgeConfig({ bearerToken: e.target.value })}
                        placeholder="Optional token"
                        className="w-full h-7 px-2 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] outline-none font-mono-tech text-[11px] text-[var(--text-primary)]"
                      />
                    </label>
                  </div>
                </div>

                {/* Status / Verified Bridge / READ_ONLY_FALLBACK Notice */}
                <div className="rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between font-mono-tech text-[10.5px]">
                    <span className="text-[var(--text-muted)]">{bi('Trạng thái', 'Status')}:</span>
                    <span className="font-bold text-[var(--text-primary)]">
                      {badgeMeta.label} · RTT {bridgeLatencyDisplay}
                    </span>
                  </div>
                  {lastHealth?.ok && lastHealth.source === 'aios_db' && (
                    <div
                      data-testid="bridge-verified-meta"
                      className="rounded-[var(--ui-radius-xs)] bg-emerald-500/10 border border-emerald-500/35 px-2 py-1.5 space-y-1"
                    >
                      <div className="font-mono-tech text-[10.5px] font-semibold text-emerald-300">
                        ONLINE · Bridge {lastHealth.data?.bridge_version ?? 'v2'} · AIOS.db (
                        {lastHealth.data?.db_wal_mode ? 'WAL' : 'STD'})
                      </div>
                      {bridgeConfig.mode === 'MOCK' && (
                        <button
                          type="button"
                          data-testid="bridge-enable-live-btn"
                          onClick={() => switchBridgeMode('LIVE')}
                          className="h-6 px-2 rounded-[var(--ui-radius-xs)] bg-emerald-500 text-black font-mono-tech text-[10px] font-bold hover:opacity-90 cursor-pointer"
                        >
                          {bi('Bật chế độ LIVE (AIOS.db) ngay →', 'Switch to LIVE (AIOS.db) now →')}
                        </button>
                      )}
                    </div>
                  )}
                  {isWriteBlocked && (
                    <div className="text-[11px] text-[var(--data-coral)] font-medium leading-snug">
                      READ_ONLY_FALLBACK: {bridgeError ?? 'Bridge offline — mọi nút ghi đang bị khóa để cấm lưu giả.'}
                    </div>
                  )}
                  {bridgeError && !isWriteBlocked && (
                    <div className="text-[11px] text-amber-300/90 leading-snug">{bridgeError}</div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="bridge-test-conn-btn"
                    onClick={() => void testConnection()}
                    disabled={isProbing}
                    className="h-8 px-3 rounded-[var(--ui-radius-xs)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[11.5px] font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {isProbing ? bi('Đang kiểm tra...', 'Testing...') : bi('Test Connection', 'Test Connection')}
                  </button>
                  <button
                    type="button"
                    data-testid="bridge-open-m16-btn"
                    onClick={() => {
                      setBridgeMenuOpen(false);
                      navigate('M16_SELF_HEALTH');
                    }}
                    className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] text-[11.5px] font-medium text-[var(--text-primary)] cursor-pointer"
                  >
                    {bi('Tự Chẩn đoán (M16) →', 'Self-Health (M16) →')}
                  </button>
                </div>
              </div>
            )}
          </div>

          {sidebarHidden && (
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Command Palette (Ctrl+K)"
              className="h-7 px-2 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <SfMagnifyingGlass size={13} />
              <kbd className="font-mono-tech text-[10px]">Ctrl+K</kbd>
            </button>
          )}

          <div
            data-testid="commandbar-utility-cluster"
            className="inline-flex items-center gap-0.5 p-0.5 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] shrink-0"
          >
          <div ref={palettePopoverRef} className="relative">
            <button
              type="button"
              data-testid="quick-palette-trigger"
              onClick={() => setPaletteMenuOpen((v) => !v)}
              aria-expanded={paletteMenuOpen}
              aria-label={bi('Chọn tông màu & phong cách', 'Choose theme & color palette')}
              title={`${currentPalette.name} — ${bi('Đổi nhanh 9 tông màu, Sáng/Tối & hiệu ứng', 'Quick switch 9 palettes, Light/Dark & motion')}`}
              className={`group inline-flex items-center justify-center h-8 px-2 rounded-[var(--ui-radius-xs)] text-[12px] font-medium transition-all duration-200 whitespace-nowrap cursor-pointer ${
                paletteMenuOpen
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span
                aria-hidden="true"
                className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                style={{ backgroundColor: currentPalette.swatches[1] }}
              />
              <span
                className={`overflow-hidden transition-all duration-200 ${
                  paletteMenuOpen
                    ? 'max-w-[130px] opacity-100 ml-1.5'
                    : 'max-w-0 opacity-0 ml-0 group-hover:max-w-[130px] group-hover:opacity-100 group-hover:ml-1.5 group-focus-visible:max-w-[130px] group-focus-visible:opacity-100 group-focus-visible:ml-1.5'
                }`}
              >
                {currentPalette.name}
              </span>
            </button>

            {paletteMenuOpen && (
              <div
                role="dialog"
                data-testid="quick-palette-popover"
                aria-label={bi('Bảng chọn nhanh tông màu', 'Quick theme & palette selector')}
                className="absolute right-0 top-full mt-2 w-[336px] rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl p-3 space-y-3 z-50"
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
                  <div>
                    <div className="text-[13px] font-bold text-[var(--text-primary)]">
                      {bi('Tông màu & Cá tính', 'Theme & Personalities')}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-muted)]">
                      {bi('9 bảng màu · đổi tức thì toàn hệ thống', '9 curated palettes · instant live switch')}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="quick-theme-mode-toggle"
                    onClick={toggleDarkLight}
                    className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] text-[12px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {resolvedTheme === 'dark' ? (
                      <>
                        <Sun className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                        <span>{bi('Nền sáng', 'Light')}</span>
                      </>
                    ) : (
                      <>
                        <Moon className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                        <span>{bi('Nền tối', 'Dark')}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* 9 Palette Grid */}
                <div className="grid grid-cols-1 gap-1 max-h-[280px] overflow-y-auto pr-0.5">
                  {PALETTE_PRESETS.map((preset) => {
                    const active = settings.palette === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`quick-palette-${preset.id}`}
                        onClick={() => updateSettings({ palette: preset.id })}
                        className={`w-full px-2.5 py-2 rounded-[var(--ui-radius-xs)] border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--bg-elevated)] border-[var(--accent-primary)]'
                            : 'bg-[var(--bg-canvas)] border-transparent hover:border-[var(--border-hairline)] hover:bg-[var(--bg-hover)]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="flex items-center -space-x-1 shrink-0">
                            {preset.swatches.map((hex, i) => (
                              <span
                                key={`${preset.id}-${i}`}
                                className="w-3.5 h-3.5 rounded-full border border-black/30"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[12.5px] font-semibold text-[var(--text-primary)] truncate">
                              {preset.name}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] truncate">
                              {locale === 'en' ? preset.moodEn : preset.moodVi}
                            </div>
                          </div>
                        </div>
                        {active && <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                {/* Soft Rounded vs Sharp Architectural toggle */}
                <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-[var(--text-secondary)]">
                    {bi('Hình khối thẻ', 'Card geometry')}
                  </span>
                  <div className="inline-flex rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5">
                    <button
                      type="button"
                      data-testid="quick-surface-soft"
                      onClick={() => updateSettings({ surfaceStyle: 'soft' })}
                      className={`px-2.5 py-1 text-[11.5px] font-semibold rounded-[var(--ui-radius-xs)] cursor-pointer ${
                        settings.surfaceStyle === 'soft'
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {bi('Bo góc mềm', 'Soft')}
                    </button>
                    <button
                      type="button"
                      data-testid="quick-surface-sharp"
                      onClick={() => updateSettings({ surfaceStyle: 'sharp' })}
                      className={`px-2.5 py-1 text-[11.5px] font-semibold rounded-[var(--ui-radius-xs)] cursor-pointer ${
                        settings.surfaceStyle === 'sharp'
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {bi('Góc vuông', 'Sharp')}
                    </button>
                  </div>
                </div>
                {/* Quick Page Transition Selector */}
                <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5">
                      <SfMotionSparkle size={13} className="text-[var(--accent-primary)]" />
                      <span>{bi('Hiệu ứng chuyển cảnh & trỏ', 'Transitions & Glow')}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPaletteMenuOpen(false);
                        openSettings('appearance');
                      }}
                      className="font-mono-tech text-[10.5px] text-[var(--accent-kicker)] hover:underline cursor-pointer"
                    >
                      {bi('Tùy chỉnh →', 'Customize →')}
                    </button>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {PAGE_TRANSITION_PRESETS.map((preset) => {
                      const active = settings.pageTransition === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-testid={`quick-transition-${preset.id}`}
                          onClick={() =>
                            updateSettings({
                              pageTransition: preset.id,
                              ...(preset.id !== 'none' && settings.reducedMotion ? { reducedMotion: false } : {}),
                            })
                          }
                          title={locale === 'en' ? preset.nameEn : preset.nameVi}
                          className={`h-7 px-1 font-mono-tech text-[10px] font-semibold rounded-[var(--ui-radius-xs)] border truncate cursor-pointer transition-colors ${
                            active
                              ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                              : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {preset.previewBadge}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          <span aria-hidden="true" className="w-px h-4 bg-[var(--border-hairline)]" />

          <button type="button" data-testid="commandbar-reports-shortcut" onClick={() => navigate('M11_REPORTS')} title={bi('Mở Studio Xuất bản Báo cáo toàn hệ thống', 'Open System Report Publishing Studio')} className={`inline-flex items-center justify-center h-7 px-2 rounded-[var(--ui-radius-xs)] text-[11.5px] font-medium transition-all duration-200 whitespace-nowrap cursor-pointer ${activeModule === 'M11_REPORTS' ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-semibold' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'}`}><FileText className="w-3.5 h-3.5 shrink-0" /><span className="ml-1.5 hidden lg:inline">{bi('Báo cáo', 'Reports')}</span></button>
          <span aria-hidden="true" className="w-px h-4 bg-[var(--border-hairline)]" />
          <GlobalKillSwitchButton />

          <span aria-hidden="true" className="w-px h-4 bg-[var(--border-hairline)]" />

          <button
            type="button"
            data-testid="commandbar-assistant-toggle"
            onClick={toggleAssistant}
            aria-pressed={assistantOpen}
            aria-label="RON-SHO Assistant (Alt+A)"
            title="RON-SHO Workspace Agent (Alt+A)"
            className={`group inline-flex items-center justify-center h-7 px-2 rounded-[var(--ui-radius-xs)] text-[11.5px] font-medium transition-all duration-200 whitespace-nowrap cursor-pointer ${
              assistantOpen
                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-semibold'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            <StewardGlyph size={15} />
            <span className="ml-1.5">Assistant</span>
            {proactiveAlertCount > 0 && (
              <span
                data-testid="commandbar-proactive-badge"
                className="ml-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--data-coral)] text-white font-mono-tech text-[9.5px] font-bold inline-flex items-center justify-center tabular-nums"
              >
                {proactiveAlertCount}
              </span>
            )}
          </button>

          <span aria-hidden="true" className="w-px h-4 bg-[var(--border-hairline)]" />

          <button
            type="button"
            onClick={() => setInspectorOpen(!inspectorOpen)}
            aria-label={t('nav.inspector')}
            title={`${t('nav.inspector')} (])`}
            className={`group inline-flex items-center justify-center h-7 px-2 rounded-[var(--ui-radius-xs)] text-[11.5px] font-medium transition-all duration-200 whitespace-nowrap cursor-pointer ${
              inspectorOpen
                ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] font-semibold'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            <SfSidebarRight size={14} />
            <span
              className={`overflow-hidden transition-all duration-200 ${
                inspectorOpen
                  ? 'max-w-[90px] opacity-100 ml-1.5'
                  : 'max-w-0 opacity-0 ml-0 group-hover:max-w-[90px] group-hover:opacity-100 group-hover:ml-1.5 group-focus-visible:max-w-[90px] group-focus-visible:opacity-100 group-focus-visible:ml-1.5'
              }`}
            >
              {t('nav.inspector')}
            </span>
          </button>
        </div>
        </div>
      </div>
    </header>
  );
};
