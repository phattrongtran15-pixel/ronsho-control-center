import React, { useState } from 'react';
import { Check, Layers, RotateCcw, Sliders, Sparkles } from 'lucide-react';
import { useSteward } from '../../../state/StewardContext';
import { ASSISTANT_INTERACTION_MODES, type AssistantInteractionMode } from '../../../data/stewardWorkspace';
import type { ModeAuthorityType, ModeProcessDefinition } from '../../../utils/modeRegistry';

interface ModeStudioPanelProps {
  onFlash?: (msg: string) => void;
}

const AUTHORITY_META: Record<ModeAuthorityType, { label: string; cls: string }> = {
  T1_READ: { label: 'T1 · Chỉ đọc', cls: 'border-sky-500/40 bg-sky-500/10 text-sky-400' },
  T2_SAFE_EXEC: { label: 'T2 · Thực thi an toàn', cls: 'border-amber-500/40 bg-amber-500/10 text-amber-400' },
  GP07_AUDIT: { label: 'GP-07 · Kiểm định', cls: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400' },
};

export const ModeStudioPanel: React.FC<ModeStudioPanelProps> = ({ onFlash }) => {
  const {
    modeStudioConfig,
    updateModeStudioConfig,
    resetModeStudioConfig,
    setInteractionMode,
  } = useSteward();

  const [selectedId, setSelectedId] = useState<ModeProcessDefinition['id']>(
    modeStudioConfig.modes[0]?.id ?? 'ASK'
  );

  const selected =
    modeStudioConfig.modes.find((m) => m.id === selectedId) ?? modeStudioConfig.modes[0];

  const patchMode = (id: ModeProcessDefinition['id'], patch: Partial<ModeProcessDefinition>) => {
    const nextModes = modeStudioConfig.modes.map((m) => (m.id === id ? { ...m, ...patch } : m));
    updateModeStudioConfig({ ...modeStudioConfig, modes: nextModes });
  };

  const handleDefaultModeChange = (mode: AssistantInteractionMode) => {
    updateModeStudioConfig({ ...modeStudioConfig, defaultMode: mode });
    setInteractionMode(mode);
    onFlash?.(`Đã đặt Mode mặc định sang ${mode}`);
  };

  return (
    <section
      data-testid="settings-panel-mode-studio"
      className="mt-6 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-hairline)] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--accent-primary)]" />
            <h5 className="text-[15px] font-bold text-[var(--text-primary)]">
              Mode Studio &amp; Định tuyến AUTO theo Demand (SSOT)
            </h5>
          </div>
          <p className="text-[12px] text-[var(--text-secondary)] mt-1">
            Mặc định dùng AUTO tự chọn Mode theo nhu cầu; AI được phép tự nâng Mode chỉ-đọc khi AUTO đoán lệch và anh Ron có thể chỉnh quy trình từng Mode tại đây.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetModeStudioConfig();
            onFlash?.('Đã khôi phục cấu hình Mode Studio mặc định (AUTO)');
          }}
          className="h-8 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] text-[11.5px] font-mono-tech text-[var(--text-secondary)] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Khôi phục mặc định</span>
        </button>
      </div>

      {/* Global AUTO Controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-1.5">
          <div className="text-[11px] font-mono-tech uppercase text-[var(--text-muted)]">Mode mặc định</div>
          <select
            data-testid="mode-studio-default-select"
            value={modeStudioConfig.defaultMode}
            onChange={(e) => handleDefaultModeChange(e.target.value as AssistantInteractionMode)}
            className="w-full h-9 px-2.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13px] text-[var(--text-primary)] outline-none"
          >
            {ASSISTANT_INTERACTION_MODES.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} — {m.shortVi}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() =>
            updateModeStudioConfig({
              ...modeStudioConfig,
              autoRouteEnabled: !modeStudioConfig.autoRouteEnabled,
            })
          }
          className="text-left rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-2 cursor-pointer"
        >
          <div>
            <div className="text-[12px] font-semibold text-[var(--text-primary)]">Định tuyến 0-Token</div>
            <div className="text-[11px] text-[var(--text-muted)]">Khớp từ khóa &amp; ý định tức thì</div>
          </div>
          <span
            className={`px-2 py-1 rounded font-mono-tech text-[10.5px] font-bold ${
              modeStudioConfig.autoRouteEnabled
                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
            }`}
          >
            {modeStudioConfig.autoRouteEnabled ? 'ON' : 'OFF'}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            updateModeStudioConfig({
              ...modeStudioConfig,
              allowAiAutoUpgradeMode: !modeStudioConfig.allowAiAutoUpgradeMode,
            })
          }
          className="text-left rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 flex items-center justify-between gap-2 cursor-pointer"
        >
          <div>
            <div className="text-[12px] font-semibold text-[var(--text-primary)] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent-kicker)]" />
              <span>AI tự đổi Mode khi lệch</span>
            </div>
            <div className="text-[11px] text-[var(--text-muted)]">Tự nâng chỉ-đọc, xin phép khi ghi</div>
          </div>
          <span
            className={`px-2 py-1 rounded font-mono-tech text-[10.5px] font-bold ${
              modeStudioConfig.allowAiAutoUpgradeMode
                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
            }`}
          >
            {modeStudioConfig.allowAiAutoUpgradeMode ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>

      {/* Mode List + Process Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-4 space-y-1.5">
          {modeStudioConfig.modes.map((m) => {
            const active = m.id === selected?.id;
            return (
              <button
                key={m.id}
                type="button"
                data-testid={`mode-studio-item-${m.id}`}
                onClick={() => setSelectedId(m.id)}
                className={`w-full text-left rounded-lg border px-3 py-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--bg-hover)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[11.5px] font-bold text-[var(--accent-kicker)]">
                    {m.id}
                  </span>
                  <span className={`px-1.5 py-0.5 rounded border font-mono-tech text-[9.5px] ${AUTHORITY_META[m.type].cls}`}>
                    {AUTHORITY_META[m.type].label}
                  </span>
                </div>
                <div className="text-[12px] font-semibold text-[var(--text-primary)] mt-0.5">{m.labelVi}</div>
                <div className="text-[10.5px] text-[var(--text-muted)] truncate">{m.description}</div>
              </button>
            );
          })}
        </div>

        {selected && (
          <div className="lg:col-span-8 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[var(--accent-primary)]" />
                <span className="font-mono-tech text-[13px] font-bold text-[var(--text-primary)]">
                  ID: {selected.id}
                </span>
                <span className="text-[12px] text-[var(--text-secondary)]">· {selected.labelVi}</span>
              </div>
              <button
                type="button"
                onClick={() => patchMode(selected.id, { enabled: !selected.enabled })}
                className={`h-7 px-2.5 rounded font-mono-tech text-[10.5px] font-bold border inline-flex items-center gap-1 cursor-pointer ${
                  selected.enabled
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                    : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                }`}
              >
                <Check className="w-3 h-3" />
                <span>{selected.enabled ? 'ĐANG BẬT' : 'ĐANG TẮT'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block space-y-1">
                <span className="text-[11px] font-mono-tech uppercase text-[var(--text-muted)]">Type (Nhóm quyền)</span>
                <select
                  value={selected.type}
                  onChange={(e) => patchMode(selected.id, { type: e.target.value as ModeAuthorityType })}
                  className="w-full h-9 px-2.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[12.5px] text-[var(--text-primary)]"
                >
                  <option value="T1_READ">T1_READ (Chỉ đọc / Phân tích)</option>
                  <option value="GP07_AUDIT">GP07_AUDIT (Kiểm thử / Phản biện)</option>
                  <option value="T2_SAFE_EXEC">T2_SAFE_EXEC (Thực thi an toàn)</option>
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-mono-tech uppercase text-[var(--text-muted)]">
                  Trần vòng lặp (Max Loops)
                </span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={selected.maxLoops}
                  onChange={(e) => patchMode(selected.id, { maxLoops: Math.max(1, Math.min(10, Number(e.target.value) || 3)) })}
                  className="w-full h-9 px-2.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[12.5px] font-mono-tech text-[var(--text-primary)]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] font-mono-tech uppercase text-[var(--text-muted)]">Description (Mô tả vai trò)</span>
              <textarea
                rows={2}
                value={selected.description}
                onChange={(e) => patchMode(selected.id, { description: e.target.value })}
                className="w-full p-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[12.5px] text-[var(--text-primary)]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-mono-tech uppercase text-[var(--text-muted)]">
                Trigger Keywords (phân cách bằng dấu phẩy — dùng cho AUTO)
              </span>
              <input
                type="text"
                value={selected.triggerKeywords.join(', ')}
                onChange={(e) =>
                  patchMode(selected.id, {
                    triggerKeywords: e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full h-9 px-2.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[12.5px] text-[var(--text-primary)]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-mono-tech uppercase text-[var(--text-muted)]">
                Flow (Quy trình từng bước — mỗi dòng 1 bước)
              </span>
              <textarea
                rows={4}
                value={selected.flowSteps.join('\n')}
                onChange={(e) =>
                  patchMode(selected.id, {
                    flowSteps: e.target.value
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                className="w-full p-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[12px] font-mono-tech text-[var(--text-primary)]"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--text-muted)]">
              <span>Auto-Switch cho phép: {selected.autoSwitchTargets.join(', ') || 'Không'}</span>
              <span className="font-mono-tech">
                Tools: {selected.allowTools ? 'ON' : 'OFF'} · Write: {selected.allowWrite ? 'GUARDED' : 'OFF'}
              </span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
