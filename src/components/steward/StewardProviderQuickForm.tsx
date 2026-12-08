import React, { useState } from 'react';
import { Plus, Save, Trash2, X } from 'lucide-react';
import type {
  AiAdapterType,
  AiAuthMethod,
  AiProviderRecord,
  AiProviderType,
} from '../../data/aiPlatform';

interface QuickPreset {
  id: string;
  label: string;
  displayName: string;
  providerType: AiProviderType;
  adapterType: AiAdapterType;
  baseUrl: string;
  authMethod: AiAuthMethod;
  credentialRef: string;
  isLocalPrivate: boolean;
  isPaidCloud: boolean;
}

const QUICK_PRESETS: QuickPreset[] = [
  {
    id: 'openrouter',
    label: 'OpenRouter',
    displayName: 'OpenRouter Cloud',
    providerType: 'openrouter',
    adapterType: 'openai_chat_completions',
    baseUrl: 'https://openrouter.ai/api/v1',
    authMethod: 'credential_ref',
    credentialRef: 'OPENROUTER_API_KEY',
    isLocalPrivate: false,
    isPaidCloud: true,
  },
  {
    id: 'openai',
    label: 'OpenAI',
    displayName: 'OpenAI API',
    providerType: 'openai',
    adapterType: 'openai_chat_completions',
    baseUrl: 'https://api.openai.com/v1',
    authMethod: 'credential_ref',
    credentialRef: 'OPENAI_API_KEY',
    isLocalPrivate: false,
    isPaidCloud: true,
  },
  {
    id: 'ollama',
    label: 'Ollama Local',
    displayName: 'Ollama Local (:11434)',
    providerType: 'ollama',
    adapterType: 'ollama_native',
    baseUrl: 'http://127.0.0.1:11434',
    authMethod: 'local_endpoint',
    credentialRef: '',
    isLocalPrivate: true,
    isPaidCloud: false,
  },
  {
    id: 'lmstudio',
    label: 'LM Studio',
    displayName: 'LM Studio Local (:1234)',
    providerType: 'lm_studio',
    adapterType: 'openai_chat_completions',
    baseUrl: 'http://127.0.0.1:1234/v1',
    authMethod: 'local_endpoint',
    credentialRef: '',
    isLocalPrivate: true,
    isPaidCloud: false,
  },
];

interface FormValues {
  displayName: string;
  providerType: AiProviderType;
  adapterType: AiAdapterType;
  baseUrl: string;
  authMethod: AiAuthMethod;
  credentialRef: string;
  isLocalPrivate: boolean;
  isPaidCloud: boolean;
}

function buildValidatedProvider(
  v: FormValues,
  existing: AiProviderRecord | null
): { ok: true; record: AiProviderRecord } | { ok: false; error: string } {
  const name = v.displayName.trim();
  const url = v.baseUrl.trim();
  const ref = v.credentialRef.trim().toUpperCase();
  if (!name) return { ok: false, error: 'Vui lòng nhập Tên nhà cung cấp.' };
  if (!url) return { ok: false, error: 'Vui lòng nhập Base URL hợp lệ.' };
  if (v.authMethod === 'credential_ref' && !/^[A-Z][A-Z0-9_]{2,63}$/.test(ref)) {
    return { ok: false, error: 'Tên biến môi trường Key phải IN HOA (ví dụ OPENAI_API_KEY, không nhập raw secret).' };
  }
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28);
  const id = existing?.id ?? `prov-custom-${slug || 'ai'}-${Date.now().toString(36).slice(-4)}`;
  return {
    ok: true,
    record: {
      id,
      displayName: name,
      providerType: v.providerType,
      adapterType: v.adapterType,
      baseUrl: url,
      authMethod: v.authMethod,
      credentialRef: v.authMethod === 'credential_ref' ? ref : '',
      connectionStatus: existing?.connectionStatus ?? 'NOT_CONNECTED',
      supportedCapabilities: existing?.supportedCapabilities ?? ['chat'],
      rateLimitNote: existing?.rateLimitNote ?? 'Cấu hình trực tiếp từ M17 Chat',
      timeoutMs: existing?.timeoutMs ?? 30000,
      lastHealthCheckUtc: existing?.lastHealthCheckUtc ?? null,
      lastLatencyMs: existing?.lastLatencyMs ?? null,
      lastError: null,
      enabled: true,
      evidenceRef: existing?.evidenceRef ?? 'M17_INLINE_PROVIDER_FORM',
      isPaidCloud: v.isPaidCloud,
      isLocalPrivate: v.isLocalPrivate,
      builtIn: existing?.builtIn ?? false,
    },
  };
}

