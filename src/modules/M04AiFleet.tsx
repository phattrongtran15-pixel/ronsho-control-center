import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Bot, ChevronRight, Cpu, Terminal } from 'lucide-react';
import { formatNullableMetric } from '../data/adapter';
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
import { StatusIndicator } from '../components/ui/Primitives';
import type { AISession } from '../types/controlCenter';

export const M04AiFleet: React.FC = () => {
  const { t, bi } = useI18n();
  const { snapshot, selection, selectEntity, navigate } = useControlCenter();
  const [platformFilter, setPlatformFilter] = useState<'ALL' | AISession['platform']>('ALL');
  const [searchText, setSearchText] = useState('');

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
    <div className="space-y-6">
      {/* LAYER 1 · REPORT MASTHEAD */}
      <ReportMasthead
        code="RPT-04"
        category={bi('ĐA BỀ MẶT AI · FLEET TELEMETRY & HANDOFF', 'MULTI-SURFACE AI · FLEET TELEMETRY & HANDOFF')}
        title={t('mod.M04_AI_FLEET.title')}
        scope={bi(
          `Bảng điều khiển ${snapshot.counts.sessions} phiên AI đa bề mặt (WEB/APP/CLI/DAEMON). Không giả lập phần trăm context hoặc trạng thái kết nối khi nguồn trống.`,
          `Command wall for ${snapshot.counts.sessions} multi-surface AI sessions (WEB/APP/CLI/DAEMON). Null context percentages remain honestly UNKNOWN.`
        )}
        summaryText={`RON-SHO RPT-04 AI Fleet · Total: ${snapshot.counts.sessions} · ONLINE: ${onlineCount} · IDLE: ${idleCount} · DEGRADED: ${degradedCount} · Context UNKNOWN: ${unknownContextCount}/${snapshot.sessions.length}`}
      />

      {/* LAYER 2 · EXECUTIVE VERDICT HERO */}
      <VerdictHero
        watermark="AI9"
        verdictTitle={bi(
          `${onlineCount} phiên ONLINE, ${degradedCount} liên kết DEGRADED theo cổng 8001; ${unknownContextCount}/${snapshot.sessions.length} phiên chưa có chỉ số context từ nguồn.`,
          `${onlineCount} ONLINE sessions, ${degradedCount} DEGRADED on port 8001; ${unknownContextCount}/${snapshot.sessions.length} sessions report UNKNOWN context.`
        )}
        verdictBody={bi(
          'Tuân thủ Appendix C: mọi phiên AI phải gắn chat_instance_id, fencing_token, system_epoch và hop <= 3. Bộ nhớ phiên B04 không thay thế sổ cái chân lý B07.',
          'Enforces Appendix C: sessions track chat_instance_id, fencing_token, system_epoch, and hop <= 3. Session memory (B04) never overrides canonical ledger truth (B07).'
        )}
        metaItems={[
          { label: 'SOURCE', value: 'GET :8001/health/dashboard?tab=sessions' },
          { label: 'HOP LIMIT', value: 'MAX 3 HOPS' },
          { label: 'SNAPSHOT', value: snapshot.meta.captureAt },
        ]}
        primaryTile={{
          kicker: bi('TỔNG PHIÊN QUAN SÁT', 'OBSERVED AI SESSIONS'),
          value: snapshot.counts.sessions,
          subtext: `${onlineCount} ONLINE · ${idleCount} IDLE · ${degradedCount} DEGRADED`,
        }}
        secondaryTile={{
          kicker: bi('CONTEXT UNKNOWN', 'CONTEXT UNKNOWN'),
          value: `${unknownContextCount}/${snapshot.sessions.length}`,
          subtext: bi('Giữ nguyên UNKNOWN, không bịa 0%', 'Kept UNKNOWN, never faked as 0%'),
        }}
        tertiaryTile={{
          kicker: bi('KÊNH DEGRADED', 'DEGRADED LINKS'),
          value: degradedCount,
          subtext: bi('Gắn trực tiếp với sự cố Pulse :8001', 'Bound to Pulse :8001 degradation'),
          onClick: () => navigate('M06_RUNTIME_OPS'),
        }}
      />

      {/* LAYER 3 · VISUAL STORY */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 min-w-0">
        <EditorialDonutCard
          title={bi('PHÂN BỔ TRẠNG THÁI ĐỘI TÀU AI', 'AI FLEET STATUS DISTRIBUTION')}
          subtitle={bi('Tỷ lệ phiên ONLINE, IDLE và DEGRADED trên các bề mặt CLI, WEB, APP, DAEMON.', 'Breakdown of ONLINE, IDLE, and DEGRADED sessions across CLI, WEB, APP, and DAEMON.')}
          centerValue={snapshot.sessions.length}
          centerLabel="SESSIONS"
          slices={[
            { label: 'ONLINE', value: onlineCount, color: 'var(--data-emerald)' },
            { label: 'IDLE', value: idleCount, color: 'var(--accent-primary)' },
            { label: 'DEGRADED', value: degradedCount, color: 'var(--data-coral)' },
          ]}
        />

        <EditorialHorizontalBarsCard
          title={bi('MỨC SỬ DỤNG NGỮ CẢNH THEO PHIÊN (ALERT > 80%)', 'SESSION CONTEXT WINDOW USAGE (ALERT > 80%)')}
          subtitle={bi('Vạch đỏ Coral Red cảnh báo ngưỡng 80% cần nối ca A2A (OW23). Thanh gạch chéo = UNKNOWN.', 'Coral Red 80% line marks mandatory A2A handoff threshold (OW23). Hatched bar = UNKNOWN.')}
          items={contextBars}
          warningThresholdPct={80}
          warningLabel={bi('NGƯỠNG NỐI CA 80%', 'HANDOFF > 80%')}
        />
      </section>

      {/* LAYER 4 · EVIDENCE LEDGER (Session Fleet Grid + Handoff Matrix) */}
      <EvidenceLedgerCard
        title={bi('BẢNG ĐIỀU KHIỂN PHIÊN AI & CHUYỂN CA (APPENDIX C)', 'AI SESSION WALL & EPOCH CONTINUITY')}
        subtitle={bi('Lọc theo bề mặt thực thi (CLI/WEB/APP/DAEMON) và nhấn để mở Contextual Inspector.', 'Filter by execution surface and select any session to inspect continuity metadata.')}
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
        {/* Session Fleet Cards Grid */}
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
                  <div className="font-mono-tech text-[11px] text-[var(--text-muted)] flex flex-wrap gap-x-2">
                    <span>{ses.platform}</span>
                    <span>·</span>
                    <span>{ses.chatId}</span>
                    <span>·</span>
                    <span>{ses.actorId}</span>
                  </div>
                </div>

                {/* Context meter */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between font-mono-tech text-[11px]">
                    <span className="text-[var(--text-muted)]">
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

                <div className="space-y-1 text-[12.5px] pt-2 border-t border-[var(--border-hairline)]">
                  <div className="text-[var(--text-primary)] leading-snug">{ses.checkpoint}</div>
                  <div className="font-mono-tech text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 truncate">
                    <Terminal className="w-3 h-3 shrink-0" />
                    <span className="truncate">{ses.lastTool}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 font-mono-tech text-[11px]">
                  {ses.workId ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate('M03_WORK', { type: 'WORK', id: ses.workId! }, true);
                      }}
                      className="inline-flex items-center gap-1 text-[var(--accent-kicker)] hover:underline font-bold"
                    >
                      <span>{ses.workId}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  ) : (
                    <span className="text-[var(--text-muted)]">Work: UNKNOWN</span>
                  )}
                  <span className="text-[var(--text-secondary)]">Hop {formatNullableMetric(ses.hopCount)}/3</span>
                </div>
              </SpotlightCard>
            );
          })}
        </div>

        {/* Handoff & Epoch Table (Desktop) + Touch Cards (Mobile) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px] min-w-[700px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[11px] uppercase tracking-[0.09em] text-[var(--text-muted)]">
                <th className="py-3 px-4">Session / Actor</th>
                <th className="py-3 px-3">System Epoch</th>
                <th className="py-3 px-3">Binding Status</th>
                <th className="py-3 px-3">Handoff Target</th>
                <th className="py-3 px-4">Work Bound</th>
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
                    <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">{s.actorId}</div>
                  </td>
                  <td className="py-2.5 px-3 font-mono-tech text-[11.5px] text-[var(--text-secondary)]">
                    {s.systemEpoch}
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusIndicator
                      label={s.bindingVerified ? 'VERIFIED' : 'UNVERIFIED RECEIPT'}
                      level={s.bindingVerified ? 'nominal' : 'warning'}
                    />
                  </td>
                  <td className="py-2.5 px-3 font-mono-tech text-[11.5px] text-[var(--text-secondary)]">
                    {s.handoffTarget || bi('Không chuyển ca', 'No handoff')}
                  </td>
                  <td className="py-2.5 px-4 font-mono-tech text-[11.5px] text-[var(--accent-kicker)]">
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
                <div className="font-mono-tech text-[11.5px] font-bold text-[var(--text-primary)] truncate">
                  {s.aiHome} · {s.systemEpoch}
                </div>
                <div className="font-mono-tech text-[11px] text-[var(--text-muted)] truncate">
                  {s.bindingVerified ? 'VERIFIED' : 'UNVERIFIED RECEIPT'} · {s.handoffTarget || '—'}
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
          'Xác thực Actor Receipt thật cho các phiên đang UNVERIFIED và kiểm thử nối ca OW23',
          'Issue real allocator Actor Receipts for UNVERIFIED sessions and verify OW23 A2A handoff'
        )}
        detail={bi(
          'Đồng bộ system_epoch qua B04.sync_system_epoch và chặn mọi ghi đè stale token qua B06.',
          'Synchronize system_epoch via B04.sync_system_epoch and enforce stale-token rejection through B06.'
        )}
        primaryAction={{
          label: bi('Xem Hợp đồng OW23 (M10)', 'Open OW23 Contract (M10)'),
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
