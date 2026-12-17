import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Settings2, Sparkles } from 'lucide-react';
import { useSteward } from '../../state/StewardContext';
import { useSettings } from '../../state/SettingsContext';
import { resolveModelRoute, type ModelSelectionProfile } from '../../data/aiPlatform';

interface ModelSelectorMenuProps {
  compact?: boolean;
  align?: 'left' | 'right';
}

const PROFILE_OPTIONS: Array<{
  id: Exclude<ModelSelectionProfile, 'manual'>;
  label: string;
  hint: string;
}> = [
  { id: 'auto', label: 'Auto Model', hint: 'Tự chọn theo năng lực, quyền & ưu tiên định tuyến' },
  { id: 'fast', label: 'Fast', hint: 'Ưu tiên độ trễ thấp cho thao tác nhanh' },
  { id: 'reasoning', label: 'Reasoning', hint: 'Ưu tiên model suy luận sâu & phân tích' },
  { id: 'coding', label: 'Coding', hint: 'Ưu tiên cấu trúc kỹ thuật, hợp đồng & mã nguồn' },
  { id: 'vision', label: 'Vision', hint: 'Model hỗ trợ đọc hình ảnh / sơ đồ' },
  { id: 'local_private', label: 'Local / Private', hint: 'Chỉ chạy cục bộ (không gửi dữ liệu lên Cloud)' },
];

export const ModelSelectorMenu: React.FC<ModelSelectorMenuProps> = ({
  compact = false,
  align = 'right',
}) => {
  const {
    platformConfig,
    selectedModelProfile,
    manualModelId,
    setModelSelection,
    interactionMode,
    lastResolvedMode,
    activeAgentId,
    lastExecutionMeta,
  } = useSteward();
  const { openSettings } = useSettings();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const providerMap = useMemo(
    () => new Map(platformConfig.providers.map((p) => [p.id, p])),
    [platformConfig.providers]
  );

  // Only show registered + enabled models whose provider is also enabled
  const selectableModels = useMemo(
    () =>
      platformConfig.models.filter((m) => {
        if (!m.enabled || m.modelType === 'embedding') return false;
        const prov = providerMap.get(m.providerId);
        return Boolean(prov && prov.enabled);
      }),
    [platformConfig.models, providerMap]
  );

  const previewRoute = useMemo(
    () =>
      resolveModelRoute({
        config: platformConfig,
        profile: selectedModelProfile,
        requestedModelId: manualModelId,
        taskType: interactionMode === 'AUTO' ? lastResolvedMode : interactionMode,
        agentId: activeAgentId,
      }),
    [activeAgentId, interactionMode, lastResolvedMode, manualModelId, platformConfig, selectedModelProfile]
  );

  const currentLabel = useMemo(() => {
    if (selectedModelProfile === 'manual' && manualModelId) {
      const m = selectableModels.find((item) => item.id === manualModelId);
      return m?.displayName || manualModelId;
    }
    return PROFILE_OPTIONS.find((p) => p.id === selectedModelProfile)?.label || 'Auto Model';
  }, [manualModelId, selectableModels, selectedModelProfile]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        data-testid="model-selector-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Chọn Model AI: ${currentLabel}`}
        className={`inline-flex items-center gap-1.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'h-7 px-2 text-[11.5px]' : 'h-8 px-2.5 text-[12px]'
        }`}
      >
        <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
        <span className="font-medium max-w-[140px] truncate">{currentLabel}</span>
        <ChevronDown className="w-3 h-3 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="dialog"
          data-testid="model-selector-popover"
          aria-label="Chọn chế độ định tuyến hoặc Model thủ công"
          className={`absolute bottom-full mb-2 w-[310px] rounded-[var(--ui-radius)] bg-[var(--bg-elevated)] border border-[var(--border-strong)] shadow-2xl z-50 overflow-hidden ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {/* Live Route Preview */}
          <div className="px-3 py-2.5 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
              <span>Định tuyến hiện tại</span>
              <span className="font-mono-tech text-[10.5px] text-[var(--accent-kicker)]">
                {previewRoute.ok ? previewRoute.selectedProvider?.connectionStatus ?? 'UNKNOWN' : 'BLOCKED'}
              </span>
            </div>
            <div className="text-[12px] font-semibold text-[var(--text-primary)] truncate mt-0.5">
              {previewRoute.ok && previewRoute.selectedModel
                ? `${previewRoute.selectedModel.displayName} · ${previewRoute.selectedProvider?.displayName}`
                : previewRoute.blockedReason || 'Chưa có Model khả dụng'}
            </div>
            {lastExecutionMeta && (
              <div className="font-mono-tech text-[10px] text-[var(--text-muted)] mt-1 truncate">
                Lượt gần nhất: {lastExecutionMeta.executedModel} ({lastExecutionMeta.latencyMs}ms)
              </div>
            )}
          </div>

          <div className="max-h-[300px] overflow-y-auto p-1.5 space-y-2">
            {/* Smart Profiles */}
            <div>
              <div className="px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                Chế độ định tuyến (Model Profiles)
              </div>
              <div className="space-y-0.5">
                {PROFILE_OPTIONS.map((prof) => {
                  const active = selectedModelProfile === prof.id;
                  return (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() => {
                        setModelSelection(prof.id, null);
                        setOpen(false);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-[var(--ui-radius-xs)] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--bg-hover)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[12px] font-semibold truncate">{prof.label}</div>
                        <div className="text-[10.5px] text-[var(--text-muted)] truncate">{prof.hint}</div>
                      </div>
                      {active && <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Registered & Enabled Models */}
            <div className="pt-1.5 border-t border-[var(--border-hairline)]">
              <div className="px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)] flex items-center justify-between">
                <span>Model đã đăng ký & bật</span>
                <span className="font-mono-tech tabular-nums">{selectableModels.length}</span>
              </div>
              {selectableModels.length === 0 ? (
                <div className="px-2.5 py-2 text-[11.5px] text-[var(--text-muted)]">
                  Chưa có Model nào được bật trong Model Registry.
                </div>
              ) : (
                <div className="space-y-0.5">
                  {selectableModels.map((model) => {
                    const prov = providerMap.get(model.providerId);
                    const active = selectedModelProfile === 'manual' && manualModelId === model.id;
                    return (
                      <button
                        key={`${model.providerId}::${model.id}`}
                        type="button"
                        onClick={() => {
                          setModelSelection('manual', model.id);
                          setOpen(false);
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-[var(--ui-radius-xs)] text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--bg-hover)] text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-canvas)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[12px] font-semibold truncate">{model.displayName}</div>
                          <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">
                            {prov?.displayName} · {model.availability}
                          </div>
                        </div>
                        {active && <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Footer link to AI Platform Settings */}
          <div className="p-1.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                openSettings('ai-providers');
              }}
              className="w-full px-2.5 py-1.5 rounded-[var(--ui-radius-xs)] text-[11.5px] font-medium text-[var(--accent-kicker)] hover:bg-[var(--bg-hover)] flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Settings2 className="w-3.5 h-3.5" />
                <span>Cấu hình Provider, Model & Routing</span>
              </span>
              <span>→</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
