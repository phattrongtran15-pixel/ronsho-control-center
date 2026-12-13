import React, { useMemo } from 'react';
import { AlertTriangle, ArrowRight, Bot, Clock, FolderKanban, Layers, Zap } from 'lucide-react';
import {
  fmtTime,
  resolvePlatform,
  shortId,
  type TraceRecord,
} from './LiveTraceDetailDrawer';

export interface AiWorkforceSummary {
  platform: string;
  totalCalls: number;
  successCount: number;
  runningCount: number;
  errorCount: number;
  blockedCount: number;
  anomalyCount: number;
  yieldPct: number;
  avgMs: number;
  envs: string[];
  chatCount: number;
  workCount: number;
  recentChats: Array<{ id: string; title: string; calls: number; errCount: number }>;
  actBreakdown: { code: number; read: number; ops: number; testVrf: number };
  latestAt: string;
  latestMsAgo: number | null;
}

interface LiveTraceWorkforceLayerProps {
  items: TraceRecord[];
  selectedPlatform: string;
  onSelectPlatform: (platform: string) => void;
  onOpenFeedForPlatform: (platform: string) => void;
}

function formatAgeLabel(msAgo: number | null): string {
  if (msAgo == null || msAgo < 0) return '—';
  const sec = Math.floor(msAgo / 1000);
  if (sec < 60) return `${sec}s trước`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}p trước`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h trước`;
  return `${Math.floor(hr / 24)}n trước`;
}