const ProviderFieldsGrid: React.FC<{
  values: FormValues;
  onChange: (patch: Partial<FormValues>) => void;
}> = ({ values, onChange }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
    <label className="space-y-1 text-[11.5px] text-[var(--text-muted)]">
      <span>Tên hiển thị</span>
      <input
        type="text"
        value={values.displayName}
        onChange={(e) => onChange({ displayName: e.target.value })}
        placeholder="Ví dụ: OpenRouter Free / Ollama Local"
        className="w-full h-9 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
      />
    </label>
    <label className="space-y-1 text-[11.5px] text-[var(--text-muted)]">
      <span>Loại Adapter</span>
      <select
        value={values.adapterType}
        onChange={(e) => onChange({ adapterType: e.target.value as AiAdapterType })}
        className="w-full h-9 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
      >
        <option value="openai_chat_completions">OpenAI Compatible (/chat/completions)</option>
        <option value="ollama_native">Ollama Native (/api/chat)</option>
        <option value="gemini_sdk">Google Gemini SDK</option>
        <option value="anthropic_messages">Anthropic Messages</option>
        <option value="ronsho_bridge">RON-SHO Bridge</option>
      </select>
    </label>
    <label className="space-y-1 text-[11.5px] text-[var(--text-muted)] sm:col-span-2">
      <span>Base URL</span>
      <input
        type="text"
        value={values.baseUrl}
        onChange={(e) => onChange({ baseUrl: e.target.value })}
        placeholder="https://openrouter.ai/api/v1 hoặc http://127.0.0.1:11434"
        className="w-full h-9 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[12.5px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
      />
    </label>
    <label className="space-y-1 text-[11.5px] text-[var(--text-muted)]">
      <span>Xác thực</span>
      <select
        value={values.authMethod}
        onChange={(e) => onChange({ authMethod: e.target.value as AiAuthMethod })}
        className="w-full h-9 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
      >
        <option value="credential_ref">Biến môi trường Server (An toàn)</option>
        <option value="local_endpoint">Local Endpoint (Không cần Key)</option>
      </select>
    </label>
    {values.authMethod === 'credential_ref' && (
      <label className="space-y-1 text-[11.5px] text-[var(--text-muted)]">
        <span>Tên biến môi trường Key (.env)</span>
        <input
          type="text"
          value={values.credentialRef}
          onChange={(e) => onChange({ credentialRef: e.target.value })}
          placeholder="Ví dụ: OPENROUTER_API_KEY"
          className="w-full h-9 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[12.5px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
        />
      </label>
    )}
  </div>
);

interface StewardProviderQuickFormProps {
  initialProvider?: AiProviderRecord | null;
  saving: boolean;
  onSave: (provider: AiProviderRecord) => Promise<{ ok: boolean; error?: string }>;
  onDelete?: (providerId: string) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
  onSavedSuccess: (providerId: string, msg: string) => void;
}

