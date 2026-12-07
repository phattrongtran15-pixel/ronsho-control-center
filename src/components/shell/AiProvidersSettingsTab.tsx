import React, { useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../../state/WorkspaceContext';
import { useI18n } from '../../i18n/I18nContext';
import type { RoutingMode } from '../../core/aiGateway';

export const AiProvidersSettingsTab: React.FC = () => {
  const { bi } = useI18n();
  const {
    aiSettings,
    providerPingMap,
    updateProvider,
    addCustomProvider,
    deleteProvider,
    moveProviderPriority,
    setRoutingMode,
    pingProvider,
  } = useWorkspace();

  const [revealedKeys, setRevealedKeys] = useState<Record<string, boolean>>({});
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customBaseUrl, setCustomBaseUrl] = useState('');
  const [customApiKey, setCustomApiKey] = useState('');
  const [customModelsCsv, setCustomModelsCsv] = useState('gpt-4o-mini, gpt-4o');

  const orderedProviders = aiSettings.fallbackOrder
    .map((id) => aiSettings.providers.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => !!p);

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim() || !customBaseUrl.trim()) return;
    addCustomProvider({
      name: customName,
      baseUrl: customBaseUrl,
      apiKey: customApiKey,
      modelsCsv: customModelsCsv,
    });
    setCustomName('');
    setCustomBaseUrl('');
    setCustomApiKey('');
    setCustomModelsCsv('gpt-4o-mini, gpt-4o');
    setShowCustomForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Security Warning: Prefer Server AI Platform / B05 over browser localStorage */}
      <div
        role="note"
        data-testid="byok-localstorage-warning"
        className="p-3.5 border border-[var(--status-warn)] bg-[var(--status-warn-bg)] space-y-1"
      >
        <div className="text-[12.5px] font-bold text-[var(--status-warn)]">
          {bi(
            'Khuyến nghị bảo mật: Ưu tiên dùng Server AI Platform / B05 Secret Vault',
            'Security Recommendation: Prefer Server AI Platform / B05 Secret Vault'
          )}
        </div>
        <p className="text-[12px] text-[var(--text-secondary)] leading-relaxed">
          {bi(
            'Không khuyến nghị lưu API Key sản xuất trên localStorage trình duyệt (có thể bị đọc bởi tiện ích mở rộng hoặc XSS cùng nguồn). Hãy cấu hình khóa trên Server AI Platform / B05 để trình duyệt không giữ bí mật; khi cần xóa sạch khóa cục bộ, dùng nút Xóa cache cục bộ trong Cài đặt → Dữ liệu.',
            'Storing production API keys in browser localStorage is discouraged (accessible to same-origin scripts/extensions). Prefer configuring credentials on the Server AI Platform / B05 Secret Vault so no secret lives in the browser; use Settings → Data → Clear Local Cache to wipe all local ronsho_* keys.'
          )}
        </p>
      </div>

      {/* Intro & Local-Only BYOK Fallback Note */}
      <div className="p-4 border border-[var(--border-strong)] bg-[var(--bg-surface)] space-y-1.5">
        <div className="flex items-center gap-2 text-[14px] font-bold text-[var(--text-primary)]">
          <Sparkles className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
          <span>{bi('Multi-Provider AI & Chuỗi dự phòng (BYOK Trình duyệt — Dự phòng tĩnh)', 'Multi-Provider AI & Fallback Chain (Browser BYOK — Static Fallback)')}</span>
        </div>
        <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
          {bi(
            'Chế độ dự phòng tĩnh: API Key nhập tại đây chỉ lưu tạm trong localStorage trình duyệt và gọi thẳng tới Provider (khi không dùng Server AI Platform / B05). Nếu Provider 1 gặp lỗi 429 hoặc timeout, hệ thống tự động chuyển sang Provider kế tiếp.',
            'Static fallback mode: API keys entered here are stored in browser localStorage and call providers directly (only when Server AI Platform / B05 is unavailable). On HTTP 429 or timeout, routing automatically falls back down your priority chain.'
          )}
        </p>
      </div>

      {/* Default Model Routing Mode */}
      <section className="space-y-2.5">
        <div className="text-[13px] font-semibold text-[var(--text-muted)]">
          {bi('Chế độ định tuyến mặc định (Model Routing)', 'Default Model Routing Mode')}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(
            [
              {
                id: 'auto' as RoutingMode,
                title: 'Auto (Fast ↔ Reasoning)',
                desc: bi('Tự chọn Fast cho câu ngắn, Reasoning cho phân tích sâu', 'Auto-picks Fast for Q&A, Reasoning for deep tasks'),
              },
              {
                id: 'fast' as RoutingMode,
                title: bi('Nhanh (Fast Tier)', 'Fast Tier'),
                desc: bi('Phản hồi tốc độ cao, tiết kiệm quota miễn phí', 'Low-latency replies, free-tier quota friendly'),
              },
              {
                id: 'reasoning' as RoutingMode,
                title: bi('Suy luận (Reasoning Tier)', 'Reasoning Tier'),
                desc: bi('Tối đa độ sâu kiến trúc & đối soát kiểm toán', 'Maximum depth for audits & architecture'),
              },
            ] as const
          ).map((mode) => {
            const active = aiSettings.routingMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setRoutingMode(mode.id)}
                className={`p-3 border text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="text-[13.5px] font-bold text-[var(--text-primary)]">{mode.title}</div>
                <div className="text-[12px] text-[var(--text-muted)] mt-0.5">{mode.desc}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Fallback Chain Summary + Add Custom Provider Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
        <div className="space-y-0.5">
          <div className="text-[13px] font-semibold text-[var(--text-primary)]">
            {bi('Danh sách Provider & Thứ tự dự phòng (Fallback Chain)', 'Providers & Fallback Priority Chain')}
          </div>
          <div className="text-[12.5px] font-mono-tech text-[var(--text-muted)]">
            {orderedProviders
              .filter((p) => p.enabled)
              .map((p, idx) => `${idx + 1}. ${p.name.split(' ')[0]}`)
              .join('  →  ') || bi('Chưa bật Provider nào', 'No enabled providers')}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCustomForm((v) => !v)}
          className="min-h-[44px] md:min-h-[34px] px-3 border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[13px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{bi('Thêm OpenAI-Compatible Custom', 'Add Custom Provider')}</span>
        </button>
      </div>

      {/* Add Custom Provider Form */}
      {showCustomForm && (
        <form
          onSubmit={handleAddCustom}
          className="p-4 border border-[var(--accent-primary)] bg-[var(--bg-surface)] space-y-3"
        >
          <div className="text-[13.5px] font-bold text-[var(--text-primary)]">
            {bi('Thêm nhà cung cấp OpenAI-Compatible mới', 'New OpenAI-Compatible Custom Provider')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-[12.5px]">
              <span className="text-[var(--text-muted)]">{bi('Tên Provider', 'Provider Name')}</span>
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="VD: Together AI / Local Ollama / LM Studio"
                className="w-full h-10 px-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13.5px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-[12.5px]">
              <span className="text-[var(--text-muted)]">Base URL</span>
              <input
                type="url"
                required
                value={customBaseUrl}
                onChange={(e) => setCustomBaseUrl(e.target.value)}
                placeholder="https://api.example.com/v1"
                className="w-full h-10 px-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12.5px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-[12.5px]">
              <span className="text-[var(--text-muted)]">API Key</span>
              <input
                type="password"
                value={customApiKey}
                onChange={(e) => setCustomApiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full h-10 px-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12.5px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>
            <label className="space-y-1 text-[12.5px]">
              <span className="text-[var(--text-muted)]">{bi('Danh sách Model ID (cách nhau dấu phẩy)', 'Model IDs (comma-separated)')}</span>
              <input
                type="text"
                value={customModelsCsv}
                onChange={(e) => setCustomModelsCsv(e.target.value)}
                placeholder="model-fast, model-reasoning"
                className="w-full h-10 px-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12.5px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCustomForm(false)}
              className="min-h-[40px] px-3 border border-[var(--border-hairline)] text-[13px] text-[var(--text-secondary)] cursor-pointer"
            >
              {bi('Hủy', 'Cancel')}
            </button>
            <button
              type="submit"
              className="min-h-[40px] px-4 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[13px] font-bold cursor-pointer"
            >
              {bi('Lưu Provider', 'Save Provider')}
            </button>
          </div>
        </form>
      )}

      {/* Provider Cards List */}
      <div className="space-y-3">
        {orderedProviders.map((provider, idx) => {
          const ping = providerPingMap[provider.id];
          const isRevealed = !!revealedKeys[provider.id];
          return (
            <div
              key={provider.id}
              data-testid={`provider-card-${provider.id}`}
              className={`p-4 border bg-[var(--bg-surface)] space-y-3 ${
                provider.enabled ? 'border-[var(--border-strong)]' : 'border-[var(--border-hairline)] opacity-75'
              }`}
            >
              {/* Card Header: Priority + Name + Toggle + Move Up/Down + Delete */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono-tech text-[12px] font-bold text-[var(--accent-kicker)] shrink-0">
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold text-[var(--text-primary)] truncate">
                      {provider.name}
                    </div>
                    {provider.notes && (
                      <div className="text-[12px] text-[var(--text-muted)] truncate">{provider.notes}</div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => moveProviderPriority(provider.id, 'up')}
                    disabled={idx === 0}
                    aria-label={bi(`Đưa ${provider.name} lên ưu tiên cao hơn`, `Move ${provider.name} up`)}
                    className="min-h-[44px] min-w-[44px] md:min-h-[30px] md:min-w-[30px] border border-[var(--border-hairline)] inline-flex items-center justify-center disabled:opacity-30 hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveProviderPriority(provider.id, 'down')}
                    disabled={idx === orderedProviders.length - 1}
                    aria-label={bi(`Đưa ${provider.name} xuống ưu tiên thấp hơn`, `Move ${provider.name} down`)}
                    className="min-h-[44px] min-w-[44px] md:min-h-[30px] md:min-w-[30px] border border-[var(--border-hairline)] inline-flex items-center justify-center disabled:opacity-30 hover:bg-[var(--bg-hover)] cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={provider.enabled}
                    aria-label={bi(`Bật/tắt ${provider.name}`, `Toggle ${provider.name}`)}
                    onClick={() => updateProvider(provider.id, { enabled: !provider.enabled })}
                    className={`min-h-[44px] md:min-h-[30px] px-2.5 border text-[12px] font-semibold cursor-pointer ${
                      provider.enabled
                        ? 'border-[var(--data-emerald)] text-[var(--data-emerald)] bg-[var(--bg-canvas)]'
                        : 'border-[var(--border-hairline)] text-[var(--text-muted)] bg-[var(--bg-canvas)]'
                    }`}
                  >
                    {provider.enabled ? bi('Đang bật', 'Enabled') : bi('Đang tắt', 'Disabled')}
                  </button>
                  {provider.kind === 'openai-compatible' && (
                    <button
                      type="button"
                      onClick={() => deleteProvider(provider.id)}
                      aria-label={bi(`Xóa ${provider.name}`, `Delete ${provider.name}`)}
                      className="min-h-[44px] min-w-[44px] md:min-h-[30px] md:min-w-[30px] border border-[var(--border-hairline)] text-[var(--data-coral)] inline-flex items-center justify-center hover:bg-[var(--bg-hover)] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Fields: API Key + Base URL */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor={`key-${provider.id}`}
                    className="block text-[12px] text-[var(--text-muted)]"
                  >
                    API Key ({bi('lưu cục bộ', 'local only')})
                  </label>
                  <div className="flex items-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] focus-within:border-[var(--accent-primary)]">
                    <input
                      id={`key-${provider.id}`}
                      type={isRevealed ? 'text' : 'password'}
                      value={provider.apiKey}
                      onChange={(e) => updateProvider(provider.id, { apiKey: e.target.value })}
                      placeholder={
                        provider.kind === 'gemini'
                          ? 'AIza...'
                          : provider.kind === 'groq'
                            ? 'gsk_...'
                            : 'sk-...'
                      }
                      className="flex-1 min-w-0 h-9 px-2.5 bg-transparent font-mono-tech text-[12.5px] text-[var(--text-primary)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedKeys((prev) => ({ ...prev, [provider.id]: !prev[provider.id] }))
                      }
                      aria-label={isRevealed ? bi('Ẩn API Key', 'Hide API Key') : bi('Hiện API Key', 'Reveal API Key')}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor={`url-${provider.id}`}
                    className="block text-[12px] text-[var(--text-muted)]"
                  >
                    Base URL
                  </label>
                  <input
                    id={`url-${provider.id}`}
                    type="text"
                    value={provider.baseUrl}
                    onChange={(e) => updateProvider(provider.id, { baseUrl: e.target.value })}
                    className="w-full h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Fast & Reasoning Model Selectors + Test Ping */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 items-end">
                <label className="space-y-1 text-[12px]">
                  <span className="text-[var(--text-muted)]">{bi('Model Nhanh (Fast)', 'Fast Model')}</span>
                  <input
                    type="text"
                    value={provider.fastModel}
                    onChange={(e) => updateProvider(provider.id, { fastModel: e.target.value })}
                    className="w-full h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </label>

                <label className="space-y-1 text-[12px]">
                  <span className="text-[var(--text-muted)]">{bi('Model Suy luận (Reasoning)', 'Reasoning Model')}</span>
                  <input
                    type="text"
                    value={provider.reasoningModel}
                    onChange={(e) => updateProvider(provider.id, { reasoningModel: e.target.value })}
                    className="w-full h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </label>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void pingProvider(provider.id)}
                    disabled={ping?.status === 'pinging'}
                    className="min-h-[44px] md:min-h-[36px] px-3 border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[12.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Activity className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    <span>
                      {ping?.status === 'pinging'
                        ? bi('Đang ping...', 'Pinging...')
                        : bi('Test Ping', 'Test Ping')}
                    </span>
                  </button>

                  {ping?.result && (
                    <span
                      className={`font-mono-tech text-[11.5px] truncate ${
                        ping.result.ok ? 'text-[var(--data-emerald)]' : 'text-[var(--data-coral)]'
                      }`}
                    >
                      {ping.result.ok && <Check className="w-3 h-3 inline mr-0.5" />}
                      {ping.result.message}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
