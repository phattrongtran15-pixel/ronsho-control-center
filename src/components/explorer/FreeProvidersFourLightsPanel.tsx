import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Cpu,
  KeyRound,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  CANONICAL_FREE_PROVIDERS_ENV,
  CANONICAL_TASK_PROFILES,
  FREE_PROVIDERS_BRIDGE_PATH,
  FREE_PROVIDERS_PROXY_PATH,
  FREE_PROVIDERS_SCHEMA_ID,
  formatSavedTokensCount,
  getLightStateStyle,
  type FreeProvidersApiResponse,
  type FreeProvidersStatusPayload,
} from '../../data/freeProvidersStatus';
import { useAiosAdapter } from '../../state/AiosAdapterContext';
import { isLocalBridgeOrigin } from '../../adapters/aiosProxyUtils';

export interface FreeProvidersFourLightsPanelProps {
  /** Compact 2-column layout for Settings Center (04. Model Routing); full 4-column layout for Self-Health LIVE (M16) */
  variant?: 'full' | 'compact';
  /** Optional external refresh counter (e.g. synced with M16 Test Connection / Run Full Self-Check) */
  refreshSignal?: number;
}

const LEGEND_ITEMS = [
  { state: 'ONLINE' as const, label: 'ONLINE (Xanh)' },
  { state: 'COOLDOWN_429' as const, label: 'COOLDOWN_429 (Vàng)' },
  { state: 'NO_KEY' as const, label: 'NO_KEY (Xám)' },
  { state: 'DEGRADED' as const, label: 'DEGRADED (Đỏ)' },
] as const;

