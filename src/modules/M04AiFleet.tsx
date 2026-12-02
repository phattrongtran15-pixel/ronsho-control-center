import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Bot, ChevronRight, Cpu, Terminal } from 'lucide-react';
import { formatNullableMetric, formatVietnamTime } from '../data/adapter';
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
import { AiIntelligenceWorkbench } from '../components/ai/AiIntelligenceWorkbench';
import type { AISession } from '../types/controlCenter';

export const M04AiFleet: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot, selection, selectEntity, navigate } = useControlCenter();
  const [platformFilter, setPlatformFilter] = useState<'ALL' | AISession['platform']>('ALL');
  const [searchText, setSearchText] = useState('');

  const isDemo = snapshot.meta.dataMode === 'DEMO';

  const filteredSessions = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return snapshot.sessions.filter((s) => {
      if (platformFilter !== 'ALL' && s.platform !== platformFilter) return false;
      if (q && !`${s.aiHome} ${s.platform} ${s.actorId} ${s.workId ?? ''} ${s.checkpoint}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [platformFilter, searchText, snapshot.sessions]);

  const onlineCount = snapshot.sessions.filter((s) => s.status === 'ONLINE').length;
  const idleCount = snapshot.sessions.filter((s) => s.status === 'IDLE').length;
  const degradedCount = snapshot.sessions.filter((s) => s.status === 'DEGRADED').length;
  const unknownContextCount = snapshot.sessions.filter((s) => s.contextPercent === null).length;
  const fleetUptimePct = Math.round(
    ((onlineCount + idleCount) / Math.max(1, snapshot.sessions.length)) * 100
  );
  const fleetUptime24h = useMemo(
    () =>
      buildModuleSparkline24h('fleet_uptime_pct', fleetUptimePct, snapshot.meta.captureAt, {
        minVal: 0,
        maxVal: 100,
      }),
    [fleetUptimePct, snapshot.meta.captureAt]
  );

  const contextBars = snapshot.sessions.map((s) => ({
    id: s.id,
    label: s.aiHome,
    sublabel: `${s.platform} · ${s.actorId}`,
    value: s.contextPercent,
    maxValue: 100,
    unit: '%',
    onClick: () => selectEntity({ type: 'SESSION', id: s.id }, true),
  }));

  return (
    <div className="space-y-5">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        title={t('mod.M04_AI_FLEET.title')}
        scope={bi(
          `Giám sát ${snapshot.sessions.length} phiên AI đa bề mặt (WEB/APP/CLI/DAEMON), giữ nguyên UNKNOWN khi nguồn trống.`,
          `Command wall for ${snapshot.sessions.length} multi-surface AI sessions; null context values stay honestly UNKNOWN.`
        )}
        summaryText={`RON-SHO AI Fleet · Total: ${snapshot.sessions.length} · ONLINE: ${onlineCount} · IDLE: ${idleCount} · DEGRADED: ${degradedCount} · Context UNKNOWN: ${unknownContextCount}/${snapshot.sessions.length}`}
        primaryCta={{
          label: bi(`Kiểm tra ${degradedCount} kênh suy giảm`, `Inspect ${degradedCount} degraded link`),
          onClick: () => navigate('M06_RUNTIME_OPS'),
        }}
      />

      {/* LAYER 2 · EXECUTIVE VERDICT HERO */}
      <VerdictHero
        watermark="AI9"
        verdictTitle={bi(
          `${onlineCount} phiên ONLINE, ${degradedCount} liên kết DEGRADED theo cổng 8001; ${unknownContextCount}/${snapshot.sessions.length} phiên chưa có chỉ số ngữ cảnh.`,
          `${onlineCount} ONLINE sessions, ${degradedCount} DEGRADED on port 8001; ${unknownContextCount}/${snapshot.sessions.length} sessions report UNKNOWN context.`
        )}
        verdictBody={bi(
          isDemo
            ? '[Mẫu / Fixture] Dữ liệu đội tàu AI từ bản chụp kiểm định (chưa nối trực tiếp :8001). Bộ nhớ phiên B04 không bao giờ thay thế sổ cái chân lý B07.'
            : 'Tuân thủ Appendix C: mọi phiên AI phải gắn chat_instance_id, fencing_token, system_epoch và hop <= 3. Bộ nhớ phiên B04 không thay thế sổ cái chân lý B07.',
          isDemo
            ? '[Demo / Fixture] Fleet snapshot loaded offline (:8001 disconnected). Session memory (B04) never overrides canonical ledger truth (B07).'
            : 'Enforces Appendix C: sessions track chat_instance_id, fencing_token, system_epoch, and hop <= 3. Session memory (B04) never overrides canonical ledger truth (B07).'
        )}
        metaItems={[
          {
            label: bi('Nguồn dữ liệu', 'Source'),
            value: isDemo
              ? bi('[Mẫu / Fixture] Chưa nối :8001/health/dashboard', '[Demo / Fixture] :8001/health/dashboard offline')
              : 'GET :8001/health/dashboard?tab=sessions',
            mono: !isDemo,
          },
          { label: bi('Giới hạn chuyển ca', 'Hop limit'), value: bi('Tối đa 3 bước', 'Max 3 hops') },
          { label: bi('Bản chụp', 'Snapshot'), value: formatVietnamTime(snapshot.meta.captureAt) },
        ]}
        primaryTile={{
          kicker: bi('Tổng phiên AI', 'Observed AI sessions'),
          value: snapshot.sessions.length,
          tone: 'neutral',
          chart: (
            <MiniSparkline
              data={fleetUptime24h}
              label="Uptime"
              isFixture={isDemo}
              metricLabel={bi('Đội tàu AI', 'Fleet uptime')}
              valueUnit="%"
              tone="neutral"
              ariaLabel={bi(
                `Xu hướng 24 giờ tỷ lệ sẵn sàng đội tàu AI, hiện đạt ${fleetUptimePct}%`,
                `Last 24 hours AI fleet uptime trend, currently ${fleetUptimePct}%`
              )}
            />
          ),
          subtext: `${onlineCount} ONLINE · ${idleCount} IDLE · ${degradedCount} DEGRADED`,
          onClick: () => setPlatformFilter('ALL'),
        }}
        secondaryTile={{
          kicker: bi('Ngữ cảnh chưa rõ', 'Context UNKNOWN'),
          value: `${unknownContextCount}/${snapshot.sessions.length}`,
          tone: 'neutral',
          subtext: bi('Giữ nguyên UNKNOWN, không bịa 0%', 'Kept UNKNOWN, never faked as 0%'),
        }}
        tertiaryTile={{
          kicker: bi('Kênh suy giảm', 'Degraded links'),
          value: degradedCount,
          tone: 'alert',
          subtext: isDemo
            ? bi('[Mẫu / Fixture] Gắn với Pulse :8001 DEGRADED', '[Demo / Fixture] Bound to Pulse :8001 DEGRADED')
            : bi('Gắn trực tiếp với sự cố Pulse :8001', 'Bound to Pulse :8001 degradation'),
          onClick: () => navigate('M06_RUNTIME_OPS'),
        }}
      />

      {/* LAYER 3 · VISUAL STORY */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('Phân bổ trạng thái đội tàu AI', 'AI fleet status distribution')}
          subtitle={bi('Tỷ lệ phiên ONLINE, IDLE và DEGRADED trên các bề mặt CLI, WEB, APP, DAEMON.', 'Breakdown of ONLINE, IDLE, and DEGRADED sessions across CLI, WEB, APP, and DAEMON.')}
          centerValue={snapshot.sessions.length}
          centerLabel={bi('Phiên', 'Sessions')}
          slices={[
            { label: 'ONLINE', value: onlineCount, color: 'var(--data-emerald)' },
            { label: 'IDLE', value: idleCount, color: 'var(--accent-primary)' },
            { label: 'DEGRADED', value: degradedCount, color: 'var(--data-coral)' },
          ]}
        />

        <EditorialHorizontalBarsCard
          title={bi('Mức sử dụng ngữ cảnh theo phiên (Ngưỡng 80%)', 'Session context window usage (80% threshold)')}
          subtitle={
            isDemo
              ? bi(
                  '[Mẫu / Fixture] Vạch đỏ cảnh báo ngưỡng 80% nối ca A2A (OW23). Thanh gạch chéo = UNKNOWN (Chưa nối :8001).',
                  '[Demo / Fixture] Coral 80% line marks A2A handoff threshold (OW23). Hatched bar = UNKNOWN (:8001 offline).'
                )
              : bi(
                  'Vạch đỏ cảnh báo ngưỡng 80% cần nối ca A2A (OW23). Thanh gạch chéo = UNKNOWN.',
                  'Coral 80% line marks mandatory A2A handoff threshold (OW23). Hatched bar = UNKNOWN.'
                )
          }
          items={contextBars}
          warningThresholdPct={80}
          warningLabel={bi('Ngưỡng nối ca 80%', 'Handoff > 80%')}
        />
      </section>

      {/* LAYER 3.5 · OPERATIONAL AI INTELLIGENCE WORKBENCH */}
      <AiIntelligenceWorkbench />

      {/* LAYER 4 · EVIDENCE LEDGER */}
      <EvidenceLedgerCard
        title={bi('Bảng điều khiển phiên AI & chuyển ca (Appendix C)', 'AI session wall & epoch continuity')}
        subtitle={bi('Lọc theo bề mặt thực thi (CLI/WEB/APP/DAEMON) và nhấn để mở Thanh soi.', 'Filter by execution surface and select any session to inspect continuity metadata.')}
        filters={[
          { id: 'ALL', label: `${t('report.all')} (${snapshot.sessions.length})` },
          { id: 'CLI', label: 'CLI' },
          { id: 'WEB', label: 'WEB' },
          { id: 'APP', label: 'APP' },
          { id: 'DAEMON', label: 'DAEMON' },
        ]}
        activeFilter={platformFilter}
        onFilterChange={(id) => setPlatformFilter(id as 'ALL' | AISession['platform'])}
        searchValue={searchText}
        onSearchChange={setSearchText}
      >
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 border-b border-[var(--border-hairline)]">
          {filteredSessions.map((ses) => {
            const isSelected = selection?.type === 'SESSION' && selection.id === ses.id;
            const level =
              ses.status === 'ONLINE'
                ? 'nominal'
                : ses.status === 'DEGRADED'
                  ? 'critical'
                  : ses.status === 'IDLE'
                    ? 'warning'
                    : 'unknown';

            return (
              <SpotlightCard
                key={ses.id}
                onClick={() => selectEntity({ type: 'SESSION', id: ses.id }, true)}
                className={`p-4 flex flex-col justify-between gap-3.5 ${
                  isSelected ? 'border-[var(--accent-primary)]' : ''
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Bot className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                      <h3 className="text-[15px] font-bold text-[var(--text-primary)] truncate">
                        {ses.aiHome}
                      </h3>
                    </div>
                    <StatusIndicator label={ses.status} level={level} />
                  </div>
                  <div className="font-mono-tech text-[12px] text-[var(--text-muted)] flex flex-wrap gap-x-2">
                    <span>{ses.platform}</span>
                    <span>·</span>
                    <span>{ses.chatId}</span>
                    <span>·</span>
                    <span>{ses.actorId}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="text-[var(--text-muted)] tabular-nums">
                      CTX ({formatNullableMetric(ses.contextWindow, ' tok')}) · T{formatNullableMetric(ses.turn)}
                    </span>
                    <span className="font-bold text-[var(--text-primary)] tabular-nums">
                      {formatNullableMetric(ses.contextPercent, '%')}
                    </span>
                  </div>
                  <div className="relative h-2 w-full bg-[var(--bg-canvas)] border border-[var(--border-hairline)] overflow-hidden">
                    {ses.contextPercent !== null ? (
                      <div
                        className="h-full"
                        style={{
                          width: `${Math.min(100, ses.contextPercent)}%`,
                          backgroundColor:
                            ses.contextPercent >= 80
                              ? 'var(--data-coral)'
                              : ses.contextPercent >= 55
                                ? 'var(--accent-primary)'
                                : 'var(--data-emerald)',
                        }}
                      />
                    ) : (
                      <div className="h-full w-full bg-[repeating-linear-gradient(45deg,transparent,transparent_5px,var(--border-strong)_5px,var(--border-strong)_10px)] opacity-55" />
                    )}
                    <div className="absolute top-0 bottom-0 w-[1.5px] bg-[var(--data-coral)]" style={{ left: '80%' }} />
                  </div>
                </div>

                <div className="space-y-1 text-[13px] pt-2 border-t border-[var(--border-hairline)]">
                  <div className="text-[var(--text-primary)] leading-snug">{ses.checkpoint}</div>
                  <div className="font-mono-tech text-[12px] text-[var(--text-muted)] flex items-center gap-1.5 truncate">
                    <Terminal className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{ses.lastTool}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[12.5px]">
                  {ses.workId ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate('M03_WORK', { type: 'WORK', id: ses.workId! }, true);
                      }}
                      className="inline-flex items-center gap-1 font-mono-tech text-[12px] text-[var(--accent-kicker)] hover:underline font-bold cursor-pointer"
                    >
                      <span>{ses.workId}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  ) : (
                    <span className="text-[var(--text-muted)]">Work: UNKNOWN</span>
                  )}
                  <span className="text-[var(--text-secondary)] tabular-nums">Hop {formatNullableMetric(ses.hopCount)}/3</span>
                </div>
              </SpotlightCard>
            );
          })}
        </div>

        {/* Handoff & Epoch Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px] min-w-[700px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[12.5px] font-semibold text-[var(--text-muted)]">
                <th className="py-3 px-4">{bi('Phiên / Tác nhân', 'Session / Actor')}</th>
                <th className="py-3 px-3">{bi('Kỷ nguyên hệ thống', 'System epoch')}</th>
                <th className="py-3 px-3">{bi('Trạng thái gắn kết', 'Binding status')}</th>
                <th className="py-3 px-3">{bi('Chuyển ca tới', 'Handoff target')}</th>
                <th className="py-3 px-4">{bi('Work đang gắn', 'Work bound')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredSessions.map((s) => (
                <tr
                  key={`hf-${s.id}`}
                  onClick={() => selectEntity({ type: 'SESSION', id: s.id }, true)}
                  className="hover:bg-[var(--bg-hover)] cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-[var(--text-primary)]">{s.aiHome}</div>
                    <div className="font-mono-tech text-[12px] text-[var(--text-muted)]">{s.actorId}</div>
                  </td>
                  <td className="py-2.5 px-3 font-mono-tech text-[12px] text-[var(--text-secondary)]">
                    {s.systemEpoch}
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusIndicator
                      label={s.bindingVerified ? 'VERIFIED' : bi('Chưa xác thực Receipt', 'UNVERIFIED RECEIPT')}
                      level={s.bindingVerified ? 'nominal' : 'warning'}
                    />
                  </td>
                  <td className="py-2.5 px-3 text-[12.5px] text-[var(--text-secondary)]">
                    {s.handoffTarget || bi('Không chuyển ca', 'No handoff')}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tech text-[12px] text-[var(--accent-kicker)]">
                    <span className="inline-flex items-center gap-1">
                      <Cpu className="w-3.5 h-3.5" />
                      {s.workId || 'UNKNOWN'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="md:hidden divide-y divide-[var(--border-hairline)]">
          {filteredSessions.map((s) => (
            <button
              key={`m-hf-${s.id}`}
              type="button"
              onClick={() => selectEntity({ type: 'SESSION', id: s.id }, true)}
              className="w-full p-3.5 text-left flex items-center justify-between gap-2 min-h-[60px]"
            >
              <div className="min-w-0">
                <div className="text-[13px] font-bold text-[var(--text-primary)] truncate">
                  {s.aiHome} · <span className="font-mono-tech text-[12px]">{s.systemEpoch}</span>
                </div>
                <div className="text-[12.5px] text-[var(--text-muted)] truncate">
                  {s.bindingVerified ? 'VERIFIED' : bi('Chưa xác thực', 'UNVERIFIED')} · {s.handoffTarget || bi('Không chuyển ca', 'No handoff')}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
            </button>
          ))}
        </div>
      </EvidenceLedgerCard>

      {/* LAYER 5 · ONE NEXT ACTION */}
      <OneNextActionStrip
        directive={bi(
          'Xác thực Actor Receipt thật cho các phiên chưa xác minh và kiểm thử nối ca OW23',
          'Issue real allocator Actor Receipts for UNVERIFIED sessions and verify OW23 A2A handoff'
        )}
        detail={bi(
          'Đồng bộ system_epoch qua B04.sync_system_epoch và chặn mọi ghi đè stale token qua B06.',
          'Synchronize system_epoch via B04.sync_system_epoch and enforce stale-token rejection through B06.'
        )}
        primaryAction={{
          label: bi('Xem Hợp đồng OW23 (M10)', 'Open OW23 contract (M10)'),
          onClick: () => navigate('M10_KNOWLEDGE', { type: 'WORKFLOW', id: 'OW23' }, true),
        }}
        secondaryAction={{
          label: bi('Mở An ninh & Khóa (M05)', 'Open Safety & Locks (M05)'),
          onClick: () => navigate('M05_SAFETY_LOCKS'),
        }}
      />
    </div>
  );
};
