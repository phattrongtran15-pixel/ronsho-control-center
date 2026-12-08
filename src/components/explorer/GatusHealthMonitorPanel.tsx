import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  HeartPulse,
  RefreshCw,
  Search,
  Server,
} from 'lucide-react';
import { useAiosAdapter } from '../../state/AiosAdapterContext';
import { useI18n } from '../../i18n/I18nContext';
import {
  CANONICAL_12_SERVICES,
  applyServicePingResult,
  createMockGatusHealthPayload,
  loadExplorerChecklist,
  saveExplorerChecklist,
  toggleChecklistItem,
  type ExplorerChecklistState,
  type GatusHealthPayload,
  type LiveServiceItem,
  type ServiceCategory,
  type ServicePingState,
} from '../../data/systemExplorer';

type CategoryFilter = 'ALL' | 'CORE_HEALTH' | 'AI_GATEWAY' | 'PRODUCT_MOBILE';

interface SynthesizedFallbackEndpoint {
  id?: string;
  port?: string;
  status?: string;
  latency_ms?: number | null;
  checked_at_utc?: string | null;
}

interface SynthesizedGatusFallback {
  synthesized?: boolean;
  source?: string;
  bridge_healthy?: boolean;
  gatus_url?: string;
  checked_at_utc?: string;
  endpoints?: SynthesizedFallbackEndpoint[];
}

function normalizeGatusStatus(raw: unknown): ServicePingState {
  if (raw === 'ONLINE' || raw === 'DEGRADED' || raw === 'OFFLINE' || raw === 'UNKNOWN') {
    return raw;
  }
  return 'UNKNOWN';
}

function isSynthesizedGatusFallback(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  return (
    obj.synthesized === true ||
    obj.source === 'bridge-health-fallback' ||
    !Array.isArray(obj.services)
  );
}

function buildPayloadFromSynthesizedFallback(raw: SynthesizedGatusFallback): GatusHealthPayload {
  const byId = new Map<string, SynthesizedFallbackEndpoint>();
  for (const ep of raw.endpoints ?? []) {
    if (ep?.id) byId.set(ep.id, ep);
  }
  return {
    gatus_url: raw.gatus_url ?? 'http://127.0.0.1:8767/',
    function_health_summary: {
      total_functions: null,
      healthy_count: null,
      degraded_count: null,
      failing_count: null,
      api_endpoint: 'http://127.0.0.1:8768/api/health/functions',
      checked_at_utc: raw.checked_at_utc ?? null,
    },
    services: CANONICAL_12_SERVICES.map((s) => {
      const ep = byId.get(s.id);
      return {
        ...s,
        uptimePercent: null,
        lastStatus: normalizeGatusStatus(ep?.status),
        lastLatencyMs: typeof ep?.latency_ms === 'number' ? ep.latency_ms : null,
        lastCheckedUtc: ep?.checked_at_utc ?? null,
        history: [],
      };
    }),
  };
}

function createUnknownSkeletonPayload(): GatusHealthPayload {
  return buildPayloadFromSynthesizedFallback({});
}

function matchesCategory(cat: ServiceCategory, filter: CategoryFilter): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'CORE_HEALTH') return cat === 'CORE' || cat === 'HEALTH';
  if (filter === 'AI_GATEWAY') return cat === 'AI_GATEWAY';
  return cat === 'PRODUCT' || cat === 'MOBILE_GRAPH';
}

