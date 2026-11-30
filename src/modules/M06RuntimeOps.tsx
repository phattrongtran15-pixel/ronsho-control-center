import React, { useMemo, useState } from 'react';
import { Activity, ChevronRight, Server } from 'lucide-react';
import { formatAuditWindowVN, formatVietnamTime, shortHash } from '../data/adapter';
import { useControlCenter } from '../state/ControlCenterContext';
import { useI18n } from '../i18n/I18nContext';
import {
  EditorialDonutCard,
  EditorialHorizontalBarsCard,
  EvidenceLedgerCard,
  OneNextActionStrip,
  ReportMasthead,
  SpotlightCard,
  VerdictHero,
} from '../components/editorial/EditorialKit';
import { buildModuleSparkline24h } from '../components/editorial/sparkline';
import { MiniSparkline } from '../components/ui/Charts';
import { StatusIndicator } from '../components/ui/Primitives';

export const M06RuntimeOps: React.FC = () => {
  const { bi } = useI18n();
  const { snapshot, selectEntity, navigate } = useControlCenter();
  const { counts, services, incidents, gaps, meta } = snapshot;

  const isDemo = meta.dataMode === 'DEMO';

  const [ledgerTab, setLedgerTab] = useState<'SERVICES' | 'INCIDENTS' | 'GAPS'>('SERVICES');
  const [searchText, setSearchText] = useState('');

  const toolExposurePct = Math.round((counts.actualMcpTools / counts.canonicalTools) * 100);
  const onlineSvc = services.filter((s) => s.semanticStatus === 'ONLINE' || s.semanticStatus === 'SANDBOX_READ_ONLY').length;
  const degradedSvc = services.filter((s) => s.semanticStatus === 'DEGRADED' || s.semanticStatus === 'ERROR_404').length;
  const unobservedSvc = services.filter((s) => s.semanticStatus === 'NOT_OBSERVED').length;
  const listeningPct = Math.round((services.filter((s) => s.listening).length / Math.max(1, services.length)) * 100);
  const uptimeTrend24h = useMemo(
    () => buildModuleSparkline24h('runtime_uptime_pct', listeningPct, meta.captureAt, { minVal: 0, maxVal: 100 }),
    [listeningPct, meta.captureAt]
  );

  const filteredServices = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return services;
    return services.filter((s) => `${s.port} ${s.name} ${s.role} ${s.semanticStatus}`.toLowerCase().includes(q));
  }, [services, searchText]);

  const filteredGaps = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return gaps;
    return gaps.filter((g) => `${g.id} ${g.title} ${g.summary} ${g.severity}`.toLowerCase().includes(q));
  }, [gaps, searchText]);

  return (
    <div className="space-y-5">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        title={bi('Vận hành & Sự cố', 'Runtime & Incidents')}
        scope={bi(
          'Giám sát vận hành và sự cố, tách bạch tuyệt đối HTTP 200 OK khỏi Sức khỏe Ngữ nghĩa.',
          'Operational telemetry and incidents separating HTTP 200 reachability from Semantic Health.'
        )}
        summaryText={`RON-SHO Runtime Ops · Pulse :8001: DEGRADED (HTTP 200) · Skill Gateway :8788/health: 404 · MCP Tools: ${counts.actualMcpTools}/${counts.canonicalTools} (${toolExposurePct}%) · E2E Success Rate: NOT_SCORABLE`}
        primaryCta={{
          label: bi('Soi lỗ hổng GAP05 (P0)', 'Inspect GAP05 (P0)'),
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP05' }, true),
        }}
      />

      {/* LAYER 2 · EXECUTIVE VERDICT HERO */}
      <VerdictHero
        watermark="OPS"
        verdictTitle={bi(
          'Cổng 8001 trả HTTP 200 nhưng Pulse báo DEGRADED; :8788/health trả 404 và MCP chỉ lộ 13/37 công cụ.',
          'Port 8001 returns HTTP 200 while Pulse reports DEGRADED; :8788/health returns 404 and MCP exposes only 13/37 tools.'
        )}
        verdictBody={bi(
          isDemo
            ? '[Mẫu / Fixture] Bản chụp kiểm định ghi Bridge ONLINE nhưng /health/pulse DEGRADED (Nguyên nhân gốc: UNKNOWN). Trình duyệt hiện chưa nối trực tiếp :8001.'
            : 'Bridge health báo ONLINE (v2.1.0-rev7.1) nhưng ngữ nghĩa /health/pulse là DEGRADED (Nguyên nhân gốc: UNKNOWN). Không vẽ đường trend giả lập từ điểm đo rời rạc.',
          isDemo
            ? '[Demo / Fixture] Audit snapshot records Bridge ONLINE yet /health/pulse DEGRADED (Root cause: UNKNOWN). Browser is not connected live to :8001.'
            : 'Bridge health reports ONLINE (v2.1.0-rev7.1) yet /health/pulse is semantically DEGRADED (Root cause: UNKNOWN). No fake time-series trends are plotted from point snapshots.'
        )}
        metaItems={[
          {
            label: 'Pulse SHA',
            value: shortHash('d055da0d1563d0bb22e65abf5c84f49e0f00aa8e60c0ff78fb5525f33f6e11f1', 12),
            copyable: 'd055da0d1563d0bb22e65abf5c84f49e0f00aa8e60c0ff78fb5525f33f6e11f1',
            mono: true,
          },
          {
            label: bi('Trạng thái kết nối', 'Live link'),
            value: isDemo
              ? bi('UNKNOWN (Chưa nối :8001)', 'UNKNOWN (:8001 offline)')
              : bi('Đang nối trực tiếp', 'Live connected'),
          },
          { label: bi('Nguyên nhân gốc', 'Root cause'), value: 'UNKNOWN', mono: true },
          { label: bi('Tỷ lệ thành công', 'Success rate'), value: 'NOT_SCORABLE', mono: true },
        ]}
        primaryTile={{
          kicker: isDemo
            ? bi('Pulse :8001 [Mẫu / Fixture]', 'Pulse :8001 [Demo Fixture]')
            : bi('Sức khỏe Pulse :8001', 'Semantic Pulse :8001'),
          value: 'DEGRADED',
          tone: 'alert',
          chart: (
            <MiniSparkline
              data={uptimeTrend24h}
              label="Uptime"
              isFixture={isDemo}
              metricLabel={bi('Uptime cổng', 'Port uptime')}
              valueUnit="%"
              tone="alert"
              ariaLabel={bi(
                `Xu hướng 24 giờ tỷ lệ cổng lắng nghe, hiện đạt ${listeningPct}%`,
                `Last 24 hours listening port uptime trend, currently ${listeningPct}%`
              )}
            />
          ),
          subtext: isDemo
            ? bi(
                `HTTP 200 ≠ Khỏe · Chưa nối trực tiếp :8001 · Đang chạy: ${counts.inFlight}`,
                `HTTP 200 ≠ Healthy · :8001 offline · In-flight: ${counts.inFlight}`
              )
            : bi(
                `HTTP 200 ≠ Khỏe · Đang chạy: ${counts.inFlight} · Kẹt: ${counts.stuck}`,
                `HTTP 200 ≠ Healthy · In-flight: ${counts.inFlight} · Stuck: ${counts.stuck}`
              ),
          onClick: () => setLedgerTab('SERVICES'),
        }}
        secondaryTile={{
          kicker: bi('MCP Tools phơi bày', 'MCP tool exposure'),
          value: `${counts.actualMcpTools}/${counts.canonicalTools}`,
          tone: 'neutral',
          subtext: bi(`Chỉ đạt ${toolExposurePct}% năng lực chuẩn (GAP05)`, `Only ${toolExposurePct}% canonical coverage (GAP05)`),
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP05' }, true),
        }}
        tertiaryTile={{
          kicker: bi('Độ phủ E2E / Tỷ lệ', 'E2E / Success rate'),
          value: 'NOT_SCORABLE',
          tone: 'neutral',
          subtext: bi('0 lượt E2E cô lập trong cửa sổ kiểm toán', '0 isolated E2E runs in audit window'),
        }}
      />

      {/* LAYER 3 · VISUAL STORY */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('Sức khỏe ngữ nghĩa 10 cổng dịch vụ', 'Semantic health across 10 service ports')}
          subtitle={
            isDemo
              ? bi('[Mẫu / Fixture] 8 cổng lắng nghe trong bản chụp (gồm DEGRADED & 404) và 2 cổng không quan sát.', '[Demo / Fixture] 8 listening ports in snapshot (incl. DEGRADED & 404) and 2 unobserved.')
              : bi('8 cổng đang lắng nghe (gồm DEGRADED & 404) và 2 cổng không quan sát thấy (8000, 8100).', '8 listening ports (including DEGRADED & 404) and 2 unobserved ports (8000, 8100).')
          }
          centerValue={services.length}
          centerLabel={bi('Cổng', 'Ports')}
          slices={[
            { label: 'ONLINE / SANDBOX', value: onlineSvc, color: 'var(--data-emerald)' },
            { label: 'DEGRADED / 404', value: degradedSvc, color: 'var(--data-coral)' },
            { label: 'NOT_OBSERVED', value: unobservedSvc, color: 'var(--text-muted)' },
          ]}
        />

        <EditorialHorizontalBarsCard
          title={bi('Độ phơi bày công cụ & chỉ báo thực thi', 'Tool exposure drift & runtime counters')}
          subtitle={bi('Đối chiếu năng lực thực tế trên MCP Cloud và chỉ báo độ phủ kiểm thử.', 'Actual MCP Cloud exposure vs canonical capabilities and runtime telemetry.')}
          items={[
            {
              id: 'mcp-tools',
              label: bi('MCP Tools đang phơi bày (13 / 37)', 'MCP exposed tools (13 / 37)'),
              value: toolExposurePct,
              maxValue: 100,
              unit: '%',
              color: 'var(--accent-primary)',
              onClick: () => selectEntity({ type: 'GAP', id: 'GAP05' }, true),
            },
            {
              id: 'listening-ports',
              label: bi('Cổng lắng nghe vật lý (8 / 10)', 'Physical listening ports (8 / 10)'),
              value: Math.round((services.filter((s) => s.listening).length / services.length) * 100),
              maxValue: 100,
              unit: '%',
              color: 'var(--data-cyan)',
            },
            {
              id: 'latency-oee',
              label: bi('Độ trễ / OEE (Thiếu chuỗi thời gian)', 'Latency / OEE (No time-series)'),
              value: null,
            },
            {
              id: 'e2e-rate',
              label: bi('Tỷ lệ thành công E2E (NOT_SCORABLE)', 'E2E success rate (NOT_SCORABLE)'),
              value: null,
            },
          ]}
        />
      </section>

      {/* LAYER 4 · EVIDENCE LEDGER */}
      <EvidenceLedgerCard
        title={bi('Ma trận Dual Probe, Sự cố & Lỗ hổng (GAP01-GAP08)', 'Dual probe matrix, incidents & audit gaps')}
        subtitle={
          isDemo
            ? bi('[Mẫu / Fixture] Dữ liệu kiểm định lịch sử · Nhấn bản ghi để mở Thanh soi đối chiếu bằng chứng.', '[Demo / Fixture] Historical audit probes · Click any item to inspect root cause and provenance.')
            : bi('Nhấn vào cổng dịch vụ, sự cố hoặc lỗ hổng để mở Thanh soi đối chiếu bằng chứng.', 'Click any port, incident, or audit gap to inspect root cause and provenance.')
        }
        filters={[
          { id: 'SERVICES', label: `${bi('Dịch vụ & Cổng', 'Services')} (${services.length})` },
          { id: 'INCIDENTS', label: `${bi('Sự cố đang mở', 'Incidents')} (${incidents.length})` },
          { id: 'GAPS', label: `GAP01-GAP08 (${gaps.length})` },
        ]}
        activeFilter={ledgerTab}
        onFilterChange={(id) => setLedgerTab(id as 'SERVICES' | 'INCIDENTS' | 'GAPS')}
        searchValue={ledgerTab !== 'INCIDENTS' ? searchText : undefined}
        onSearchChange={ledgerTab !== 'INCIDENTS' ? setSearchText : undefined}
      >
        {/* SERVICES TAB */}
        {ledgerTab === 'SERVICES' && (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px] min-w-[820px]">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12.5px] font-semibold text-[var(--text-muted)]">
                    <th className="py-3 px-4">{bi('Cổng & Dịch vụ', 'Port & service')}</th>
                    <th className="py-3 px-3">{bi('Vai trò', 'Role')}</th>
                    <th className="py-3 px-3">HTTP</th>
                    <th className="py-3 px-3">{bi('Sức khỏe ngữ nghĩa', 'Semantic health')}</th>
                    <th className="py-3 px-3">{isDemo ? bi('Bản chụp cục bộ [Mẫu]', 'Local probe [Fixture]') : bi('Kiểm tra cục bộ', 'Local probe')}</th>
                    <th className="py-3 px-4">{bi('Kiểm tra Tailscale', 'Tailscale probe')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filteredServices.map((svc) => {
                    const level =
                      svc.semanticStatus === 'ONLINE' || svc.semanticStatus === 'SANDBOX_READ_ONLY'
                        ? 'nominal'
                        : svc.semanticStatus === 'DEGRADED' || svc.semanticStatus === 'ERROR_404'
                          ? 'critical'
                          : 'unknown';
                    return (
                      <tr
                        key={svc.id}
                        onClick={() => selectEntity({ type: 'SERVICE', id: svc.id }, true)}
                        className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <Server className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                            <span className="font-mono-tech font-bold text-[var(--accent-kicker)]">:{svc.port}</span>
                            <span className="font-semibold text-[var(--text-primary)]">{svc.name}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[var(--text-secondary)]">{svc.role}</td>
                        <td className="py-3 px-3 font-mono-tech tabular-nums text-[var(--text-primary)]">
                          {svc.httpStatus ?? 'N/A'}
                        </td>
                        <td className="py-3 px-3">
                          <StatusIndicator label={svc.semanticStatus} level={level} />
                        </td>
                        <td className="py-3 px-3 text-[12.5px] text-[var(--text-secondary)] max-w-xs">{svc.localProbe}</td>
                        <td className="py-3 px-4 font-mono-tech text-[12px] text-[var(--text-muted)]">
                          {svc.tailscaleProbe}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-[var(--border-hairline)]">
              {filteredServices.map((svc) => {
                const level =
                  svc.semanticStatus === 'ONLINE' || svc.semanticStatus === 'SANDBOX_READ_ONLY'
                    ? 'nominal'
                    : svc.semanticStatus === 'DEGRADED' || svc.semanticStatus === 'ERROR_404'
                      ? 'critical'
                      : 'unknown';
                return (
                  <button
                    key={`m-svc-${svc.id}`}
                    type="button"
                    onClick={() => selectEntity({ type: 'SERVICE', id: svc.id }, true)}
                    className="w-full p-4 text-left space-y-2 min-h-[76px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tech text-[12.5px] font-bold text-[var(--accent-kicker)]">
                        :{svc.port} · HTTP {svc.httpStatus ?? 'N/A'}
                      </span>
                      <StatusIndicator label={svc.semanticStatus} level={level} />
                    </div>
                    <div className="text-[14.5px] font-bold text-[var(--text-primary)]">{svc.name}</div>
                    <div className="flex items-center justify-between gap-2 text-[12.5px] text-[var(--text-secondary)]">
                      <span className="truncate">{svc.localProbe}</span>
                      <ChevronRight className="w-4 h-4 shrink-0 text-[var(--text-muted)]" />
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* INCIDENTS TAB */}
        {ledgerTab === 'INCIDENTS' && (
          <div className="p-4 space-y-3">
            {incidents.map((inc) => (
              <SpotlightCard
                key={inc.id}
                onClick={() => selectEntity({ type: 'INCIDENT', id: inc.id }, true)}
                className="p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[12.5px] text-[var(--text-secondary)] tabular-nums">
                    <strong className="font-mono-tech text-[var(--text-primary)]">{inc.id}</strong> · {bi('Cổng', 'Port')} {inc.servicePort ?? 'N/A'} · {formatVietnamTime(inc.timestamp)}
                  </span>
                  <StatusIndicator
                    label={`${inc.severity} · ${inc.status}`}
                    level={inc.severity === 'P0' ? 'critical' : 'warning'}
                  />
                </div>
                <div className="text-[15px] font-bold text-[var(--text-primary)]">{inc.title}</div>
                <p className="text-[13px] text-[var(--text-secondary)]">
                  <strong className="text-[var(--text-primary)]">{bi('Nguyên nhân gốc:', 'Root cause:')}</strong> {inc.rootCause}
                </p>
                <div className="text-[12.5px] text-[var(--text-muted)] flex items-center justify-between">
                  <span>{bi('Phụ trách:', 'Owner:')} {inc.owner}</span>
                  {inc.gapId && <span className="font-mono-tech text-[var(--accent-kicker)] font-bold">{inc.gapId}</span>}
                </div>
              </SpotlightCard>
            ))}

            <div className="p-3.5 bg-[var(--bg-canvas)] border border-dashed border-[var(--border-strong)] flex items-start gap-2.5 text-[13px] text-[var(--text-secondary)]">
              <Activity className="w-4 h-4 text-[var(--text-muted)] mt-0.5 shrink-0" />
              <span>
                {bi(
                  `Ghi chú biểu đồ xu hướng: Bản chụp kiểm toán chỉ gồm điểm đo rời rạc trong cửa sổ ${formatAuditWindowVN(meta.auditWindowUtc)}. Hệ thống từ chối vẽ đường xu hướng giả lập.`,
                  `Trend chart policy: Audit snapshot captures discrete probes in ${formatAuditWindowVN(meta.auditWindowUtc)}. No synthetic time-series curves are fabricated.`
                )}
              </span>
            </div>
          </div>
        )}

        {/* GAPS TAB */}
        {ledgerTab === 'GAPS' && (
          <div className="divide-y divide-[var(--border-hairline)]">
            {filteredGaps.map((gap) => (
              <button
                key={gap.id}
                type="button"
                onClick={() => selectEntity({ type: 'GAP', id: gap.id }, true)}
                className="w-full p-4 text-left hover:bg-[var(--bg-hover)] transition-colors space-y-1.5 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[14px] font-bold text-[var(--text-primary)]">
                    <span className="font-mono-tech text-[12.5px] text-[var(--accent-kicker)] mr-1.5">{gap.id}</span>
                    {gap.title}
                  </span>
                  <StatusIndicator
                    label={gap.severity}
                    level={gap.severity === 'P0' ? 'critical' : 'warning'}
                  />
                </div>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">{gap.summary}</p>
                <div className="font-mono-tech text-[12px] text-[var(--text-muted)]">
                  Blocks: {gap.affectedBlocks.join(', ')} · Workflows: {gap.affectedWorkflows.join(', ')}
                </div>
              </button>
            ))}
          </div>
        )}
      </EvidenceLedgerCard>

      {/* LAYER 5 · ONE NEXT ACTION */}
      <OneNextActionStrip
        directive={bi(
          'Truy nguyên nhân gốc Pulse :8001 DEGRADED và đồng bộ phơi bày 37 MCP Tools (GAP05/06)',
          'Diagnose root cause of Pulse :8001 DEGRADED and align 37 canonical MCP tools (GAP05/06)'
        )}
        detail={bi(
          'Đồng thời sửa endpoint :8788/health (đang 404) và đăng ký health_check trên MCP Cloud trước khi mở kiểm thử E2E.',
          'Also repair :8788/health (currently 404) and register MCP Cloud health_check prior to E2E execution.'
        )}
        primaryAction={{
          label: bi('Soi GAP05 (P0)', 'Inspect GAP05 (P0)'),
          onClick: () => selectEntity({ type: 'GAP', id: 'GAP05' }, true),
        }}
        secondaryAction={{
          label: bi('Mở Quyết định Q0 (M02)', 'Open Q0 decisions (M02)'),
          onClick: () => navigate('M02_DECISIONS'),
        }}
      />
    </div>
  );
};
