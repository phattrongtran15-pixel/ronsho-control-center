import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Copy,
  FileCode2,
  FolderKanban,
  LayoutGrid,
  List,
  Sparkles,
} from 'lucide-react';
import {
  extractTarget,
  fmtTime,
  resolvePlatform,
  shortId,
  type TraceRecord,
} from './LiveTraceDetailDrawer';

export interface ChatProjectStep {
  tool: string;
  count: number;
  hasErr: boolean;
}

export interface ChatProjectSummary {
  key: string;
  chatId: string;
  title: string;
  platform: string;
  envs: string[];
  workIds: string[];
  totalCalls: number;
  successCount: number;
  runningCount: number;
  errorCount: number;
  blockedCount: number;
  anomalyCount: number;
  yieldPct: number;
  totalMs: number;
  avgMs: number;
  firstAt: string;
  latestAt: string;
  latestTs: number;
  latestMsAgo: number | null;
  acts: {
    read: number;
    code: number;
    ops: number;
    test: number;
    verify: number;
  };
  miniSequence: ChatProjectStep[];
  touchedTargets: string[];
}

type SortMode = 'RECENT' | 'CALLS' | 'ERRORS' | 'LOW_YIELD';

interface LiveTraceChatProjectLayerProps {
  items: TraceRecord[];
  selectedPlatform: string;
  selectedChatId: string;
  onSelectChat: (chatId: string) => void;
  onOpenFeedForChat: (platform: string, chatId: string) => void;
  onInspectWork: (workId: string) => void;
  onCopy: (text: string, label: string) => void;
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const sec = ms / 1000;
  if (sec < 60) return `${sec.toFixed(1)}s`;
  const min = Math.floor(sec / 60);
  const remSec = Math.round(sec % 60);
  return `${min}p${remSec}s`;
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

export const LiveTraceChatProjectLayer: React.FC<LiveTraceChatProjectLayerProps> = ({
  items,
  selectedPlatform,
  selectedChatId,
  onSelectChat,
  onOpenFeedForChat,
  onInspectWork,
  onCopy,
}) => {
  const [sortMode, setSortMode] = useState<SortMode>('RECENT');
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [layoutMode, setLayoutMode] = useState<'GRID' | 'TABLE'>('GRID');

  const projects = useMemo(() => {
    const now = Date.now();
    const map = new Map<
      string,
      {
        key: string;
        chatId: string;
        title: string;
        platform: string;
        envs: Set<string>;
        workIds: Set<string>;
        records: TraceRecord[];
        successCount: number;
        runningCount: number;
        errorCount: number;
        blockedCount: number;
        anomalyCount: number;
        totalMs: number;
        durCnt: number;
        firstAt: string;
        firstTs: number;
        latestAt: string;
        latestTs: number;
        acts: { read: number; code: number; ops: number; test: number; verify: number };
        targets: Set<string>;
      }
    >();

    for (const it of items) {
      const plat = resolvePlatform(it);
      const chatId = String(it.id_ai || it.session_id || it.platform_chat_id || 'UNBOUND');
      const key = `${plat}::${chatId}`;
      const ts = Date.parse(it.started_at || '') || 0;

      let entry = map.get(key);
      if (!entry) {
        entry = {
          key,
          chatId,
          title: String(it.chat_name || it.platform_chat_title || chatId),
          platform: plat,
          envs: new Set<string>(),
          workIds: new Set<string>(),
          records: [],
          successCount: 0,
          runningCount: 0,
          errorCount: 0,
          blockedCount: 0,
          anomalyCount: 0,
          totalMs: 0,
          durCnt: 0,
          firstAt: it.started_at || '',
          firstTs: ts || Number.MAX_SAFE_INTEGER,
          latestAt: it.started_at || '',
          latestTs: ts,
          acts: { read: 0, code: 0, ops: 0, test: 0, verify: 0 },
          targets: new Set<string>(),
        };
        map.set(key, entry);
      }

      entry.records.push(it);
      entry.envs.add(String(it.env || 'CLI').toUpperCase());
      if (it.work_id) entry.workIds.add(it.work_id);

      const st = String(it.status || '').toUpperCase();
      if (st === 'RUNNING') entry.runningCount += 1;
      else if (st === 'SUCCESS' || st === 'OK') entry.successCount += 1;
      else if (st === 'BLOCKED' || st.includes('DENY')) entry.blockedCount += 1;
      else entry.errorCount += 1;

      if (Array.isArray(it.anomalies) && it.anomalies.length > 0) entry.anomalyCount += 1;

      if (it.duration_ms != null && Number.isFinite(Number(it.duration_ms))) {
        entry.totalMs += Number(it.duration_ms);
        entry.durCnt += 1;
      }

      if (ts > 0 && ts < entry.firstTs) {
        entry.firstTs = ts;
        entry.firstAt = it.started_at || '';
      }
      if (ts >= entry.latestTs) {
        entry.latestTs = ts;
        entry.latestAt = it.started_at || '';
        if (it.chat_name || it.platform_chat_title) {
          entry.title = String(it.chat_name || it.platform_chat_title);
        }
      }

      const act = String(it.action_type || 'OPS').toUpperCase();
      if (act === 'READ' || act === 'PLAN') entry.acts.read += 1;
      else if (act === 'CODE' || act === 'DOC') entry.acts.code += 1;
      else if (act === 'TEST' || act === 'DEBUG') entry.acts.test += 1;
      else if (act === 'VERIFY') entry.acts.verify += 1;
      else entry.acts.ops += 1;

      const tgt = extractTarget(it);
      if (tgt) entry.targets.add(tgt);
    }

    const list: ChatProjectSummary[] = Array.from(map.values()).map((e) => {
      const totalCalls = e.records.length;
      const yieldPct = totalCalls > 0 ? Math.round((e.successCount / totalCalls) * 100) : 0;

      // Build chronological compressed mini-sequence (oldest -> newest, keep last 6 steps)
      const chrono = [...e.records].sort(
        (a, b) => (Date.parse(a.started_at || '') || 0) - (Date.parse(b.started_at || '') || 0)
      );
      const seq: ChatProjectStep[] = [];
      for (const r of chrono) {
        const tool = String(r.tool_name || r.action_type || 'op');
        const st = String(r.status || '').toUpperCase();
        const isErr = st === 'ERROR' || st === 'BLOCKED' || st.includes('ERR') || st.includes('DENY');
        const last = seq[seq.length - 1];
        if (last && last.tool === tool && last.hasErr === isErr) {
          last.count += 1;
        } else {
          seq.push({ tool, count: 1, hasErr: isErr });
        }
      }

      return {
        key: e.key,
        chatId: e.chatId,
        title: e.title,
        platform: e.platform,
        envs: Array.from(e.envs).sort(),
        workIds: Array.from(e.workIds),
        totalCalls,
        successCount: e.successCount,
        runningCount: e.runningCount,
        errorCount: e.errorCount,
        blockedCount: e.blockedCount,
        anomalyCount: e.anomalyCount,
        yieldPct,
        totalMs: Math.round(e.totalMs),
        avgMs: e.durCnt > 0 ? Math.round(e.totalMs / e.durCnt) : 0,
        firstAt: e.firstAt,
        latestAt: e.latestAt,
        latestTs: e.latestTs,
        latestMsAgo: e.latestTs > 0 ? Math.max(0, now - e.latestTs) : null,
        acts: e.acts,
        miniSequence: seq.slice(-6),
        touchedTargets: Array.from(e.targets).slice(0, 3),
      };
    });

    const filteredList = onlyErrors
      ? list.filter((p) => p.errorCount + p.blockedCount + p.anomalyCount > 0)
      : list;

    return filteredList.sort((a, b) => {
      if (sortMode === 'CALLS') return b.totalCalls - a.totalCalls || b.latestTs - a.latestTs;
      if (sortMode === 'ERRORS') {
        const ea = a.errorCount + a.blockedCount;
        const eb = b.errorCount + b.blockedCount;
        return eb - ea || b.totalCalls - a.totalCalls;
      }
      if (sortMode === 'LOW_YIELD') return a.yieldPct - b.yieldPct || b.totalCalls - a.totalCalls;
      return b.latestTs - a.latestTs || b.totalCalls - a.totalCalls;
    });
  }, [items, sortMode, onlyErrors]);

  return (
    <div data-testid="sys06-chat-project-layer-2" className="space-y-2.5">
      {/* HEADER BAR: LỚP 2 */}
      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/40 font-mono-tech text-[10px] font-bold text-sky-400 uppercase inline-flex items-center gap-1">
            <FolderKanban className="w-3 h-3" />
            LỚP 2 · CHAT PROJECT ({projects.length})
          </span>
          <span className="text-[11.5px] text-[var(--text-secondary)] truncate">
            Phạm vi:{' '}
            <strong className="text-[var(--text-primary)] font-mono-tech">
              {selectedPlatform === 'ALL' ? 'Tất cả Nhân sự AI' : selectedPlatform}
            </strong>{' '}
            · Mỗi Chat ID = 1 phiên Project độc lập
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[10px]">
          <button
            type="button"
            onClick={() => setOnlyErrors((v) => !v)}
            className={`h-6 px-2 rounded border font-bold inline-flex items-center gap-1 cursor-pointer ${
              onlyErrors
                ? 'border-red-500 bg-red-500/20 text-red-400'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <AlertTriangle className="w-3 h-3" />
            <span>Có lỗi/chặn</span>
          </button>

          <select
            aria-label="Sắp xếp Chat Project"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="h-6 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-semibold cursor-pointer"
          >
            <option value="RECENT">Sắp xếp: Gần nhất</option>
            <option value="CALLS">Nhiều lệnh nhất</option>
            <option value="ERRORS">Nhiều lỗi nhất</option>
            <option value="LOW_YIELD">Tỷ lệ sạch thấp nhất</option>
          </select>

          <div className="inline-flex rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] overflow-hidden">
            <button
              type="button"
              onClick={() => setLayoutMode('GRID')}
              title="Xem dạng thẻ"
              className={`h-6 px-2 inline-flex items-center cursor-pointer ${
                layoutMode === 'GRID'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <LayoutGrid className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('TABLE')}
              title="Xem dạng bảng gọn"
              className={`h-6 px-2 inline-flex items-center cursor-pointer ${
                layoutMode === 'TABLE'
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              <List className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* EMPTY STATE */}
      {projects.length === 0 ? (
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-[12px] text-[var(--text-muted)]">
          Không có Chat Project nào khớp bộ lọc hiện tại.
        </div>
      ) : layoutMode === 'TABLE' ? (
        /* COMPACT TABLE VIEW */
        <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-x-auto">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="bg-[var(--bg-elevated)] border-b border-[var(--border-strong)] font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
              <tr>
                <th className="py-2 px-3">Chat Project / ID_AI</th>
                <th className="py-2 px-2">Nhân sự</th>
                <th className="py-2 px-2 text-right">Lệnh</th>
                <th className="py-2 px-2">Cơ cấu (R/C/O/T/V)</th>
                <th className="py-2 px-2 text-right">Sạch %</th>
                <th className="py-2 px-2 text-right">Lỗi/Chặn</th>
                <th className="py-2 px-2 text-right">Tổng thời lượng</th>
                <th className="py-2 px-2 text-right">Cập nhật</th>
                <th className="py-2 px-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {projects.map((p) => {
                const errTot = p.errorCount + p.blockedCount;
                const isSelected = selectedChatId === p.chatId;
                const yieldCls =
                  p.yieldPct >= 90 ? 'text-emerald-400' : p.yieldPct >= 75 ? 'text-amber-400' : 'text-red-400';
                return (
                  <tr
                    key={p.key}
                    onClick={() => onSelectChat(isSelected ? 'ALL' : p.chatId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[var(--bg-elevated)]/90' : 'hover:bg-[var(--bg-hover)]'
                    }`}
                  >
                    <td className="py-2 px-3 max-w-[260px]">
                      <div className="font-semibold text-[var(--text-primary)] truncate" title={p.title}>
                        {p.title}
                      </div>
                      <div className="font-mono-tech text-[9.5px] text-amber-400">{p.chatId}</div>
                    </td>
                    <td className="py-2 px-2 font-mono-tech text-[10.5px] font-bold text-sky-400 whitespace-nowrap">
                      {p.platform}
                    </td>
                    <td className="py-2 px-2 font-mono-tech font-bold text-right font-tabular">
                      {p.totalCalls}
                    </td>
                    <td className="py-2 px-2 font-mono-tech text-[10px] text-[var(--text-secondary)] whitespace-nowrap">
                      R:{p.acts.read} · C:{p.acts.code} · O:{p.acts.ops} · T:{p.acts.test} · V:{p.acts.verify}
                    </td>
                    <td className={`py-2 px-2 font-mono-tech font-bold text-right font-tabular ${yieldCls}`}>
                      {p.yieldPct}%
                    </td>
                    <td className="py-2 px-2 font-mono-tech text-right font-tabular whitespace-nowrap">
                      {errTot > 0 ? (
                        <span className="text-red-400 font-bold">
                          {p.errorCount}/{p.blockedCount}
                        </span>
                      ) : (
                        <span className="text-[var(--text-muted)]">0</span>
                      )}
                    </td>
                    <td className="py-2 px-2 font-mono-tech text-[10px] text-[var(--text-secondary)] text-right whitespace-nowrap font-tabular">
                      {formatDuration(p.totalMs)}
                    </td>
                    <td className="py-2 px-2 font-mono-tech text-[10px] text-[var(--text-muted)] text-right whitespace-nowrap">
                      {fmtTime(p.latestAt)}
                    </td>
                    <td className="py-2 px-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => onOpenFeedForChat(p.platform, p.chatId)}
                        className="px-2 py-0.5 rounded border border-[var(--accent-primary)]/45 bg-[var(--accent-primary)]/10 hover:bg-[var(--accent-primary)] hover:text-[var(--accent-primary-ink)] text-[var(--accent-kicker)] font-mono-tech text-[10px] font-bold cursor-pointer"
                      >
                        Log 14 cột →
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* GRID CARD VIEW */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {projects.map((p) => {
            const errTot = p.errorCount + p.blockedCount;
            const isSelected = selectedChatId === p.chatId;
            const isActiveNow = p.runningCount > 0 || (p.latestMsAgo !== null && p.latestMsAgo <= 15 * 60_000);
            const yieldBarColor =
              p.yieldPct >= 90 ? 'bg-emerald-500' : p.yieldPct >= 75 ? 'bg-amber-500' : 'bg-red-500';
            const yieldTextColor =
              p.yieldPct >= 90 ? 'text-emerald-400' : p.yieldPct >= 75 ? 'text-amber-400' : 'text-red-400';

            return (
              <div
                key={p.key}
                onClick={() => onSelectChat(isSelected ? 'ALL' : p.chatId)}
                className={`rounded-xl border bg-[var(--bg-surface)] p-3.5 flex flex-col gap-2.5 cursor-pointer transition-all ${
                  isSelected
                    ? 'border-sky-500 ring-1 ring-sky-500 bg-[var(--bg-elevated)]/60'
                    : 'border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                }`}
              >
                {/* ROW 1: TITLE + ID_AI + PLATFORM + YIELD */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded border border-sky-500/35 bg-sky-500/10 font-mono-tech text-[9.5px] font-bold text-sky-400">
                        {p.platform}
                      </span>
                      <span className="px-1.5 py-0.5 rounded border border-amber-500/35 bg-amber-500/10 font-mono-tech text-[9.5px] font-bold text-amber-400">
                        {p.chatId}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onCopy(p.chatId, 'Chat ID');
                        }}
                        title="Sao chép Chat ID"
                        className="p-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <span
                        className={`px-1.5 py-0.5 rounded font-mono-tech text-[9px] font-bold ${
                          isActiveNow
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/35'
                            : 'bg-[var(--bg-canvas)] text-[var(--text-muted)] border border-[var(--border-hairline)]'
                        }`}
                      >
                        {isActiveNow ? 'ĐANG CHẠY' : formatAgeLabel(p.latestMsAgo)}
                      </span>
                    </div>
                    <div
                      className="text-[13px] font-bold text-[var(--text-primary)] leading-snug truncate"
                      title={p.title}
                    >
                      {p.title}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className={`font-mono-tech text-[17px] font-bold leading-none font-tabular ${yieldTextColor}`}>
                      {p.yieldPct}%
                    </div>
                    <div className="text-[9.5px] text-[var(--text-muted)] mt-0.5">
                      {p.totalCalls} lệnh
                    </div>
                  </div>
                </div>

                {/* ROW 2: YIELD BAR + TIMING + WORK IDS */}
                <div className="space-y-1.5">
                  <div className="h-1.5 w-full rounded-full bg-[var(--bg-canvas)] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${yieldBarColor}`}
                      style={{ width: `${Math.max(4, p.yieldPct)}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[10px] text-[var(--text-muted)]">
                    <span>
                      OK <strong className="text-emerald-400">{p.successCount}</strong>
                      {p.runningCount > 0 && (
                        <>
                          {' '}· RUN <strong className="text-amber-400">{p.runningCount}</strong>
                        </>
                      )}
                      {' '}·{' '}
                      <span className={errTot > 0 ? 'text-red-400 font-bold' : ''}>
                        ERR {p.errorCount} · BLK {p.blockedCount}
                      </span>
                      {p.anomalyCount > 0 && <span className="text-amber-400 font-bold"> · !{p.anomalyCount}</span>}
                    </span>
                    <span className="inline-flex items-center gap-1 font-tabular">
                      <Clock className="w-3 h-3" />
                      {fmtTime(p.firstAt)} → {fmtTime(p.latestAt)} ({formatDuration(p.totalMs)} · avg{' '}
                      {formatDuration(p.avgMs)})
                    </span>
                  </div>
                </div>

                {/* ROW 3: 5 ACTION COUNTERS */}
                <div className="grid grid-cols-5 gap-1 font-mono-tech text-center text-[9.5px]">
                  <div className="rounded border border-sky-500/25 bg-sky-500/10 py-1 text-sky-400">
                    <div className="font-bold text-[11.5px] font-tabular">{p.acts.read}</div>
                    <div>READ</div>
                  </div>
                  <div className="rounded border border-orange-500/25 bg-orange-500/10 py-1 text-orange-400">
                    <div className="font-bold text-[11.5px] font-tabular">{p.acts.code}</div>
                    <div>CODE</div>
                  </div>
                  <div className="rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] py-1 text-[var(--text-secondary)]">
                    <div className="font-bold text-[11.5px] font-tabular">{p.acts.ops}</div>
                    <div>OPS</div>
                  </div>
                  <div className="rounded border border-purple-500/25 bg-purple-500/10 py-1 text-purple-400">
                    <div className="font-bold text-[11.5px] font-tabular">{p.acts.test}</div>
                    <div>TEST</div>
                  </div>
                  <div className="rounded border border-emerald-500/25 bg-emerald-500/10 py-1 text-emerald-400">
                    <div className="font-bold text-[11.5px] font-tabular">{p.acts.verify}</div>
                    <div>VERIFY</div>
                  </div>
                </div>

                {/* ROW 4: MINI EXECUTION SEQUENCE PREVIEW */}
                <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 space-y-1.5">
                  <div className="flex items-center justify-between font-mono-tech text-[9.5px] font-bold text-[var(--text-muted)] uppercase">
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-[var(--accent-kicker)]" />
                      Mạch thao tác gần nhất (cũ → mới)
                    </span>
                    <span>{p.envs.join(' · ')}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 font-mono-tech text-[10px]">
                    {p.miniSequence.map((st, idx) => (
                      <React.Fragment key={`${st.tool}-${idx}`}>
                        {idx > 0 && <span className="text-[var(--text-muted)]">→</span>}
                        <span
                          className={`px-1.5 py-0.5 rounded border ${
                            st.hasErr
                              ? 'border-red-500/45 bg-red-500/15 text-red-400 font-bold'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                          }`}
                        >
                          {st.tool}
                          {st.count > 1 ? ` ×${st.count}` : ''}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>

                  {p.touchedTargets.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 pt-1 border-t border-[var(--border-hairline)]/60 font-mono-tech text-[9.5px] text-[var(--text-secondary)]">
                      <FileCode2 className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                      {p.touchedTargets.map((t) => (
                        <span
                          key={t}
                          title={t}
                          className="px-1.5 py-0.5 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] max-w-[200px] truncate"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* ROW 5: WORK IDS + DRILL-DOWN ACTIONS */}
                <div
                  className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-hairline)] mt-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex flex-wrap items-center gap-1 font-mono-tech text-[9.5px]">
                    {p.workIds.length > 0 ? (
                      p.workIds.slice(0, 2).map((wid) => (
                        <button
                          key={wid}
                          type="button"
                          onClick={() => onInspectWork(wid)}
                          title={`Mở Inspector cho ${wid}`}
                          className="px-1.5 py-0.5 rounded border border-sky-500/35 bg-sky-500/10 text-sky-400 hover:underline cursor-pointer"
                        >
                          {shortId(wid, 12)}
                        </button>
                      ))
                    ) : (
                      <span className="text-[var(--text-muted)]">Chưa gắn Work ID</span>
                    )}
                    {p.workIds.length > 2 && (
                      <span className="text-[var(--text-muted)]">+{p.workIds.length - 2}</span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenFeedForChat(p.platform, p.chatId)}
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