export const FreeProvidersFourLightsPanel: React.FC<FreeProvidersFourLightsPanelProps> = ({
  variant = 'full',
  refreshSignal = 0,
}) => {
  const { config } = useAiosAdapter();
  const [loading, setLoading] = useState(true);
  const [response, setResponse] = useState<FreeProvidersApiResponse | null>(null);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      const trimmedBaseUrl = config.baseUrl?.trim() ?? '';
      if (trimmedBaseUrl && (/^https:\/\//i.test(trimmedBaseUrl) || isLocalBridgeOrigin(trimmedBaseUrl))) {
        headers['X-AIOS-Target-URL'] = trimmedBaseUrl;
      }
      if (config.apiKey.trim()) {
        headers['X-API-Key'] = config.apiKey.trim();
      }
      if (config.bearerToken.trim()) {
        headers['Authorization'] = config.bearerToken.trim().startsWith('Bearer ')
          ? config.bearerToken.trim()
          : `Bearer ${config.bearerToken.trim()}`;
      }

      const res = await fetch(FREE_PROVIDERS_PROXY_PATH, {
        method: 'GET',
        headers,
      });
      const json = (await res.json().catch(() => null)) as FreeProvidersApiResponse | null;
      if (json && typeof json === 'object' && 'truth_state' in json) {
        setResponse(json);
      } else {
        setResponse({
          ok: false,
          truth_state: 'ERROR',
          bridge_origin: '',
          endpoint: FREE_PROVIDERS_BRIDGE_PATH,
          latency_ms: null,
          fetched_at_utc: new Date().toISOString(),
          data: null,
          error: `Phản hồi không hợp lệ (HTTP ${res.status}) từ tuyến proxy read-only.`,
        });
      }
    } catch {
      setResponse({
        ok: false,
        truth_state: 'UNKNOWN',
        bridge_origin: '',
        endpoint: FREE_PROVIDERS_BRIDGE_PATH,
        latency_ms: null,
        fetched_at_utc: new Date().toISOString(),
        data: null,
        error: 'Không thể truy vấn tuyến proxy cục bộ tới Bridge :8001.',
      });
    } finally {
      setLoading(false);
    }
  }, [config.apiKey, config.baseUrl, config.bearerToken]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus, refreshSignal]);

  const payload: FreeProvidersStatusPayload | null = response?.data ?? null;
  const isLive = Boolean(response?.ok && payload);
  const lights = payload?.lights ?? [];
  const taskProfiles =
    payload?.task_profiles ?? CANONICAL_TASK_PROFILES.map((t) => t.id);

  const formattedCheckedAt = payload?.checked_at_utc
    ? new Date(payload.checked_at_utc).toLocaleString('vi-VN', {
        hour12: false,
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '—';

  return (
    <section
      data-testid={
        variant === 'compact'
          ? 'free-providers-4lights-routing'
          : 'free-providers-4lights-m16'
      }
      aria-label="Trạng thái 4 đèn nhà cung cấp AI miễn phí B05"
      className="rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-strong)] p-4 space-y-3.5"
    >
      {/* Header Strip */}
      <div className="flex flex-wrap items-start justify-between gap-2.5 pb-3 border-b border-[var(--border-hairline)]">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.11em] font-bold text-[var(--accent-kicker)]">
              {payload?.owner_block ?? 'B05'} · FREE PROVIDERS 4-LIGHTS
            </span>
            <span className="px-1.5 py-0.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[10px] text-[var(--text-secondary)]">
              {payload?.schema ?? FREE_PROVIDERS_SCHEMA_ID}
            </span>
            <span className="px-1.5 py-0.5 rounded-[var(--ui-radius-xs)] border border-emerald-500/35 bg-emerald-500/10 font-mono-tech text-[10px] font-semibold text-emerald-300">
              READ-ONLY · BRIDGE :8001
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[var(--text-secondary)]">
            <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
              GET {FREE_PROVIDERS_BRIDGE_PATH}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
              {payload?.boundary ?? 'AUX_API_OFFLOAD_ONLY_NOT_8788'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            data-testid="free-providers-truth-badge"
            className={`px-2 py-1 rounded-[var(--ui-radius-xs)] border font-mono-tech text-[10.5px] font-bold inline-flex items-center gap-1.5 ${
              isLive
                ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300'
                : response?.truth_state === 'ERROR'
                  ? 'border-[var(--data-coral)]/55 bg-[var(--data-coral)]/12 text-[var(--data-coral)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-muted)]'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                isLive
                  ? 'bg-emerald-400'
                  : response?.truth_state === 'ERROR'
                    ? 'bg-[var(--data-coral)]'
                    : 'bg-zinc-500'
              }`}
            />
            {loading && !response
              ? 'ĐANG ĐỌC...'
              : isLive
                ? `LIVE · ${response?.latency_ms ?? '—'}ms`
                : response?.truth_state ?? 'UNKNOWN'}
          </span>

          <button
            type="button"
            data-testid="free-providers-refresh-btn"
            onClick={() => void fetchStatus()}
            disabled={loading}
            className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-strong)] hover:border-[var(--accent-primary)] text-[11.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {/* KPI 1: Online Lights & 4-dot traffic bar */}
        <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] font-medium text-[var(--text-muted)]">
              Đèn trực tuyến (4 nhà cung cấp)
            </div>
            <div
              data-testid="free-providers-online-ratio"
              className="font-mono-tech text-[19px] font-bold text-[var(--text-primary)] tabular-nums mt-0.5"
            >
              {payload ? `${payload.online_providers}/${payload.total_providers}` : '—/4'}
            </div>
          </div>
          <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
            {(lights.length > 0
              ? lights
              : CANONICAL_FREE_PROVIDERS_ENV.map((p) => ({
                  provider_id: p.providerId,
                  display_name: p.canonicalName,
                  state: 'UNKNOWN' as const,
                  color: 'gray' as const,
                }))
            ).map((item) => {
              const st = getLightStateStyle(item.state, item.color);
              return (
                <span
                  key={item.provider_id}
                  title={`${item.display_name}: ${item.state}`}
                  className={`w-2.5 h-2.5 rounded-full ${st.dotClass}`}
                />
              );
            })}
          </div>
        </div>

        {/* KPI 2: Total Saved Tokens */}
        <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[var(--text-muted)]">
              Tổng token tiết kiệm
            </div>
            <div
              data-testid="free-providers-saved-tokens"
              className="font-mono-tech text-[19px] font-bold text-[var(--accent-kicker)] tabular-nums mt-0.5"
            >
              {payload ? formatSavedTokensCount(payload.total_saved_tokens) : 'UNKNOWN'}
            </div>
          </div>
          <Sparkles className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
        </div>

        {/* KPI 3: Bridge Timestamp & Origin */}
        <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[var(--text-muted)]">
              Cập nhật từ Bridge :8001
            </div>
            <div className="font-mono-tech text-[12.5px] font-semibold text-[var(--text-primary)] tabular-nums mt-1 truncate">
              {formattedCheckedAt}
            </div>
            <div className="font-mono-tech text-[10px] text-[var(--text-muted)] truncate">
              {response?.bridge_origin
                ? response.bridge_origin.replace(/^https?:\/\//, '')
                : 'Đang chờ Bridge...'}
            </div>
          </div>
          <Cpu className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
        </div>
      </div>

      {/* Error Banner (Truthful, Fail-Closed) */}
      {response && !response.ok && (
        <div className="p-3 rounded-[var(--ui-radius-xs)] bg-[var(--data-coral)]/10 border border-[var(--data-coral)]/40 flex items-start gap-2 text-[12px] text-[var(--data-coral)]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <div className="font-semibold">
              Chưa đọc được trạng thái 4 đèn từ Bridge :8001 ({response.truth_state})
            </div>
            <div className="text-[11.5px] opacity-90 mt-0.5">{response.error}</div>
          </div>
        </div>
      )}

      {/* 4 Provider Lights Grid */}
      <div
        className={`grid gap-2.5 ${
          variant === 'compact'
            ? 'grid-cols-1 md:grid-cols-2'
            : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4'
        }`}
      >
        {(lights.length > 0
          ? lights
          : CANONICAL_FREE_PROVIDERS_ENV.map((meta) => ({
              provider_id: meta.providerId,
              display_name: meta.canonicalName,
              state: 'UNKNOWN' as const,
              color: 'gray' as const,
              key_present: false,
              key_count: 0,
              cooldown_remaining_sec: 0,
              last_model: '',
              success_count: 0,
              error_count: 0,
              total_saved_tokens: 0,
              free_tier: meta.defaultFreeTier,
              env_vars: meta.envVarNames,
            }))
        ).map((light) => {
          const style = getLightStateStyle(light.state, light.color);
          return (
            <article
              key={light.provider_id}
              data-testid={`free-provider-light-${light.provider_id}`}
              data-light-state={light.state}
              data-light-color={style.color}
              className={`rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border ${style.ringClass} p-3 flex flex-col justify-between gap-2.5`}
            >
              <div className="space-y-2">
                {/* Light Lamp + Provider Name + State Badge */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      aria-hidden="true"
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${style.dotClass}`}
                    />
                    <span className="text-[13px] font-bold text-[var(--text-primary)] truncate">
                      {light.display_name}
                    </span>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded-[var(--ui-radius-xs)] border font-mono-tech text-[10px] font-bold shrink-0 ${style.badgeClass}`}
                  >
                    {style.labelVi}
                  </span>
                </div>

                {/* Env Var References ONLY (Zero secret storage) */}
                <div className="flex flex-wrap items-center gap-1">
                  <KeyRound className="w-3 h-3 text-[var(--text-muted)] shrink-0 mr-0.5" />
                  {light.env_vars.map((envName) => (
                    <code
                      key={envName}
                      className="px-1.5 py-0.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[10px] text-[var(--text-secondary)]"
                    >
                      {envName}
                    </code>
                  ))}
                </div>

                {/* Free Tier Info */}
                {light.free_tier && (
                  <p className="text-[11px] text-[var(--text-muted)] leading-snug line-clamp-2">
                    {light.free_tier}
                  </p>
                )}
              </div>

              {/* Per-Provider Telemetry Footer */}
              <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1 font-mono-tech text-[10.5px]">
                <div className="flex items-center justify-between gap-2 text-[var(--text-secondary)]">
                  <span>
                    Key: <strong className="text-[var(--text-primary)]">{light.key_present ? `${light.key_count} nạp` : '0 (NO_KEY)'}</strong>
                  </span>
                  <span className="tabular-nums">
                    Tiết kiệm: <strong className="text-[var(--accent-kicker)]">{formatSavedTokensCount(light.total_saved_tokens)}</strong>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[var(--text-muted)] tabular-nums">
                  <span>
                    OK: {light.success_count} · Lỗi: {light.error_count}
                  </span>
                  {light.cooldown_remaining_sec > 0 ? (
                    <span className="text-amber-300 font-semibold">
                      429: {Math.ceil(light.cooldown_remaining_sec)}s
                    </span>
                  ) : light.last_model ? (
                    <span className="truncate max-w-[130px]" title={light.last_model}>
                      {light.last_model}
                    </span>
                  ) : (
                    <span>color={style.color}</span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* 5 Task Profiles Strip + Legend */}
      <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--text-primary)]">
            <Layers className="w-3.5 h-3.5 text-[var(--accent-kicker)]" />
            <span>5 nhóm tác vụ offload ({taskProfiles.length})</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tech text-[10px] text-[var(--text-muted)]">
            {LEGEND_ITEMS.map((lg) => {
              const st = getLightStateStyle(lg.state);
              return (
                <span key={lg.state} className="inline-flex items-center gap-1">
                  <span className={`w-2 h-2 rounded-full ${st.dotClass}`} />
                  <span>{lg.label}</span>
                </span>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {CANONICAL_TASK_PROFILES.map((tp) => {
            const activeInBridge = taskProfiles.includes(tp.id);
            return (
              <div
                key={tp.id}
                data-testid={`free-provider-task-${tp.id}`}
                className={`p-2 rounded-[var(--ui-radius-xs)] border ${
                  activeInBridge
                    ? 'bg-[var(--bg-canvas)] border-[var(--border-strong)]'
                    : 'bg-[var(--bg-canvas)]/60 border-[var(--border-hairline)] opacity-70'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <code className="font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)]">
                    {tp.id}
                  </code>
                  <span className="font-mono-tech text-[9.5px] text-[var(--text-muted)]">
                    {tp.labelVi}
                  </span>
                </div>
                <div className="text-[10.5px] text-[var(--text-muted)] mt-1 leading-tight line-clamp-2">
                  {tp.hintVi}
                </div>
              </div>
            );
          })}
        </div>

        {/* Security & Zero-Secret Policy Strip */}
        <div className="flex items-start gap-2 text-[11px] text-[var(--text-muted)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] rounded-[var(--ui-radius-xs)] px-2.5 py-2">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            Chế độ chỉ đọc qua Bridge :8001 — không lưu khóa bí mật trên UI và không gọi trực tiếp API ngoài. Khóa API chỉ được nạp qua biến môi trường máy chủ:{' '}
            <code className="font-mono-tech text-[10.5px] text-[var(--text-secondary)]">
              GROQ_API_KEY, GEMINI_API_KEYS, OPENROUTER_API_KEY, CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID
            </code>
            .
          </span>
        </div>
      </div>
    </section>
  );
};
