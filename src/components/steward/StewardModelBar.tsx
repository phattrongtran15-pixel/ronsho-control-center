import React, { useMemo, useState } from 'react';
import { Pencil, Plus, RefreshCw, SlidersHorizontal, Wifi } from 'lucide-react';
import { useSteward } from '../../state/StewardContext';
import type { ModelSelectionProfile } from '../../data/aiPlatform';
import { StewardProviderQuickForm } from './StewardProviderQuickForm';

const PROFILE_OPTIONS: Array<{ id: ModelSelectionProfile; label: string }> = [
  { id: 'auto', label: 'Tự động (Auto)' },
  { id: 'fast', label: 'Nhanh (Fast)' },
  { id: 'reasoning', label: 'Suy luận sâu' },
  { id: 'coding', label: 'Lập trình (Code)' },
  { id: 'local_private', label: 'Nội bộ (Local)' },
  { id: 'manual', label: 'Chọn tay (Manual)' },
];

const TEMP_PRESETS: Array<{ value: number; label: string }> = [
  { value: 0.2, label: 'Chính xác (0.2)' },
  { value: 0.5, label: 'Cân bằng (0.5)' },
  { value: 0.8, label: 'Sáng tạo (0.8)' },
];

interface StewardModelBarProps {
  temperature: number;
  onTemperatureChange: (val: number) => void;
}