export const GatusHealthMonitorPanel: React.FC = () => {
  const { bi } = useI18n();
  const { adapter, config, recordActionReceipt } = useAiosAdapter();
  const isLive = config.mode === 'LIVE';

  const [payload, setPayload] = useState<GatusHealthPayload | null>(() =>
    isLive ? null : createMockGatusHealthPayload()
  );
  const [sourceTag, setSourceTag] = useState<'aios_db' | 'mock' | 'unknown'>(isLive ? 'unknown' : 'mock');
  const [liveNotice, setLiveNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [pingingId, setPingingId] = useState<string | null>(null);
  const [lastPingBanner, setLastPingBanner] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('ALL');
  const [checklist, setChecklist] = useState<ExplorerChecklistState>(() => loadExplorerChecklist());

  const loadGatus = useCallback(async () => {
    setIsLoading(true);
    setPingingId(null);
    try {
      const env = await adapter.getGatusHealth();
      if (env.ok && env.data) {
        if (isSynthesizedGatusFallback(env.data)) {
          const fallback = env.data as unknown as SynthesizedGatusFallback;
          setPayload(buildPayloadFromSynthesizedFallback(fallback));
          setSourceTag('unknown');
          setLiveNotice(
            fallback.bridge_healthy
              ? bi(
                  'Bridge :8001 đang hoạt động (fallback qua /health) — /health/gatus chưa mở, các cổng khác giữ UNKNOWN theo TruthGuard.',
                  'Bridge :8001 is healthy (/health fallback) — /health/gatus is not exposed yet; unprobed ports stay UNKNOWN per TruthGuard.'
                )
              : bi(
                  'Bridge :8001 phản hồi ở trạng thái dự phòng (/health fallback) — các cổng chưa probe giữ UNKNOWN theo TruthGuard.',
                  'Bridge :8001 responded via /health fallback — unprobed ports stay UNKNOWN per TruthGuard.'
                )
          );
          return;
        }
        const safeServices = env.data.services.map((srv) => ({
          ...srv,
          lastStatus: normalizeGatusStatus(srv.lastStatus),
          history: Array.isArray(srv.history) ? srv.history : [],
        }));
        setPayload({ ...env.data, services: safeServices });
        setSourceTag(env.source);
        setLiveNotice(null);
      } else {
        setSourceTag('unknown');
        setLiveNotice(
          bi(
            'Bridge chưa mở endpoint GET /api/v2/aios-adapter/health/gatus — giữ trạng thái UNKNOWN theo TruthGuard.',
            'Bridge has not exposed GET /api/v2/aios-adapter/health/gatus — keeping UNKNOWN per TruthGuard.'
          )
        );
        setPayload(createUnknownSkeletonPayload());
      }
    } finally {
      setIsLoading(false);
    }
  }, [adapter, bi]);

  useEffect(() => {
    void loadGatus();
  }, [loadGatus]);

  const handlePingService = async (service: LiveServiceItem) => {
    setPingingId(service.id);
    try {
      const env = await adapter.pingService(service.id);
      if (env.data) {
        setPayload((prev) =>
          prev
            ? {
                ...prev,
                services: applyServicePingResult(prev.services, env.data!),
              }
            : prev
        );
        setLastPingBanner(env.data.detail_vi);
      } else if (env.error) {
        setLastPingBanner(env.error);
      }
    } finally {
      setPingingId(null);
    }
  };

  const handleToggleCheck = async (serviceId: string) => {
    const next = toggleChecklistItem(checklist, serviceId);
    setChecklist(next);
    saveExplorerChecklist(next);
    const isChecked = next.checkedIds.includes(serviceId);
    const env = await adapter.toggleExplorerChecklist({ item_id: serviceId, checked: isChecked });
    if (env.data) recordActionReceipt(env.data);
  };

  const services = payload?.services ?? [];
  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return services.filter((s) => {
      if (!matchesCategory(s.category, categoryFilter)) return false;
      if (q && !`${s.name} ${s.portLabel} ${s.url}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [services, searchQuery, categoryFilter]);

  const onlineCount = services.filter((s) => s.lastStatus === 'ONLINE').length;
  const degradedCount = services.filter((s) => s.lastStatus === 'DEGRADED' || s.lastStatus === 'OFFLINE').length;
  const unknownCount = services.filter((s) => s.lastStatus === 'UNKNOWN').length;
  const fnSummary = payload?.function_health_summary;
  const checkedServiceCount = services.filter((s) => checklist.checkedIds.includes(s.id)).length;

  return (
    <section className="space-y-3" data-testid="m16-gatus-monitor-panel">
      {/* Top Gatus + Function Health (:8768) + Checklist Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        <div className="rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.06em] text-[var(--text-muted)] flex items-center gap-1.5">
              <HeartPulse className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Gatus Health Monitor (:8767)</span>
            </div>
            <div className="mt-1 flex items-baseline gap-2 font-mono-tech">
              <span className="text-[18px] font-bold text-emerald-400 tabular-nums">
                {sourceTag === 'unknown' && onlineCount === 0 ? '—' : `${onlineCount}/${services.length}`}
              </span>
              <span className="text-[11px] text-[var(--text-secondary)]">
                {sourceTag === 'unknown'
                  ? onlineCount > 0
                    ? `${onlineCount} ONLINE · ${unknownCount} cổng chưa probe`
                    : `UNKNOWN (${unknownCount} cổng chưa probe)`
                  : degradedCount > 0
                    ? `${degradedCount} cảnh báo`
                    : 'Tất cả dịch vụ xanh'}
              </span>
            </div>
          </div>
          <button
            type="button"
            data-testid="gatus-refresh-btn"
            onClick={() => void loadGatus()}
            disabled={isLoading}
            className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{bi('Quét lại', 'Refresh')}</span>
          </button>
        </div>

        <div className="rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3">
          <div className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.06em] text-[var(--text-muted)] flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span>Function Health API (:8768)</span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 border border-emerald-500/35 text-emerald-300 font-bold tabular-nums">
              {fnSummary?.healthy_count !== null && fnSummary?.healthy_count !== undefined
                ? `${fnSummary.healthy_count.toLocaleString('vi-VN')} KHỎE`
                : '— KHỎE'}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-amber-500/12 border border-amber-500/35 text-amber-300 font-bold tabular-nums">
              {fnSummary?.degraded_count !== null && fnSummary?.degraded_count !== undefined
                ? `${fnSummary.degraded_count} CẢNH BÁO`
                : '— CẢNH BÁO'}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-rose-500/12 border border-rose-500/35 text-rose-300 font-bold tabular-nums">
              {fnSummary?.failing_count !== null && fnSummary?.failing_count !== undefined
                ? `${fnSummary.failing_count} LỖI`
                : '— LỖI'}
            </span>
          </div>
        </div>

        <div className="rounded-[var(--ui-radius-sm)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.06em] text-[var(--text-muted)]">
              {bi('Mục anh Ron đã tích kiểm tra', 'Ron Verified Checklist')}
            </div>
            <div className="mt-1 flex items-baseline gap-2 font-mono-tech">
              <span
                data-testid="gatus-checklist-count"
                className="text-[18px] font-bold text-[var(--accent-primary)] tabular-nums"
              >
                {checkedServiceCount} / {services.length}
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                ({checklist.checkedIds.length} toàn hệ thống)
              </span>
            </div>
          </div>
          <span
            className={`px-2 py-0.5 rounded-[4px] border font-mono-tech text-[10px] font-bold ${
              sourceTag === 'aios_db'
                ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300'
                : sourceTag === 'mock'
                  ? 'border-sky-500/40 bg-sky-500/12 text-sky-300'
                  : 'border-amber-500/45 bg-amber-500/12 text-amber-300'
            }`}
          >
            {sourceTag === 'aios_db' ? 'LIVE' : sourceTag === 'mock' ? 'MOCK' : 'UNKNOWN'}
          </span>
        </div>
      </div>

      {/* TruthGuard Notice when LIVE Bridge has not exposed /health/gatus yet */}
      {liveNotice && (
        <div
          role="status"
          data-testid="gatus-live-unknown-notice"
          className="px-3.5 py-2.5 rounded-[var(--ui-radius-xs)] border border-amber-500/45 bg-amber-500/10 text-[12px] text-amber-200 flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{liveNotice}</span>
        </div>
      )}

      {/* Last Live Ping Feedback */}
      {lastPingBanner && (
        <div
          role="status"
          data-testid="gatus-ping-feedback"
          className="px-3 py-2 rounded-[var(--ui-radius-xs)] border border-emerald-500/40 bg-emerald-500/10 text-[12px] text-emerald-200 flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11.5px]">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            {lastPingBanner}
          </span>
          <button
            type="button"
            onClick={() => setLastPingBanner(null)}
            className="text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'ALL', label: `Tất cả (${services.length})` },
              { id: 'CORE_HEALTH', label: 'Core & Health' },
              { id: 'AI_GATEWAY', label: 'AI Gateways' },
              { id: 'PRODUCT_MOBILE', label: 'Dự án & Mobile' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCategoryFilter(f.id)}
              className={`h-7 px-2.5 rounded-[var(--ui-radius-xs)] border font-mono-tech text-[11px] font-semibold cursor-pointer transition-colors ${
                categoryFilter === f.id
                  ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={bi('Lọc dịch vụ, cổng (:8767, :8001)...', 'Filter service or port...')}
            className="w-full h-7 pl-8 pr-2.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] focus:outline-none text-[11.5px] text-[var(--text-primary)]"
          />
        </div>
      </div>

      {/* 12 Live Services: Mobile Card List (< md) + Desktop Gatus Uptime Table (md+) */}
      <div className="md:hidden space-y-2.5">
        {filteredServices.map((srv) => {
          const checked = checklist.checkedIds.includes(srv.id);
          const isPinging = pingingId === srv.id;
          const statusBadge =
            srv.lastStatus === 'ONLINE'
              ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300'
              : srv.lastStatus === 'DEGRADED'
                ? 'border-amber-500/45 bg-amber-500/12 text-amber-300'
                : srv.lastStatus === 'OFFLINE'
                  ? 'border-rose-500/45 bg-rose-500/12 text-rose-300'
                  : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-muted)]';
          return (
            <div
              key={srv.id}
              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <label className="flex items-center gap-2.5 min-w-0 cursor-pointer">
                  <input
                    type="checkbox"
                    aria-label={`Tích kiểm tra ${srv.name}`}
                    checked={checked}
                    onChange={() => void handleToggleCheck(srv.id)}
                    className="w-4 h-4 accent-[var(--accent-primary)] rounded shrink-0"
                  />
                  <span className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                    {srv.order}. {srv.name}
                  </span>
                </label>
                <span className={`shrink-0 px-2 py-0.5 rounded border font-mono-tech text-[11px] font-bold ${statusBadge}`}>
                  {srv.portLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-hairline)]/60">
                <a
                  href={srv.tailscaleUrl ?? srv.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[12.5px] font-mono-tech text-[var(--accent-kicker)] truncate hover:underline"
                >
                  {srv.url}
                </a>
                {srv.canHttpPing ? (
                  <button
                    type="button"
                    onClick={() => void handlePingService(srv)}
                    disabled={isPinging}
                    className="h-9 px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12px] font-semibold text-[var(--text-primary)] shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {isPinging ? 'Ping...' : 'Test ngay'}
                  </button>
                ) : (
                  <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                    {srv.mobileHintVi ?? 'Tailscale'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="hidden md:block rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-[12px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[10.5px] uppercase tracking-[0.06em] text-[var(--accent-kicker)]">
                <th className="py-2.5 px-3 w-[44px] text-center">Tích</th>
                <th className="py-2.5 px-3">Dịch vụ (12 Endpoints Sống)</th>
                <th className="py-2.5 px-3 w-[138px]">Cổng</th>
                <th className="py-2.5 px-3 w-[180px]">Gatus Uptime Bar</th>
                <th className="py-2.5 px-3">Mở trực tiếp</th>
                <th className="py-2.5 px-3 w-[164px] text-right">Kiểm tra Live (Ping)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]/80">
              {filteredServices.map((srv) => {
                const checked = checklist.checkedIds.includes(srv.id);
                const isPinging = pingingId === srv.id;
                const statusBadge =
                  srv.lastStatus === 'ONLINE'
                    ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-300'
                    : srv.lastStatus === 'DEGRADED'
                      ? 'border-amber-500/45 bg-amber-500/12 text-amber-300'
                      : srv.lastStatus === 'OFFLINE'
                        ? 'border-rose-500/45 bg-rose-500/12 text-rose-300'
                        : 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-muted)]';

                return (
                  <tr
                    key={srv.id}
                    data-testid={`gatus-service-row-${srv.id}`}
                    className="hover:bg-[var(--bg-hover)]/60 transition-colors"
                  >
                    <td className="py-2 px-3 text-center">
                      <input
                        type="checkbox"
                        aria-label={`Tích kiểm tra ${srv.name}`}
                        checked={checked}
                        onChange={() => void handleToggleCheck(srv.id)}
                        className="w-4 h-4 accent-[var(--accent-primary)] cursor-pointer rounded"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <Server className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                        <span className="font-semibold text-[var(--text-primary)] truncate">
                          {srv.order}. {srv.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-[4px] border font-mono-tech text-[10.5px] font-bold ${statusBadge}`}>
                        {srv.portLabel}
                      </span>
                    </td>
                    <td className="py-2 px-3 whitespace-nowrap">
                      {srv.history.length > 0 ? (
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-[2px]" aria-label={`Gatus history ${srv.name}`}>
                            {srv.history.slice(-16).map((tick, idx) => (
                              <span
                                key={`${srv.id}-t-${idx}`}
                                title={`${tick.ok ? 'UP' : 'DOWN'}${tick.latency_ms !== null ? ` · ${tick.latency_ms}ms` : ''}`}
                                className={`w-[5px] h-[14px] rounded-[1.5px] ${
                                  tick.ok ? 'bg-emerald-500/90' : 'bg-rose-500/90'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="font-mono-tech text-[10.5px] tabular-nums text-[var(--text-secondary)]">
                            {srv.uptimePercent !== null ? `${srv.uptimePercent}%` : '—'}
                          </span>
                        </div>
                      ) : (
                        <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">
                          — (UNKNOWN)
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 font-mono-tech text-[11px] max-w-[280px] truncate">
                      {srv.url.startsWith('http') ? (
                        <a
                          href={srv.tailscaleUrl ?? srv.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sky-400 hover:underline inline-flex items-center gap-1 truncate"
                        >
                          <span className="truncate">{srv.url}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 opacity-75" />
                        </a>
                      ) : (
                        <span className="text-sky-300/90 truncate">{srv.url}</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap">
                      {srv.canHttpPing ? (
                        <div className="inline-flex items-center gap-2 justify-end">
                          {srv.lastLatencyMs !== null && (
                            <span className="font-mono-tech text-[10.5px] tabular-nums text-emerald-400">
                              {srv.lastLatencyMs}ms
                            </span>
                          )}
                          <button
                            type="button"
                            data-testid={`gatus-ping-btn-${srv.id}`}
                            disabled={isPinging}
                            onClick={() => void handlePingService(srv)}
                            className="h-7 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer disabled:opacity-50"
                          >
                            {isPinging ? 'Đang ping...' : 'Test ngay'}
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {srv.mobileHintVi ?? 'Mở trên Tailscale'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