export const LiveTraceWorkforceLayer: React.FC<LiveTraceWorkforceLayerProps> = ({
  items,
  selectedPlatform,
  onSelectPlatform,
  onOpenFeedForPlatform,
}) => {
  const { members, totals } = useMemo(() => {
    const now = Date.now();
    const map = new Map<
      string,
      {
        platform: string;
        totalCalls: number;
        successCount: number;
        runningCount: number;
        errorCount: number;
        blockedCount: number;
        anomalyCount: number;
        durSum: number;
        durCnt: number;
        envs: Set<string>;
        works: Set<string>;
        chats: Map<string, { id: string; title: string; calls: number; errCount: number; latestTs: number }>;
        actBreakdown: { code: number; read: number; ops: number; testVrf: number };
        latestAt: string;
        latestTs: number;
      }
    >();

    const allChats = new Set<string>();
    let allSuccess = 0;
    let allErrBlk = 0;

    for (const it of items) {
      const plat = resolvePlatform(it);
      let entry = map.get(plat);
      if (!entry) {
        entry = {
          platform: plat,
          totalCalls: 0,
          successCount: 0,
          runningCount: 0,
          errorCount: 0,
          blockedCount: 0,
          anomalyCount: 0,
          durSum: 0,
          durCnt: 0,
          envs: new Set<string>(),
          works: new Set<string>(),
          chats: new Map(),
          actBreakdown: { code: 0, read: 0, ops: 0, testVrf: 0 },
          latestAt: '',
          latestTs: 0,
        };
        map.set(plat, entry);
      }

      entry.totalCalls += 1;
      const st = String(it.status || '').toUpperCase();
      let isErrRow = false;
      if (st === 'RUNNING') {
        entry.runningCount += 1;
      } else if (st === 'SUCCESS' || st === 'OK') {
        entry.successCount += 1;
        allSuccess += 1;
      } else if (st === 'BLOCKED' || st.includes('DENY')) {
        entry.blockedCount += 1;
        allErrBlk += 1;
        isErrRow = true;
      } else {
        entry.errorCount += 1;
        allErrBlk += 1;
        isErrRow = true;
      }

      if (Array.isArray(it.anomalies) && it.anomalies.length > 0) {
        entry.anomalyCount += 1;
      }
      if (it.duration_ms != null && Number.isFinite(Number(it.duration_ms))) {
        entry.durSum += Number(it.duration_ms);
        entry.durCnt += 1;
      }

      const env = String(it.env || 'CLI').toUpperCase();
      entry.envs.add(env);
      if (it.work_id) entry.works.add(it.work_id);

      const act = String(it.action_type || 'OPS').toUpperCase();
      if (act === 'CODE' || act === 'DOC') entry.actBreakdown.code += 1;
      else if (act === 'READ' || act === 'PLAN') entry.actBreakdown.read += 1;
      else if (act === 'TEST' || act === 'VERIFY' || act === 'DEBUG') entry.actBreakdown.testVrf += 1;
      else entry.actBreakdown.ops += 1;

      const ts = Date.parse(it.started_at || '') || 0;
      if (ts >= entry.latestTs) {
        entry.latestTs = ts;
        entry.latestAt = it.started_at || '';
      }

      const chatKey = String(it.id_ai || it.session_id || it.platform_chat_id || 'UNBOUND');
      allChats.add(`${plat}::${chatKey}`);
      const chatTitle = String(it.chat_name || it.platform_chat_title || chatKey);
      const cObj = entry.chats.get(chatKey);
      if (!cObj) {
        entry.chats.set(chatKey, {
          id: chatKey,
          title: chatTitle,
          calls: 1,
          errCount: isErrRow ? 1 : 0,
          latestTs: ts,
        });
      } else {
        cObj.calls += 1;
        if (isErrRow) cObj.errCount += 1;
        if (ts >= cObj.latestTs) {
          cObj.latestTs = ts;
          if (it.chat_name || it.platform_chat_title) {
            cObj.title = String(it.chat_name || it.platform_chat_title);
          }
        }
      }
    }

    const list: AiWorkforceSummary[] = Array.from(map.values())
      .map((e) => {
        const sortedChats = Array.from(e.chats.values())
          .sort((a, b) => b.latestTs - a.latestTs || b.calls - a.calls)
          .slice(0, 3)
          .map(({ id, title, calls, errCount }) => ({ id, title, calls, errCount }));

        const yieldPct = e.totalCalls > 0 ? Math.round((e.successCount / e.totalCalls) * 100) : 0;
        return {
          platform: e.platform,
          totalCalls: e.totalCalls,
          successCount: e.successCount,
          runningCount: e.runningCount,
          errorCount: e.errorCount,
          blockedCount: e.blockedCount,
          anomalyCount: e.anomalyCount,
          yieldPct,
          avgMs: e.durCnt > 0 ? Math.round(e.durSum / e.durCnt) : 0,
          envs: Array.from(e.envs).sort(),
          chatCount: e.chats.size,
          workCount: e.works.size,
          recentChats: sortedChats,
          actBreakdown: e.actBreakdown,
          latestAt: e.latestAt,
          latestMsAgo: e.latestTs > 0 ? Math.max(0, now - e.latestTs) : null,
        };
      })
      .sort((a, b) => b.totalCalls - a.totalCalls);

    const overallYield = items.length > 0 ? Math.round((allSuccess / items.length) * 100) : 0;

    return {
      members: list,
      totals: {
        aiCount: list.length,
        chatCount: allChats.size,
        totalCalls: items.length,
        overallYield,
        allErrBlk,
      },
    };
  }, [items]);

  return (
    <div data-testid="sys06-workforce-layer-1" className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-0.5">
      {/* HEADER BAR: TỔNG HỢP ĐỘI HÌNH LỚP 1 */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-2 py-0.5 rounded bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/40 font-mono-tech text-[10px] font-bold text-[var(--accent-kicker)] uppercase">
            LỚP 1 · ĐỘI HÌNH NHÂN SỰ AI
          </span>
          <span className="text-[12px] text-[var(--text-secondary)] truncate">
            Mỗi nền tảng AI = 1 nhân sự đang trực ca · Bấm thẻ để chọn lọc hoặc mở thẳng nhật ký chi tiết
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
          <span className="px-2 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
            Nhân sự AI: <strong className="text-[var(--text-primary)]">{totals.aiCount}</strong>
          </span>
          <span className="px-2 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
            Chat Project: <strong className="text-sky-400">{totals.chatCount}</strong>
          </span>
          <span className="px-2 py-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
            Tổng lệnh: <strong className="text-[var(--text-primary)]">{totals.totalCalls}</strong>
          </span>
          <span
            className={`px-2 py-1 rounded-md border font-bold ${
              totals.overallYield >= 90
                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400'
                : totals.overallYield >= 75
                  ? 'border-amber-500/35 bg-amber-500/10 text-amber-400'
                  : 'border-red-500/35 bg-red-500/10 text-red-400'
            }`}
          >
            Tỷ lệ sạch: {totals.overallYield}%
          </span>
        </div>
      </div>

      {/* WORKFORCE CARDS GRID */}
      {members.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-10 text-center text-[12px] text-[var(--text-muted)]">
          Chưa có dữ liệu hoạt động của nhân sự AI trong phạm vi lọc hiện tại.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {members.map((m) => {
            const isSelected = selectedPlatform === m.platform;
            const errTotal = m.errorCount + m.blockedCount;
            const isHotActive = m.latestMsAgo !== null && m.latestMsAgo <= 15 * 60_000;
            const yieldBarColor =
              m.yieldPct >= 90
                ? 'bg-emerald-500'
                : m.yieldPct >= 75
                  ? 'bg-amber-500'
                  : 'bg-red-500';
            const yieldTextColor =
              m.yieldPct >= 90
                ? 'text-emerald-400'
                : m.yieldPct >= 75
                  ? 'text-amber-400'
                  : 'text-red-400';

            return (
              <div
                key={m.platform}
                onClick={() => onSelectPlatform(isSelected ? 'ALL' : m.platform)}
                className={`rounded-xl border bg-[var(--bg-surface)] p-3.5 flex flex-col gap-3 cursor-pointer transition-all ${
                  isSelected
                    ? 'border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)] bg-[var(--bg-elevated)]/60'
                    : 'border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                }`}
              >
                {/* CARD HEADER: AI IDENTITY & LIVE STATUS */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-lg border border-sky-500/35 bg-sky-500/10 flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4 text-sky-400" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-tech text-[13.5px] font-bold text-[var(--text-primary)] truncate">
                          {m.platform}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono-tech text-[9px] font-bold ${
                            isHotActive
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/35'
                              : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border border-[var(--border-hairline)]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${isHotActive ? 'bg-emerald-400 animate-pulse' : 'bg-[var(--text-muted)]'}`}
                          />
                          {isHotActive ? 'TRỰC CA' : formatAgeLabel(m.latestMsAgo)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1 mt-0.5 font-mono-tech text-[9.5px] text-[var(--text-muted)]">
                        {m.envs.map((env) => (
                          <span
                            key={env}
                            className="px-1 py-0.2 rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)]"
                          >
                            {env}
                          </span>
                        ))}
                        <span>· {fmtTime(m.latestAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className={`font-mono-tech text-[18px] font-bold leading-none font-tabular ${yieldTextColor}`}>
                      {m.yieldPct}%
                    </div>
                    <div className="text-[9.5px] text-[var(--text-muted)] mt-0.5">Tỷ lệ sạch</div>
                  </div>
                </div>

                {/* YIELD PROGRESS BAR */}
                <div className="space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-[var(--bg-canvas)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${yieldBarColor}`}
                      style={{ width: `${Math.max(4, m.yieldPct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between font-mono-tech text-[10px] text-[var(--text-muted)]">
                    <span>
                      OK <strong className="text-emerald-400">{m.successCount}</strong> · RUN{' '}
                      <strong className="text-amber-400">{m.runningCount}</strong>
                    </span>
                    <span className={errTotal > 0 ? 'text-red-400 font-bold' : ''}>
                      ERR {m.errorCount} · BLK {m.blockedCount}
                      {m.anomalyCount > 0 ? ` · !${m.anomalyCount}` : ''}
                    </span>
                  </div>
                </div>

                {/* 4 CORE WORKFORCE METRICS */}
                <div className="grid grid-cols-4 gap-1.5 font-mono-tech text-center">
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-1.5 px-1">
                    <div className="text-[13px] font-bold text-sky-400 font-tabular">{m.chatCount}</div>
                    <div className="text-[9px] text-[var(--text-muted)] uppercase">Chat Prj</div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-1.5 px-1">
                    <div className="text-[13px] font-bold text-[var(--text-primary)] font-tabular">{m.totalCalls}</div>
                    <div className="text-[9px] text-[var(--text-muted)] uppercase">Lệnh</div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-1.5 px-1">
                    <div className="text-[13px] font-bold text-amber-400 font-tabular">{m.workCount}</div>
                    <div className="text-[9px] text-[var(--text-muted)] uppercase">Work ID</div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-1.5 px-1">
                    <div className="text-[13px] font-bold text-[var(--text-secondary)] font-tabular">
                      {m.avgMs >= 1000 ? `${(m.avgMs / 1000).toFixed(1)}s` : `${m.avgMs}ms`}
                    </div>
                    <div className="text-[9px] text-[var(--text-muted)] uppercase">Avg MS</div>
                  </div>
                </div>

                {/* ACTION MIX */}
                <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[9.5px]">
                  <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                    <Zap className="w-3 h-3" />
                    Tác vụ:
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-orange-500/10 border border-orange-500/30 text-orange-400">
                    CODE {m.actBreakdown.code}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/10 border border-sky-500/30 text-sky-400">
                    READ {m.actBreakdown.read}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-purple-500/10 border border-purple-500/30 text-purple-400">
                    TEST/VRF {m.actBreakdown.testVrf}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-secondary)]">
                    OPS {m.actBreakdown.ops}
                  </span>
                </div>

                {/* RECENT CHAT PROJECTS PREVIEW (BRIDGE TO LAYER 2) */}
                <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 space-y-1">
                  <div className="flex items-center justify-between font-mono-tech text-[9.5px] font-bold text-[var(--text-muted)] uppercase">
                    <span className="inline-flex items-center gap-1">
                      <FolderKanban className="w-3 h-3 text-sky-400" />
                      Chat Project gần nhất ({m.chatCount})
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5" />
                      Lệnh
                    </span>
                  </div>
                  {m.recentChats.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-2 text-[10.5px] border-t border-[var(--border-hairline)]/60 pt-1"
                    >
                      <div className="min-w-0 flex items-center gap-1.5">
                        <span className="font-mono-tech text-[9.5px] text-amber-400 shrink-0">
                          {shortId(c.id, 11)}
                        </span>
                        <span className="text-[var(--text-primary)] truncate" title={c.title}>
                          {c.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 font-mono-tech text-[10px]">
                        <span className="text-[var(--text-secondary)] font-bold">{c.calls}</span>
                        {c.errCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 px-1 rounded bg-red-500/15 text-red-400 text-[9px] font-bold">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            {c.errCount}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* FOOTER ACTION */}
                <div className="flex items-center justify-between pt-1 border-t border-[var(--border-hairline)] mt-auto">
                  <span className="text-[10px] font-mono-tech text-[var(--text-muted)] inline-flex items-center gap-1">
                    <Layers className="w-3 h-3" />
                    {isSelected ? 'Đang chọn lọc nhân sự này' : 'Bấm thẻ để giữ lọc'}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenFeedForPlatform(m.platform);
                    }}
                    className="px-2.5 py-1 rounded-md border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/10 hover:bg-[var(--accent-primary)] hover:text-[var(--accent-primary-ink)] text-[var(--accent-kicker)] font-mono-tech text-[10px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <span>Soi log 14 cột</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