export const StewardModelBar: React.FC<StewardModelBarProps> = ({
  temperature,
  onTemperatureChange,
}) => {
  const {
    platformConfig,
    selectedModelProfile,
    manualModelId,
    setModelSelection,
    testProviderConnection,
    discoverProviderModels,
    updateRoutingPolicy,
    upsertProvider,
    removeProvider,
    platformSaving,
  } = useSteward();

  const [optionsOpen, setOptionsOpen] = useState(false);
  const [providerFormMode, setProviderFormMode] = useState<'closed' | 'add' | 'edit'>('closed');
  const [actionBusy, setActionBusy] = useState<'test' | 'discover' | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  const providers = platformConfig.providers;
  const models = platformConfig.models;

  // Determine currently active provider from manualModelId, preferredProviderId, or globalDefaultModelId
  const activeModelRecord = useMemo(() => {
    const targetId = manualModelId || platformConfig.routing.globalDefaultModelId;
    return models.find((m) => m.id === targetId) ?? models[0] ?? null;
  }, [manualModelId, models, platformConfig.routing.globalDefaultModelId]);

  const [selectedProviderId, setSelectedProviderId] = useState<string>(
    () => platformConfig.routing.preferredProviderId ?? activeModelRecord?.providerId ?? providers[0]?.id ?? ''
  );

  // Keep selectedProviderId valid if config reloads
  const effectiveProviderId = useMemo(() => {
    if (providers.some((p) => p.id === selectedProviderId)) {
      return selectedProviderId;
    }
    return activeModelRecord?.providerId ?? providers[0]?.id ?? '';
  }, [providers, selectedProviderId, activeModelRecord]);

  const effectiveProvider = useMemo(
    () => providers.find((p) => p.id === effectiveProviderId) ?? null,
    [providers, effectiveProviderId]
  );

  const providerModels = useMemo(
    () =>
      models.filter(
        (m) => m.providerId === effectiveProviderId && m.enabled && m.modelType !== 'embedding'
      ),
    [models, effectiveProviderId]
  );

  const handleProviderChange = (nextProviderId: string) => {
    setSelectedProviderId(nextProviderId);
    setStatusFeedback(null);
    const matchingModels = models.filter((m) => m.providerId === nextProviderId && m.enabled);
    if (matchingModels.length > 0) {
      setModelSelection('manual', matchingModels[0].id);
      void updateRoutingPolicy({
        preferredProviderId: nextProviderId,
        globalDefaultModelId: matchingModels[0].id,
      });
    } else {
      setModelSelection('auto', null);
      void updateRoutingPolicy({ preferredProviderId: nextProviderId });
    }
  };

  const handleModelChange = (nextVal: string) => {
    setStatusFeedback(null);
    if (nextVal === '__AUTO__') {
      setModelSelection('auto', null);
    } else {
      setModelSelection('manual', nextVal);
    }
  };

  const handleTestProvider = async () => {
    if (!effectiveProviderId || actionBusy) return;
    setActionBusy('test');
    setStatusFeedback(null);
    try {
      const res = await testProviderConnection(effectiveProviderId);
      setStatusFeedback(
        res.ok
          ? `Kết nối OK (${res.status}${res.latencyMs ? ` · ${res.latencyMs}ms` : ''})`
          : `Lỗi kết nối: ${res.detail || res.status}`
      );
    } finally {
      setActionBusy(null);
    }
  };

  const handleDiscoverModels = async () => {
    if (!effectiveProviderId || actionBusy) return;
    setActionBusy('discover');
    setStatusFeedback(null);
    try {
      const res = await discoverProviderModels(effectiveProviderId);
      setStatusFeedback(
        res.ok
          ? res.note || 'Đã cập nhật danh sách Model mới nhất.'
          : `Không quét được Model: ${res.error || 'UNKNOWN'}`
      );
    } finally {
      setActionBusy(null);
    }
  };

  const currentModelValue =
    selectedModelProfile === 'manual' && manualModelId && providerModels.some((m) => m.id === manualModelId)
      ? manualModelId
      : '__AUTO__';

  return (
    <div
      data-testid="steward-model-bar"
      className="px-3.5 sm:px-4 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/55 space-y-2.5"
    >
      {/* Row 1: Inline Provider + Model + Options toggle (clean wrap on mobile, 0 overflow) */}
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2 items-center">
        {/* Provider Selector */}
        <div className="flex items-center gap-2 min-w-0">
          <label
            htmlFor="steward-provider-select"
            className="text-[11.5px] font-semibold text-[var(--text-muted)] shrink-0"
          >
            Nhà cung cấp:
          </label>
          <select
            id="steward-provider-select"
            data-testid="steward-provider-select"
            value={effectiveProviderId}
            onChange={(e) => handleProviderChange(e.target.value)}
            className="flex-1 min-w-0 h-9 sm:h-8 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] sm:text-[12px] font-medium text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
          >
            {providers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.displayName} ({p.connectionStatus === 'LIVE' ? 'LIVE' : p.connectionStatus})
              </option>
            ))}
          </select>
        </div>

        {/* Model Selector */}
        <div className="flex items-center gap-2 min-w-0">
          <label
            htmlFor="steward-model-select"
            className="text-[11.5px] font-semibold text-[var(--text-muted)] shrink-0"
          >
            Model:
          </label>
          <select
            id="steward-model-select"
            data-testid="steward-model-select"
            value={currentModelValue}
            onChange={(e) => handleModelChange(e.target.value)}
            className="flex-1 min-w-0 h-9 sm:h-8 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] sm:text-[12px] font-medium text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
          >
            <option value="__AUTO__">Tự động theo Router ({selectedModelProfile})</option>
            {providerModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName} ({m.id})
              </option>
            ))}
          </select>
        </div>

        {/* Options Toggle Button */}
        <button
          type="button"
          data-testid="steward-options-toggle"
          onClick={() => setOptionsOpen((v) => !v)}
          aria-expanded={optionsOpen}
          className={`h-9 sm:h-8 px-3 rounded-lg border text-[12.5px] sm:text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
            optionsOpen
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)]'
              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Tùy chọn</span>
        </button>
      </div>

      {/* Row 2 (Collapsible): Routing Profile, Temperature, Fallback Toggles & Provider Actions */}
      {optionsOpen && (
        <div
          data-testid="steward-options-panel"
          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 pb-20 md:pb-3 space-y-3"
        >
          {/* Routing Profile */}
          <div className="space-y-1.5">
            <div className="text-[11.5px] font-semibold text-[var(--text-muted)]">
              Chế độ định tuyến (Routing Profile)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PROFILE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setModelSelection(opt.id, opt.id === 'manual' ? manualModelId : null)}
                  className={`h-8 px-2.5 rounded-lg border text-[12px] font-medium transition-colors cursor-pointer ${
                    selectedModelProfile === opt.id
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Temperature Presets */}
          <div className="space-y-1.5">
            <div className="text-[11.5px] font-semibold text-[var(--text-muted)]">
              Độ sáng tạo (Temperature: {temperature.toFixed(1)})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TEMP_PRESETS.map((tp) => (
                <button
                  key={tp.value}
                  type="button"
                  onClick={() => onTemperatureChange(tp.value)}
                  className={`h-8 px-2.5 rounded-lg border text-[12px] font-medium transition-colors cursor-pointer ${
                    Math.abs(temperature - tp.value) < 0.05
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tp.label}
                </button>
              ))}
            </div>
          </div>

          {/* Routing Priority + Governance Switches */}
          <div className="space-y-1.5 pt-1 border-t border-[var(--border-hairline)]/70">
            <div className="text-[11.5px] font-semibold text-[var(--text-muted)]">
              Ưu tiên tối ưu (Routing Priority)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'quality', label: 'Chất lượng' },
                  { id: 'latency', label: 'Tốc độ' },
                  { id: 'cost', label: 'Tiết kiệm (0đ)' },
                  { id: 'privacy', label: 'Bảo mật nội bộ' },
                ] as const
              ).map((pr) => (
                <button
                  key={pr.id}
                  type="button"
                  disabled={platformSaving}
                  onClick={() => void updateRoutingPolicy({ priority: pr.id })}
                  className={`h-8 px-2.5 rounded-lg border text-[12px] font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                    platformConfig.routing.priority === pr.id
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {pr.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 border-t border-[var(--border-hairline)]/70">
            <label className="flex items-center gap-2 text-[12.5px] text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={platformConfig.routing.allowAutoFallbackToPaid}
                disabled={platformSaving}
                onChange={(e) => void updateRoutingPolicy({ allowAutoFallbackToPaid: e.target.checked })}
                className="w-4 h-4 accent-[var(--accent-primary)] rounded"
              />
              <span>Cho phép Fallback sang Model trả phí</span>
            </label>

            <label className="flex items-center gap-2 text-[12.5px] text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={platformConfig.routing.blockSensitiveCloudTransfer}
                disabled={platformSaving}
                onChange={(e) => void updateRoutingPolicy({ blockSensitiveCloudTransfer: e.target.checked })}
                className="w-4 h-4 accent-[var(--accent-primary)] rounded"
              />
              <span>Chặn gửi dữ liệu nhạy cảm ra Cloud</span>
            </label>

            <label className="flex items-center gap-2 text-[12.5px] text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={platformConfig.routing.requireIndependentReview}
                disabled={platformSaving}
                onChange={(e) => void updateRoutingPolicy({ requireIndependentReview: e.target.checked })}
                className="w-4 h-4 accent-[var(--accent-primary)] rounded"
              />
              <span>Yêu cầu kiểm định độc lập (GP-07)</span>
            </label>
          </div>

          {/* Quick Actions for Selected Provider */}
          {effectiveProvider && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]/70">
              <div className="text-[11.5px] font-mono-tech text-[var(--text-muted)] truncate">
                {effectiveProvider.baseUrl || effectiveProvider.adapterType}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="steward-add-provider-btn"
                  onClick={() => setProviderFormMode(providerFormMode === 'add' ? 'closed' : 'add')}
                  className="h-8 px-2.5 rounded-lg border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/10 text-[var(--accent-kicker)] hover:bg-[var(--accent-primary)]/20 text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm nhà cung cấp</span>
                </button>
                <button
                  type="button"
                  data-testid="steward-edit-provider-btn"
                  onClick={() => setProviderFormMode(providerFormMode === 'edit' ? 'closed' : 'edit')}
                  className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[12px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                  <span>Sửa</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleTestProvider()}
                  disabled={actionBusy !== null}
                  className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[12px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{actionBusy === 'test' ? 'Đang test...' : 'Test kết nối'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDiscoverModels()}
                  disabled={actionBusy !== null}
                  className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[12px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 text-[var(--accent-primary)] ${actionBusy === 'discover' ? 'animate-spin' : ''}`} />
                  <span>{actionBusy === 'discover' ? 'Đang quét...' : 'Quét Model'}</span>
                </button>
              </div>
            </div>
          )}

          {providerFormMode !== 'closed' && (
            <StewardProviderQuickForm
              initialProvider={providerFormMode === 'edit' ? effectiveProvider : null}
              saving={platformSaving}
              onSave={upsertProvider}
              onDelete={removeProvider}
              onClose={() => setProviderFormMode('closed')}
              onSavedSuccess={(savedId, msg) => {
                setProviderFormMode('closed');
                if (savedId) setSelectedProviderId(savedId);
                setStatusFeedback(msg);
              }}
            />
          )}

          {statusFeedback && (
            <div className="text-[12px] font-mono-tech text-[var(--accent-kicker)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-lg px-2.5 py-1.5">
              {statusFeedback}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