export const StewardProviderQuickForm: React.FC<StewardProviderQuickFormProps> = ({
  initialProvider = null,
  saving,
  onSave,
  onDelete,
  onClose,
  onSavedSuccess,
}) => {
  const isEditing = Boolean(initialProvider);
  const [values, setValues] = useState<FormValues>({
    displayName: initialProvider?.displayName ?? '',
    providerType: initialProvider?.providerType ?? 'openai_compatible',
    adapterType: initialProvider?.adapterType ?? 'openai_chat_completions',
    baseUrl: initialProvider?.baseUrl ?? '',
    authMethod: initialProvider?.authMethod ?? 'credential_ref',
    credentialRef: initialProvider?.credentialRef ?? '',
    isLocalPrivate: initialProvider?.isLocalPrivate ?? false,
    isPaidCloud: initialProvider?.isPaidCloud ?? false,
  });
  const [formError, setFormError] = useState<string | null>(null);
  const patchValues = (patch: Partial<FormValues>) => setValues((prev) => ({ ...prev, ...patch }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const built = buildValidatedProvider(values, initialProvider);
    if (!built.ok) {
      setFormError(built.error);
      return;
    }
    const res = await onSave(built.record);
    if (!res.ok) {
      setFormError(res.error || 'Không lưu được nhà cung cấp.');
      return;
    }
    onSavedSuccess(
      built.record.id,
      isEditing ? `Đã cập nhật "${built.record.displayName}".` : `Đã thêm "${built.record.displayName}" — bấm Quét Model hoặc Test.`
    );
  };

  const handleDelete = async () => {
    if (!initialProvider || !onDelete || initialProvider.builtIn) return;
    if (!window.confirm(`Xác nhận xóa nhà cung cấp "${initialProvider.displayName}"?`)) return;
    const res = await onDelete(initialProvider.id);
    if (!res.ok) setFormError(res.error || 'Không xóa được nhà cung cấp.');
    else onSavedSuccess('', `Đã xóa nhà cung cấp "${initialProvider.displayName}".`);
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} data-testid="steward-provider-quick-form" className="rounded-xl border border-[var(--accent-primary)]/45 bg-[var(--bg-canvas)] p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[12.5px] font-bold text-[var(--text-primary)] inline-flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          <span>{isEditing ? `Sửa: ${initialProvider?.displayName}` : 'Thêm Nhà cung cấp AI mới'}</span>
        </div>
        <button type="button" onClick={onClose} aria-label="Đóng" className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"><X className="w-4 h-4" /></button>
      </div>
      {!isEditing && (
        <div className="flex flex-wrap gap-1.5">
          {QUICK_PRESETS.map((p) => (
            <button key={p.id} type="button" onClick={() => { patchValues(p); setFormError(null); }} className="h-7 px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] text-[11.5px] font-medium text-[var(--text-secondary)] cursor-pointer">+ Mẫu {p.label}</button>
          ))}
        </div>
      )}
      <ProviderFieldsGrid values={values} onChange={patchValues} />
      <div className="flex flex-wrap items-center gap-4 text-[12px] text-[var(--text-primary)]">
        <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={values.isLocalPrivate} onChange={(e) => patchValues({ isLocalPrivate: e.target.checked })} className="w-4 h-4 accent-[var(--accent-primary)] rounded" /><span>Nội bộ (Local)</span></label>
        <label className="inline-flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={values.isPaidCloud} onChange={(e) => patchValues({ isPaidCloud: e.target.checked })} className="w-4 h-4 accent-[var(--accent-primary)] rounded" /><span>Cloud trả phí</span></label>
      </div>
      {formError && <div className="text-[12px] text-[var(--data-coral)] bg-[var(--data-coral)]/10 border border-[var(--data-coral)]/30 rounded-lg px-2.5 py-1.5">{formError}</div>}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {isEditing && !initialProvider?.builtIn && onDelete ? (
          <button type="button" disabled={saving} onClick={() => void handleDelete()} className="h-9 px-3 rounded-lg border border-[var(--data-coral)]/40 text-[var(--data-coral)] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"><Trash2 className="w-3.5 h-3.5" /><span>Xóa</span></button>
        ) : (
          <span className="text-[11px] text-[var(--text-muted)]">Không lưu API Key thô lên trình duyệt.</span>
        )}
        <div className="flex items-center gap-2">
          <button type="button" onClick={onClose} className="h-9 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[12px] font-medium text-[var(--text-secondary)] cursor-pointer">Hủy</button>
          <button type="submit" disabled={saving} data-testid="steward-provider-save-btn" className="h-9 px-3.5 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"><Save className="w-3.5 h-3.5" /><span>{saving ? 'Đang lưu...' : isEditing ? 'Lưu' : 'Thêm'}</span></button>
        </div>
      </div>
    </form>
  );
};
