import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';
import { useAiosAdapter } from '../state/AiosAdapterContext';
import { A2APipelineRibbon } from '../components/a2a/A2APipelineRibbon';
import {
  SfAntennaRadiowaves,
  SfArrowClockwise,
  SfArrowDownDoc,
  SfBookClosed,
  SfChevronDown,
  SfExclamationTriangle,
  SfFilterCircle,
  SfLockFill,
  SfMagnifyingGlass,
  SfPauseFill,
  SfPlayFill,
  SfShieldCheck,
  SfSidebarLeft,
  SfWaveformPulse,
  SfXmarkCircle,
} from '../components/icons/AppleSymbols';
import {
  AI_SOURCE_LIST,
  DEMO_TOTAL_DB_ROWS,
  TRACE_SORT_OPTIONS,
  TRACE_STREAM_URL,
  computeTraceStats,
  exportTracesToCsv,
  fetchLiveTracesPage,
  filterTraceRecords,
  generateDemoTraceRecords,
  generateSimulatedLiveTraceEvent,
  normalizeIncomingTraceRow,
  shortenActorId,
  sortTraceRecords,
} from '../data/agentLiveTrace';
import { TraceDetailPanel } from '../components/trace/TraceDetailPanel';
import type {
  AgentTraceRecord,
  TraceActionKind,
  TraceAiSource,
  TraceConcreteAiSource,
  TraceConnectionMode,
  TraceEnvKind,
  TraceSortMode,
  TraceSseState,
  TraceStatusFilter,
  TraceTimeWindow,
  TraceVisibleSections,
} from '../types/agentLiveTrace';

const STATUS_FILTER_OPTIONS: readonly { id: TraceStatusFilter; label: string }[] = [
  { id: 'ALL STATUS', label: 'Tất cả' },
  { id: 'RUNNING', label: 'Đang chạy' },
  { id: 'ERROR', label: 'Lỗi' },
  { id: 'BLOCKED', label: 'Bị chặn' },
  { id: 'ANOMALIES', label: 'Bất thường' },
];

const AI_BADGE_COLORS: Record<TraceConcreteAiSource, string> = {
  GPT: 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  GEMINI: 'border-sky-500/45 bg-sky-500/12 text-sky-700 dark:text-sky-300',
  CODEX: 'border-teal-500/45 bg-teal-500/12 text-teal-700 dark:text-teal-300',
  CLAUDE: 'border-amber-500/45 bg-amber-500/12 text-amber-700 dark:text-amber-300',
  KILO: 'border-rose-500/45 bg-rose-500/12 text-rose-700 dark:text-rose-300',
  ANTIGRAVITY: 'border-orange-500/45 bg-orange-500/12 text-orange-700 dark:text-orange-300',
  OPENCLAW: 'border-violet-500/45 bg-violet-500/12 text-violet-700 dark:text-violet-300',
  OPENCODE: 'border-indigo-500/45 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
  GOOSE: 'border-lime-500/45 bg-lime-500/12 text-lime-700 dark:text-lime-300',
  HERMES: 'border-pink-500/45 bg-pink-500/12 text-pink-700 dark:text-pink-300',
};

const ACTION_BADGE_COLORS: Record<TraceActionKind, string> = {
  READ: 'border-sky-500/45 bg-sky-500/12 text-sky-700 dark:text-sky-300',
  VERIFY: 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  OPS: 'border-slate-500/40 bg-slate-500/12 text-slate-700 dark:text-slate-300',
  DOC: 'border-violet-500/45 bg-violet-500/12 text-violet-700 dark:text-violet-300',
};

export const M14AgentLiveTrace: React.FC = () => {
  const { sidebarCollapsed, setSidebarCollapsed, navigate } = useControlCenter();
  const { adapter, config: bridgeConfig, connectionBadge } = useAiosAdapter();
  const [mode, setMode] = useState<TraceConnectionMode>(() =>
    bridgeConfig.mode === 'LIVE' ? 'LIVE' : 'DEMO'
  );
  const [sseState, setSseState] = useState<TraceSseState>('DEMO_SIMULATED');
  const [paused, setPaused] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [isLoadingPage, setIsLoadingPage] = useState(false);

  // Records & real DB total tracking (AIOS.db: X / Y)
  const [records, setRecords] = useState<AgentTraceRecord[]>(() =>
    bridgeConfig.mode === 'LIVE' ? [] : generateDemoTraceRecords(0, 150)
  );
  const [totalInDb, setTotalInDb] = useState<number>(() =>
    bridgeConfig.mode === 'LIVE' ? 0 : DEMO_TOTAL_DB_ROWS
  );
  // Click any row to toggle its inline 3-card Inspection & Compliance Audit Panel right underneath
  const [expandedTraceId, setExpandedTraceId] = useState<string | null>(null);

  // Collapsible unified left rail (Nguồn AI + SortLog + Bộ lọc)
  const [innerSidebarOpen, setInnerSidebarOpen] = useState(true);
  // Wide-Table Zen Mode: collapses both main Sidebar and inner AI Platform rail simultaneously
  const [zenWideMode, setZenWideMode] = useState(false);
  const prevSidebarRef = useRef<boolean>(false);
  // Hover/click expandable utility dock in top bar
  const [utilityDockOpen, setUtilityDockOpen] = useState(false);
  const dockCloseTimerRef = useRef<number | null>(null);

  // Filters & SortLog
  const [aiSource, setAiSource] = useState<TraceAiSource>('ALL AI');
  const [statusFilter, setStatusFilter] = useState<TraceStatusFilter>('ALL STATUS');
  const [envFilter, setEnvFilter] = useState<'ALL' | TraceEnvKind>('ALL');
  const [actionFilter, setActionFilter] = useState<'ALL' | TraceActionKind>('ALL');
  const [timeWindow, setTimeWindow] = useState<TraceTimeWindow>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<TraceSortMode>('TIME_DESC');

  // 3 Column Section Toggles: 1. NHÀ AI | 2. NHÀ RON-SHO | 3. VẬN HÀNH
  const [sections, setSections] = useState<TraceVisibleSections>({
    aiHouse: true,
    ronshoHouse: true,
    opsInfo: true,
  });

  const liveTickRef = useRef(1);
  const eventSourceRef = useRef<EventSource | null>(null);

  const openDockImmediate = () => {
    if (dockCloseTimerRef.current) {
      window.clearTimeout(dockCloseTimerRef.current);
      dockCloseTimerRef.current = null;
    }
    setUtilityDockOpen(true);
  };

  const scheduleDockClose = () => {
    if (dockCloseTimerRef.current) {
      window.clearTimeout(dockCloseTimerRef.current);
    }
    dockCloseTimerRef.current = window.setTimeout(() => {
      setUtilityDockOpen(false);
    }, 160);
  };

  const toggleZenWideMode = useCallback(() => {
    setZenWideMode((prev) => {
      const next = !prev;
      if (next) {
        prevSidebarRef.current = sidebarCollapsed;
        setSidebarCollapsed(true);
        setInnerSidebarOpen(false);
      } else {
        setSidebarCollapsed(prevSidebarRef.current);
        setInnerSidebarOpen(true);
      }
      return next;
    });
  }, [setSidebarCollapsed, sidebarCollapsed]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'z' || e.key === 'Z') {
        e.preventDefault();
        toggleZenWideMode();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleZenWideMode]);

  useEffect(() => {
    return () => {
      if (dockCloseTimerRef.current) window.clearTimeout(dockCloseTimerRef.current);
    };
  }, []);

  const loadInitialHistory = useCallback(
    async (targetMode: TraceConnectionMode, sinceDays: TraceTimeWindow) => {
      if (targetMode === 'DEMO') {
        const fresh = generateDemoTraceRecords(0, 150);
        setRecords(fresh);
        setTotalInDb(DEMO_TOTAL_DB_ROWS);
        setExpandedTraceId(null);
        setFallbackNotice(null);
        setSseState(paused ? 'PAUSED' : 'DEMO_SIMULATED');
        return;
      }

      setIsLoadingPage(true);
      setSseState('CONNECTING');

      // Prefer global AiosDataAdapter (routes via /api/aios-proxy/traces on HTTPS Preview)
      if (bridgeConfig.mode === 'LIVE') {
        const env = await adapter.listLiveTraces({ limit: 150, offset: 0 });
        setIsLoadingPage(false);
        if (env.ok && env.source === 'aios_db' && Array.isArray(env.data)) {
          setRecords(env.data);
          setTotalInDb(env.total_count ?? env.data.length);
          setExpandedTraceId(null);
          setFallbackNotice(null);
          setSseState(paused ? 'PAUSED' : 'LIVE_CONNECTED');
          return;
        }
        setRecords([]);
        setTotalInDb(0);
        setExpandedTraceId(null);
        setFallbackNotice(
          env.error ?? `Không thể tải Live Traces từ Bridge (${adapter.baseUrl}) — đang giữ trạng thái UNKNOWN.`
        );
        setSseState(paused ? 'PAUSED' : 'FALLBACK_DEMO');
        return;
      }

      const res = await fetchLiveTracesPage({ limit: 150, offset: 0, sinceDays });
      setIsLoadingPage(false);

      if (res.connected) {
        setRecords(res.rows);
        setTotalInDb(res.totalInDb);
        setExpandedTraceId(null);
        setFallbackNotice(null);
        setSseState(paused ? 'PAUSED' : 'LIVE_CONNECTED');
      } else {
        const demoRows = generateDemoTraceRecords(0, 150);
        setRecords(demoRows);
        setTotalInDb(DEMO_TOTAL_DB_ROWS);
        setExpandedTraceId(null);
        setFallbackNotice(res.errorMessage);
        setSseState(paused ? 'PAUSED' : 'FALLBACK_DEMO');
      }
    },
    [adapter, bridgeConfig.mode, paused]
  );

  // Sync automatically with global LIVE (AIOS.db) <-> MOCK mode switches
  useEffect(() => {
    if (bridgeConfig.mode === 'LIVE' && connectionBadge === 'LIVE_AIOS_DB') {
      setMode('LIVE');
      void loadInitialHistory('LIVE', timeWindow);
    } else if (bridgeConfig.mode === 'MOCK') {
      setMode('DEMO');
      void loadInitialHistory('DEMO', timeWindow);
    }
  }, [bridgeConfig.mode, connectionBadge, loadInitialHistory, timeWindow]);

  // Real Bridge polling in LIVE mode (no fake simulated rows injected!), or gentle simulated SSE in DEMO
  useEffect(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }

    if (paused) {
      setSseState('PAUSED');
      return;
    }

    if (mode === 'LIVE' && bridgeConfig.mode === 'LIVE') {
      const pollTimer = window.setInterval(() => {
        void adapter.listLiveTraces({ limit: 150, offset: 0 }).then((env) => {
          if (env.ok && env.source === 'aios_db' && Array.isArray(env.data)) {
            setRecords(env.data);
            setTotalInDb(env.total_count ?? env.data.length);
            setFallbackNotice(null);
            setSseState('LIVE_CONNECTED');
          }
        });
      }, 12000);
      return () => window.clearInterval(pollTimer);
    }

    if (mode === 'LIVE' && sseState === 'LIVE_CONNECTED' && typeof EventSource !== 'undefined') {
      try {
        const es = new EventSource(TRACE_STREAM_URL);
        eventSourceRef.current = es;
        es.onmessage = (ev) => {
          try {
            const parsed = JSON.parse(ev.data) as Record<string, unknown>;
            const nextRow = normalizeIncomingTraceRow(parsed);
            setRecords((prev) => [nextRow, ...prev].slice(0, 500));
            setTotalInDb((n) => n + 1);
          } catch {
            // ignore malformed heartbeat frame
          }
        };
        es.onerror = () => {
          es.close();
          eventSourceRef.current = null;
          setSseState('FALLBACK_DEMO');
          setFallbackNotice(
            'Mất luồng SSE thời gian thực từ http://127.0.0.1:8001/traces/stream — tạm chuyển sang luồng Demo Mode.'
          );
        };
        return () => {
          es.close();
          eventSourceRef.current = null;
        };
      } catch {
        setSseState('FALLBACK_DEMO');
      }
    }

    // Gentle Demo simulated live SSE stream (prepends a realistic trace every 6s)
    const timer = window.setInterval(() => {
      const incoming = generateSimulatedLiveTraceEvent(liveTickRef.current);
      liveTickRef.current += 1;
      setRecords((prev) => [incoming, ...prev].slice(0, 500));
      setTotalInDb((n) => n + 1);
    }, 6000);

    return () => window.clearInterval(timer);
  }, [adapter, bridgeConfig.mode, mode, paused, sseState]);

  const handleSwitchMode = (nextMode: TraceConnectionMode) => {
    setMode(nextMode);
    void loadInitialHistory(nextMode, timeWindow);
  };

  const handleTimeWindowChange = (nextWindow: TraceTimeWindow) => {
    setTimeWindow(nextWindow);
    if (mode === 'LIVE') {
      void loadInitialHistory('LIVE', nextWindow);
    }
  };

  const handleLoadMore = async (batchSize: 150 | 500) => {
    const currentOffset = records.length;
    if (mode === 'LIVE' && bridgeConfig.mode === 'LIVE') {
      setIsLoadingPage(true);
      const env = await adapter.listLiveTraces({ limit: batchSize, offset: currentOffset });
      setIsLoadingPage(false);
      if (env.ok && env.source === 'aios_db' && Array.isArray(env.data)) {
        setRecords((prev) => {
          const seen = new Set(prev.map((r) => r.trace_id));
          const uniqueNew = env.data!.filter((r) => !seen.has(r.trace_id));
          const merged = [...prev, ...uniqueNew];
          setTotalInDb(merged.length);
          return merged;
        });
      }
      return;
    }

    if (currentOffset >= totalInDb) return;
    setIsLoadingPage(true);

    if (mode === 'LIVE' && sseState === 'LIVE_CONNECTED') {
      const res = await fetchLiveTracesPage({
        limit: batchSize,
        offset: currentOffset,
        sinceDays: timeWindow,
      });
      setIsLoadingPage(false);
      if (res.connected) {
        setRecords((prev) => {
          const seen = new Set(prev.map((r) => r.trace_id));
          const uniqueNew = res.rows.filter((r) => !seen.has(r.trace_id));
          return [...prev, ...uniqueNew];
        });
        setTotalInDb(res.totalInDb);
        return;
      }
    }

    const nextBatch = generateDemoTraceRecords(currentOffset, batchSize);
    setRecords((prev) => {
      const seen = new Set(prev.map((r) => r.trace_id));
      const uniqueNew = nextBatch.filter((r) => !seen.has(r.trace_id));
      return [...prev, ...uniqueNew];
    });
    setIsLoadingPage(false);
  };

  const toggleSection = (key: keyof TraceVisibleSections) => {
    setSections((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next.aiHouse && !next.ronshoHouse && !next.opsInfo) {
        return prev;
      }
      return next;
    });
  };

  const hasActiveFilters =
    aiSource !== 'ALL AI' ||
    statusFilter !== 'ALL STATUS' ||
    envFilter !== 'ALL' ||
    actionFilter !== 'ALL' ||
    timeWindow !== '' ||
    searchQuery.trim() !== '' ||
    sortMode !== 'TIME_DESC';

  const resetAllFilters = () => {
    setAiSource('ALL AI');
    setStatusFilter('ALL STATUS');
    setEnvFilter('ALL');
    setActionFilter('ALL');
    setTimeWindow('');
    setSearchQuery('');
    setSortMode('TIME_DESC');
  };

  const stats = useMemo(() => computeTraceStats(records), [records]);

  const filteredRecords = useMemo(() => {
    const filtered = filterTraceRecords(records, {
      aiSource,
      statusFilter,
      env: envFilter,
      action: actionFilter,
      timeWindow,
      searchQuery,
    });
    return sortTraceRecords(filtered, sortMode);
  }, [actionFilter, aiSource, envFilter, records, searchQuery, sortMode, statusFilter, timeWindow]);

  const visibleColCount =
    (sections.aiHouse ? 4 : 0) + (sections.ronshoHouse ? 3 : 0) + (sections.opsInfo ? 7 : 0);

  const handleExportCsv = () => {
    const csv = exportTracesToCsv(filteredRecords);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ronsho_agent_live_trace_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFilterByWorkId = (workId: string) => {
    setSearchQuery(workId);
  };

  const handleToggleRow = (traceId: string) => {
    setExpandedTraceId((prev) => (prev === traceId ? null : traceId));
  };

  const handleInspectA2A = (trace: AgentTraceRecord) => {
    const targetSubTab =
      trace.actor_id.toUpperCase() === 'UNKNOWN' || trace.status === 'BLOCKED'
        ? 'auth-guardrails'
        : 'traffic-log';
    navigate('M12_A2A_INSPECTOR', { type: 'WORK', id: trace.work_id }, false, targetSubTab);
  };

  const sseLabel = paused
    ? 'TẠM DỪNG'
    : sseState === 'LIVE_CONNECTED'
      ? 'SSE :8001'
      : sseState === 'FALLBACK_DEMO'
        ? 'SSE (DEMO)'
        : 'LIVE SSE';

  const activeSectionsCount =
    (sections.aiHouse ? 1 : 0) + (sections.ronshoHouse ? 1 : 0) + (sections.opsInfo ? 1 : 0);

  return (
    <div className="space-y-2.5 min-w-0" data-testid="module-m14-agent-live-trace">
      {/* SINGLE RAZOR-SLIM STICKY HEADER (Zero duplicate search bar, Hover-Expandable Utility Dock) */}
      <header
        data-testid="report-masthead"
        className="sticky top-0 z-20 top-header-surface border-b border-[var(--border-hairline)] shadow-[0_6px_18px_-10px_rgba(0,0,0,0.55)] -mx-3.5 sm:-mx-5 xl:-mx-6 px-3.5 sm:px-5 xl:px-6 h-11 flex items-center justify-between gap-2 min-w-0"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <SfWaveformPulse size={16} className="text-[var(--accent-primary)] shrink-0" />
            <h1 className="font-display text-[15px] sm:text-[16px] font-bold tracking-[-0.015em] text-[var(--text-primary)] whitespace-nowrap">
              Agent Live Trace
            </h1>
            <span className="font-mono-tech text-[10.5px] text-[var(--text-muted)] hidden md:inline">
              v2.9.2
            </span>
          </div>

          <span
            className={`h-6 px-2 rounded-md border font-mono-tech text-xs md:text-[11px] inline-flex items-center gap-1.5 font-bold whitespace-nowrap ${
              paused
                ? 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                : 'border-orange-500/45 bg-orange-500/12 text-orange-600 dark:text-orange-400'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${paused ? 'bg-[var(--text-muted)]' : 'bg-orange-500'}`}
              aria-hidden="true"
            />
            <span>{sseLabel}</span>
          </span>

          <div
            data-testid="aios-db-counter"
            className="hidden sm:inline-flex items-center h-6 px-2 rounded-md border border-sky-500/35 bg-sky-500/10 font-mono-tech text-xs md:text-[11px] font-bold text-sky-700 dark:text-sky-300 tabular-nums whitespace-nowrap"
          >
            AIOS.db: {records.length.toLocaleString('vi-VN')} / {totalInDb.toLocaleString('vi-VN')}
          </div>
        </div>

        {/* Right Controls: Streamlined 3-action strip (Pause + Reload + Hover-Expandable Utility Dock) */}
        <div className="flex items-center gap-1.5 shrink-0">
          {expandedTraceId && (
            <button
              type="button"
              onClick={() => setExpandedTraceId(null)}
              className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
            >
              <SfXmarkCircle size={12} />
              <span className="hidden sm:inline">Đóng kiểm tra</span>
            </button>
          )}

          <button
            type="button"
            data-testid="m14-zen-mode-btn"
            aria-pressed={zenWideMode}
            onClick={toggleZenWideMode}
            title={zenWideMode ? 'Thu về chế độ chuẩn (Z)' : 'Mở rộng bảng toàn chiều ngang (Z)'}
            className={`h-7 px-2 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              zenWideMode
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
            }`}
          >
            {zenWideMode ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            <span className="hidden md:inline">{zenWideMode ? 'Thu gọn' : 'Bảng rộng'}</span>
            <kbd className="hidden lg:inline font-mono-tech text-xs md:text-[11px] opacity-80">Z</kbd>
          </button>

          <button
            type="button"
            data-testid="trace-pause-btn"
            onClick={() => setPaused((p) => !p)}
            title={paused ? 'Tiếp tục luồng SSE' : 'Tạm dừng luồng SSE'}
            className={`h-7 px-2.5 rounded-md border text-[11.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
              paused
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-strong)]'
            }`}
          >
            {paused ? <SfPlayFill size={11} /> : <SfPauseFill size={11} />}
            <span>{paused ? 'Chạy' : 'Dừng'}</span>
          </button>

          <button
            type="button"
            data-testid="trace-reload-btn"
            onClick={() => void loadInitialHistory(mode, timeWindow)}
            title="Tải lại lịch sử từ AIOS.db"
            aria-label="Tải lại lịch sử"
            className="h-7 w-7 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center cursor-pointer transition-colors"
          >
            <SfArrowClockwise size={13} className={isLoadingPage ? 'animate-spin' : ''} />
          </button>

          {/* HOVER-EXPANDABLE UTILITY DOCK (Demo/Live · CSV · 3 Zone Toggles · Fail-Closed Telemetry) */}
          <div
            className="relative"
            data-testid="trace-utility-dock"
            onMouseEnter={openDockImmediate}
            onMouseLeave={scheduleDockClose}
          >
            <button
              type="button"
              data-testid="trace-utility-dock-trigger"
              aria-expanded={utilityDockOpen}
              aria-label="Mở tiện ích nâng cao (Nguồn Demo/Live, Phân khu cột, CSV)"
              onClick={() => setUtilityDockOpen((v) => !v)}
              className={`h-7 px-2.5 rounded-md border text-[11.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                utilityDockOpen
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <SfFilterCircle size={13} className="text-[var(--accent-primary)]" />
              <span>Tiện ích</span>
              <span className="font-mono-tech text-xs md:text-[11px] px-1 rounded bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                {mode === 'LIVE' ? 'LIVE' : `${activeSectionsCount}/3`}
              </span>
            </button>

            {utilityDockOpen && (
              <div
                data-testid="trace-utility-dock-panel"
                role="region"
                aria-label="Bảng tiện ích nâng cao Agent Live Trace"
                className="absolute right-0 top-full mt-1.5 w-[308px] max-w-[calc(100vw-24px)] rounded-[var(--ui-radius)] bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl p-3 space-y-3 z-40"
              >
                {/* Row 1: Data Source Mode (Demo vs Live :8001) */}
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)]">
                  <div>
                    <div className="text-[12px] font-bold text-[var(--text-primary)]">Nguồn luồng SSE</div>
                    <div className="text-[10.5px] text-[var(--text-muted)]">Demo mô phỏng hoặc Bridge :8001</div>
                  </div>
                  <div
                    role="group"
                    aria-label="Chọn chế độ dữ liệu"
                    className="inline-flex items-center h-7 rounded-md border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-0.5 shrink-0"
                  >
                    <button
                      type="button"
                      data-testid="trace-mode-demo"
                      aria-pressed={mode === 'DEMO'}
                      onClick={() => handleSwitchMode('DEMO')}
                      className={`h-full px-2 rounded text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                        mode === 'DEMO'
                          ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      Demo
                    </button>
                    <button
                      type="button"
                      data-testid="trace-mode-live"
                      aria-pressed={mode === 'LIVE'}
                      onClick={() => handleSwitchMode('LIVE')}
                      className={`h-full px-2 rounded text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                        mode === 'LIVE'
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <SfAntennaRadiowaves size={11} />
                      <span>Live</span>
                    </button>
                  </div>
                </div>

                {/* Row 2: 3 Column Zone Toggles */}
                <div className="space-y-1.5 pb-2.5 border-b border-[var(--border-hairline)]">
                  <div className="text-[11px] font-mono-tech font-bold uppercase tracking-[0.06em] text-[var(--text-muted)]">
                    Phân khu cột bảng
                  </div>
                  <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Bật tắt 3 phân khu cột bảng">
                    {(
                      [
                        { key: 'aiHouse', label: '1. Nhà AI', tid: 'section-toggle-ai' },
                        { key: 'ronshoHouse', label: '2. RON-SHO', tid: 'section-toggle-ronsho' },
                        { key: 'opsInfo', label: '3. Vận hành', tid: 'section-toggle-ops' },
                      ] as const
                    ).map((sec) => {
                      const active = sections[sec.key];
                      return (
                        <button
                          key={sec.key}
                          type="button"
                          data-testid={sec.tid}
                          aria-pressed={active}
                          onClick={() => toggleSection(sec.key)}
                          className={`h-7 px-1.5 rounded-md border text-[10.5px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                            active
                              ? 'border-sky-500/70 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {sec.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Row 3: Guardrail Telemetry Summary + CSV Export */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-mono-tech text-xs md:text-[11px]">
                    <span className="h-6 px-1.5 rounded border border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 inline-flex items-center gap-1 font-bold">
                      <SfShieldCheck size={11} />
                      Fail-Closed
                    </span>
                    <span
                      title="Bài học quy chuẩn: 42"
                      className="h-6 px-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] inline-flex items-center gap-1 tabular-nums"
                    >
                      <SfBookClosed size={11} />
                      42
                    </span>
                    <span
                      title="Khóa tệp hoạt động: 3"
                      className="h-6 px-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-sky-600 dark:text-sky-400 inline-flex items-center gap-1 tabular-nums font-bold"
                    >
                      <SfLockFill size={11} />
                      3
                    </span>
                  </div>

                  <button
                    type="button"
                    data-testid="trace-export-csv-btn"
                    onClick={handleExportCsv}
                    title="Xuất CSV (UTF-8)"
                    className="h-7 px-2.5 rounded-md border border-emerald-500/45 bg-emerald-500/12 hover:bg-emerald-500/20 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <SfArrowDownDoc size={12} />
                    <span>Xuất CSV</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {!zenWideMode && <A2APipelineRibbon activeStage="M14" compact />}

      {/* Fallback Banner when Live Mode cannot reach :8001 */}
      {fallbackNotice && (
        <div
          role="status"
          data-testid="trace-fallback-banner"
          className="flex items-center justify-between gap-3 px-3 py-1.5 rounded-lg border border-amber-500/50 bg-amber-500/12 text-[12px]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <SfExclamationTriangle size={15} className="text-amber-500 shrink-0" />
            <span className="text-[var(--text-primary)] truncate">{fallbackNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => handleSwitchMode('DEMO')}
            className="px-2.5 py-1 rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[11px] font-semibold text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Về Demo
          </button>
        </div>
      )}

      {/* MAIN WORKBENCH: UNIFIED LEFT RAIL (NGUỒN AI + SORTLOG + FILTERS) + SHARP OBSIDIAN TRACE TABLE */}
      <div className="flex flex-col xl:flex-row gap-2.5 items-stretch xl:items-start min-w-0">
        {/* 1. UNIFIED LEFT RAIL: SEARCH + SORTLOG + COMPACT FILTERS + 11 AI SOURCES + TRẠNG THÁI */}
        <aside
          aria-label="Nguồn AI, SortLog và Bộ lọc nhật ký"
          data-testid="trace-inner-sidebar"
          className={`shrink-0 rounded-[var(--ui-radius)] bg-[var(--bg-surface)] dark:bg-[#0B0C10] border border-[var(--border-hairline)] transition-[width] duration-150 ${
            innerSidebarOpen ? 'w-full xl:w-[168px]' : 'w-full xl:w-9'
          }`}
        >
          <div className="h-9 px-2.5 border-b border-[var(--border-hairline)] flex items-center justify-between gap-1">
            <span
              className={`font-mono-tech text-[10.5px] font-bold tracking-[0.08em] text-[var(--text-muted)] truncate ${
                innerSidebarOpen ? '' : 'xl:hidden'
              }`}
            >
              NGUỒN AI & SORTLOG
            </span>
            <div className="flex items-center gap-1 shrink-0">
              {innerSidebarOpen && hasActiveFilters && (
                <button
                  type="button"
                  data-testid="trace-reset-filters-btn"
                  onClick={resetAllFilters}
                  className="px-1.5 py-0.5 rounded font-mono-tech text-xs md:text-[11px] font-bold text-[var(--accent-kicker)] hover:bg-[var(--bg-hover)] cursor-pointer"
                >
                  Đặt lại
                </button>
              )}
              <button
                type="button"
                data-testid="trace-sidebar-toggle"
                onClick={() => setInnerSidebarOpen((v) => !v)}
                aria-label={innerSidebarOpen ? 'Thu gọn bộ lọc AI' : 'Mở rộng bộ lọc AI'}
                title={innerSidebarOpen ? 'Thu gọn thanh lọc' : 'Mở rộng thanh lọc'}
                className="w-6 h-6 rounded inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer shrink-0"
              >
                <SfSidebarLeft size={14} duotone={innerSidebarOpen} />
              </button>
            </div>
          </div>

          {innerSidebarOpen && (
            <div className="p-2.5 space-y-3">
              {/* Quick Trace Filter Search (Single non-duplicate trace search) */}
              <div className="space-y-1.5">
                <div className="relative">
                  <SfMagnifyingGlass
                    size={12}
                    className="text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <input
                    type="text"
                    data-testid="trace-search-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Lọc tool, file, WRK..."
                    aria-label="Lọc nhanh bản ghi trace"
                    className="w-full h-7.5 pl-7 pr-2 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] focus:outline-none text-[11.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>

                {/* Integrated SortLog Selector */}
                <div className="space-y-1 min-w-0">
                  <label
                    htmlFor="trace-sort-select"
                    className="block font-mono-tech text-xs md:text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--text-muted)] px-0.5"
                  >
                    SortLog · Sắp xếp
                  </label>
                  <select
                    id="trace-sort-select"
                    data-testid="trace-sort-select"
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as TraceSortMode)}
                    className="w-full max-w-full min-w-0 truncate h-7.5 px-2 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)] focus:border-[var(--accent-primary)] text-xs md:text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer"
                  >
                    {TRACE_SORT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.labelVi}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Compact ENV / Loại / Thời gian Filters Consolidated on Left */}
                <div className="grid grid-cols-2 gap-1.5 min-w-0">
                  <select
                    aria-label="Lọc theo môi trường (ENV)"
                    data-testid="trace-env-filter"
                    value={envFilter}
                    onChange={(e) => setEnvFilter(e.target.value as 'ALL' | TraceEnvKind)}
                    className="w-full max-w-full min-w-0 truncate h-7 px-1.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs md:text-[11px] font-mono-tech font-medium text-[var(--text-primary)] cursor-pointer"
                  >
                    <option value="ALL">ENV: ALL</option>
                    <option value="BROWSER">BROWSER</option>
                    <option value="LOCAL">LOCAL</option>
                    <option value="BRIDGE">BRIDGE</option>
                    <option value="CLI">CLI</option>
                    <option value="WEB">WEB</option>
                    <option value="SANDBOX">SANDBOX</option>
                  </select>

                  <select
                    aria-label="Lọc theo hành động"
                    data-testid="trace-action-filter"
                    value={actionFilter}
                    onChange={(e) => setActionFilter(e.target.value as 'ALL' | TraceActionKind)}
                    className="w-full max-w-full min-w-0 truncate h-7 px-1.5 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs md:text-[11px] font-mono-tech font-medium text-[var(--text-primary)] cursor-pointer"
                  >
                    <option value="ALL">ACT: ALL</option>
                    <option value="READ">READ</option>
                    <option value="OPS">OPS</option>
                    <option value="VERIFY">VERIFY</option>
                    <option value="DOC">DOC</option>
                  </select>
                </div>

                <select
                  aria-label="Lọc theo thời gian"
                  data-testid="trace-time-filter"
                  value={timeWindow}
                  onChange={(e) => handleTimeWindowChange(e.target.value as TraceTimeWindow)}
                  className="w-full max-w-full min-w-0 truncate h-7 px-2 rounded-md bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-xs md:text-[11px] font-medium text-[var(--text-primary)] cursor-pointer"
                >
                  <option value="">Thời gian: Tất cả</option>
                  <option value="1">24 giờ qua</option>
                  <option value="7">7 ngày qua</option>
                </select>
              </div>

              {/* 11 AI Source Filter List (Razor-aligned like Image 1) */}
              <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5">
                <div className="font-mono-tech text-xs md:text-[11px] font-bold tracking-[0.08em] text-[var(--text-muted)] px-0.5">
                  AI PLATFORM (11)
                </div>
                <div
                  className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-1 gap-1"
                  data-testid="trace-ai-source-list"
                >
                  {AI_SOURCE_LIST.map((src) => {
                    const active = aiSource === src;
                    return (
                      <button
                        key={src}
                        type="button"
                        data-testid={`ai-filter-${src.replace(/\s+/g, '-')}`}
                        onClick={() => setAiSource(src)}
                        className={`w-full h-7 px-2 rounded-[var(--ui-radius-xs)] text-xs md:text-[11px] font-mono-tech flex items-center justify-between gap-1.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-bold shadow-sm'
                            : 'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span className="truncate font-semibold tracking-[0.02em]">
                          {src === 'ALL AI' ? 'ALL AI' : src}
                        </span>
                        <span
                          className={`min-w-[26px] text-center px-1 py-0.2 rounded tabular-nums text-xs md:text-[11px] font-bold ${
                            active
                              ? 'bg-black/20 text-current'
                              : 'bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                          }`}
                        >
                          {stats.byAi[src]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* TRẠNG THÁI HỆ THỐNG (4 Compact KPIs + 5 Filter Buttons) */}
              <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-2">
                <div className="font-mono-tech text-xs md:text-[11px] font-bold tracking-[0.08em] text-[var(--text-muted)] px-0.5">
                  TRẠNG THÁI HỆ THỐNG
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 gap-1.5" data-testid="trace-system-kpis">
                  <div className="interactive-surface overflow-hidden px-2 py-1.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                    <div className="font-mono-tech text-xs md:text-[11px] uppercase text-[var(--text-muted)]">TOTAL</div>
                    <div className="font-mono-tech text-[14px] font-bold tabular-nums text-[var(--text-primary)]">
                      {stats.total}
                    </div>
                  </div>
                  <div className="interactive-surface overflow-hidden px-2 py-1.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                    <div className="font-mono-tech text-xs md:text-[11px] uppercase text-[var(--text-muted)]">SUCCESS</div>
                    <div className="font-mono-tech text-[14px] font-bold tabular-nums text-emerald-500">
                      {stats.success}
                    </div>
                  </div>
                  <div className="interactive-surface overflow-hidden px-2 py-1.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                    <div className="font-mono-tech text-xs md:text-[11px] uppercase text-[var(--text-muted)]">RUNNING</div>
                    <div className="font-mono-tech text-[14px] font-bold tabular-nums text-amber-500">
                      {stats.running}
                    </div>
                  </div>
                  <div className="interactive-surface overflow-hidden px-2 py-1.5 rounded-[var(--ui-radius-xs)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                    <div className="font-mono-tech text-xs md:text-[11px] uppercase text-[var(--text-muted)]">ERR/BLK</div>
                    <div className="font-mono-tech text-[14px] font-bold tabular-nums text-rose-500">
                      {stats.errBlk}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 xl:grid-cols-1 gap-1">
                  {STATUS_FILTER_OPTIONS.map((opt) => {
                    const active = statusFilter === opt.id;
                    const isAnomalyBtn = opt.id === 'ANOMALIES';
                    const count =
                      opt.id === 'ALL STATUS'
                        ? stats.total
                        : opt.id === 'RUNNING'
                          ? stats.running
                          : opt.id === 'ANOMALIES'
                            ? stats.anomalies
                            : records.filter((r) => r.status === opt.id).length;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`status-filter-${opt.id.replace(/\s+/g, '-')}`}
                        onClick={() => setStatusFilter(opt.id)}
                        className={`w-full h-7 px-2 rounded-[var(--ui-radius-xs)] text-[11px] flex items-center justify-between border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-bold'
                            : isAnomalyBtn
                              ? 'bg-rose-500/10 border-rose-500/45 text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 font-semibold'
                              : 'bg-[var(--bg-canvas)] border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] font-medium'
                        }`}
                      >
                        <span className="truncate">{opt.label}</span>
                        <span
                          className={`min-w-[26px] text-center px-1 py-0.2 rounded font-mono-tech tabular-nums text-xs md:text-[11px] font-bold ${
                            active
                              ? 'bg-black/20 text-current'
                              : isAnomalyBtn
                                ? 'bg-rose-500/20 text-rose-700 dark:text-rose-200'
                                : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                          }`}
                        >
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* 2. RIGHT WORKSPACE: RAZOR-SHARP OBSIDIAN 3-ZONE DATA TABLE WITH UNIFORM FIXED-WIDTH BADGES */}
        <div className="flex-1 min-w-0">
          <div
            data-testid="trace-table-container"
            className="rounded-[var(--ui-radius)] bg-[var(--bg-surface)] dark:bg-[#07080D] border border-[var(--border-hairline)] overflow-hidden shadow-[0_12px_32px_-16px_rgba(0,0,0,0.65)]"
          >
            {/* Mobile Card List (< md) — zero horizontal overflow & readable 13px typography */}
            <div className="md:hidden divide-y divide-[var(--border-hairline)] max-h-[680px] overflow-y-auto">
              {filteredRecords.slice(0, 60).map((row) => (
                <div
                  key={row.trace_id}
                  onClick={() => handleToggleRow(row.trace_id)}
                  className="p-3.5 space-y-1.5 cursor-pointer hover:bg-[var(--bg-hover)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[12px] font-bold text-[var(--accent-kicker)] truncate">
                      {row.ai_source} · {row.actor_id}
                    </span>
                    <span className="font-mono-tech text-[11px] text-[var(--text-muted)] shrink-0">
                      {row.status}
                    </span>
                  </div>
                  <div className="text-[13px] font-medium text-[var(--text-primary)] break-words">
                    {row.chat_name || row.trace_id}
                  </div>
                  <div className="font-mono-tech text-[11.5px] text-[var(--text-secondary)] truncate">
                    {row.id_ai} · {row.permission} · {row.work_id || 'NO_WORK'}
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden md:block max-h-[720px] overflow-y-auto overflow-x-auto">
              <table
                data-testid="trace-fixed-table"
                className="w-full min-w-[940px] table-fixed border-collapse text-left"
              >
                <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] dark:bg-[#0D1017]">
                  {/* Super-Header Row for 3 Crisp Color-Tinted Column Zones */}
                  <tr className="border-b border-[var(--border-hairline)] font-mono-tech text-xs md:text-[11px] font-bold tracking-[0.06em] uppercase">
                    {sections.aiHouse && (
                      <th
                        colSpan={4}
                        className="py-1.5 px-2 bg-sky-500/10 text-sky-600 dark:text-sky-400 border-r border-[var(--border-hairline)] whitespace-nowrap"
                      >
                        1. THÔNG TIN NHÀ AI
                      </th>
                    )}
                    {sections.ronshoHouse && (
                      <th
                        colSpan={3}
                        className="py-1.5 px-2 bg-amber-500/10 text-amber-600 dark:text-amber-400 border-r border-[var(--border-hairline)] whitespace-nowrap"
                      >
                        2. NHÀ RON-SHO
                      </th>
                    )}
                    {sections.opsInfo && (
                      <th
                        colSpan={7}
                        className="py-1.5 px-2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 whitespace-nowrap"
                      >
                        3. THÔNG TIN VẬN HÀNH
                      </th>
                    )}
                  </tr>

                  {/* Column Header Row — table-fixed so ALL 14 columns fit cleanly at 1440px (0px clip) and expand on 1920px+ */}
                  <tr className="border-b border-[var(--border-strong)] bg-[var(--bg-surface)] dark:bg-[#0A0C12] font-mono-tech text-xs md:text-[11px] font-semibold uppercase tracking-[0.04em] text-[var(--text-muted)]">
                    {sections.aiHouse && (
                      <>
                        <th className="py-1.5 px-1 w-[68px] whitespace-nowrap">AI</th>
                        <th className="py-1.5 px-1 w-[48px] whitespace-nowrap">ENV</th>
                        <th className="py-1.5 px-1 w-[70px] whitespace-nowrap">ACTOR ID</th>
                        <th className="py-1.5 px-1.5 border-r border-[var(--border-hairline)] whitespace-nowrap">
                          CHAT NAME
                        </th>
                      </>
                    )}
                    {sections.ronshoHouse && (
                      <>
                        <th className="py-1.5 px-1 w-[74px] whitespace-nowrap">ID_AI</th>
                        <th className="py-1.5 px-1 w-[44px] whitespace-nowrap">QUYỀN</th>
                        <th className="py-1.5 px-1 w-[48px] border-r border-[var(--border-hairline)] whitespace-nowrap">
                          TOOLS
                        </th>
                      </>
                    )}
                    {sections.opsInfo && (
                      <>
                        <th className="py-1.5 px-1 w-[72px] whitespace-nowrap">STATUS</th>
                        <th className="py-1.5 px-1 w-[44px] whitespace-nowrap">ACT</th>
                        <th className="py-1.5 px-1.5 whitespace-nowrap">TOOL</th>
                        <th className="py-1.5 px-1.5 whitespace-nowrap">TARGET</th>
                        <th className="py-1.5 px-1 w-[76px] whitespace-nowrap">WORK ID</th>
                        <th className="py-1.5 px-1 w-[44px] text-right whitespace-nowrap">MS</th>
                        <th className="py-1.5 px-1.5 w-[54px] text-right whitespace-nowrap">GIỜ</th>
                      </>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-[var(--border-hairline)]/80 text-[11px]">
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={visibleColCount} className="py-12 text-center text-[var(--text-muted)]">
                        Không có bản ghi trace nào khớp bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((row) => {
                      const isExpanded = expandedTraceId === row.trace_id;
                      const statusPillClass =
                        row.status === 'SUCCESS'
                          ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                          : row.status === 'RUNNING'
                            ? 'border-amber-500/45 bg-amber-500/12 text-amber-700 dark:text-amber-300'
                            : row.status === 'BLOCKED'
                              ? 'border-orange-500/45 bg-orange-500/12 text-orange-700 dark:text-orange-300'
                              : 'border-rose-500/45 bg-rose-500/12 text-rose-700 dark:text-rose-300';

                      const actorIsUnknown = row.actor_id.toUpperCase() === 'UNKNOWN';

                      return (
                        <React.Fragment key={row.trace_id}>
                          <tr
                            data-testid={`trace-row-${row.trace_id}`}
                            aria-expanded={isExpanded}
                            onClick={() => handleToggleRow(row.trace_id)}
                            className={`cursor-pointer transition-colors ${
                              isExpanded
                                ? 'bg-[var(--bg-elevated)] dark:bg-[#141824]'
                                : 'hover:bg-[var(--bg-hover)] dark:hover:bg-[#10131C]'
                            }`}
                          >
                            {sections.aiHouse && (
                              <>
                                {/* Compact Crisp AI Badge */}
                                <td className="py-1.5 px-1 whitespace-nowrap" title={row.ai_source}>
                                  <span
                                    data-testid="trace-ai-badge"
                                    className={`inline-flex items-center justify-center gap-0.5 w-full h-[20px] px-1 rounded-[4px] border font-mono-tech text-xs md:text-[11px] font-bold tracking-[0.01em] ${AI_BADGE_COLORS[row.ai_source]}`}
                                  >
                                    {isExpanded && <SfChevronDown size={8} />}
                                    <span className="truncate">{row.ai_source}</span>
                                  </span>
                                </td>

                                {/* Compact ENV Badge */}
                                <td className="py-1.5 px-0.5 whitespace-nowrap" title={row.env}>
                                  <span
                                    data-testid="trace-env-badge"
                                    className="inline-flex items-center justify-center w-full h-[20px] px-1 rounded-[4px] bg-[var(--bg-canvas)] dark:bg-[#11141C] border border-[var(--border-hairline)] font-mono-tech text-xs md:text-[11px] font-semibold text-[var(--text-secondary)]"
                                  >
                                    <span className="truncate">{row.env}</span>
                                  </span>
                                </td>

                                {/* Compact ACTOR ID Badge */}
                                <td className="py-1.5 px-0.5 whitespace-nowrap" title={row.actor_id}>
                                  <span
                                    className={`inline-flex items-center justify-center w-full h-[20px] px-1 rounded-[4px] border font-mono-tech text-xs md:text-[11px] font-bold ${
                                      actorIsUnknown
                                        ? 'border-amber-500/45 bg-amber-500/12 text-amber-700 dark:text-amber-300'
                                        : 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                                    }`}
                                  >
                                    <span className="truncate">{shortenActorId(row.actor_id, 10)}</span>
                                  </span>
                                </td>

                                {/* Fluid CHAT NAME */}
                                <td
                                  className="py-1.5 px-1.5 text-[11px] font-medium text-[var(--text-primary)] border-r border-[var(--border-hairline)] truncate"
                                  title={row.chat_name}
                                >
                                  {row.chat_name}
                                </td>
                              </>
                            )}

                            {sections.ronshoHouse && (
                              <>
                                {/* Compact ID_AI Badge (fits AI-CHAT-100) */}
                                <td className="py-1.5 px-1 whitespace-nowrap" title={row.id_ai}>
                                  <span className="inline-flex items-center justify-center w-full h-[20px] px-1 rounded-[4px] border border-amber-500/45 bg-amber-500/10 font-mono-tech text-xs md:text-[11px] font-bold text-amber-700 dark:text-amber-300">
                                    <span className="truncate">{row.id_ai}</span>
                                  </span>
                                </td>

                                {/* Compact QUYỀN Badge */}
                                <td className="py-1.5 px-0.5 whitespace-nowrap" title={row.permission}>
                                  <span
                                    className={`inline-flex items-center justify-center w-full h-[20px] rounded-[4px] border font-mono-tech text-xs md:text-[11px] font-bold ${
                                      row.permission === 'R+W+X'
                                        ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                        : 'border-amber-500/45 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                                    }`}
                                  >
                                    {row.permission}
                                  </span>
                                </td>

                                {/* Compact TOOLS Badge */}
                                <td
                                  className="py-1.5 px-0.5 border-r border-[var(--border-hairline)] whitespace-nowrap"
                                  title={row.tools_allowed.join(', ')}
                                >
                                  <span className="inline-flex items-center justify-center w-full h-[20px] rounded-[4px] bg-[var(--bg-canvas)] dark:bg-[#11141C] border border-[var(--border-hairline)] font-mono-tech text-xs md:text-[11px] text-[var(--text-muted)] tabular-nums">
                                    {row.tools_count ?? row.tools_allowed.length} tools
                                  </span>
                                </td>
                              </>
                            )}

                            {sections.opsInfo && (
                              <>
                                {/* Compact STATUS + Anomaly Pill */}
                                <td className="py-1.5 px-0.5 whitespace-nowrap" title={row.anomaly_reason ?? row.status}>
                                  <div className="flex items-center gap-0.5 w-full">
                                    <span
                                      className={`inline-flex items-center justify-center flex-1 min-w-0 h-[20px] px-1 rounded-[4px] border font-mono-tech text-xs md:text-[11px] font-bold ${statusPillClass}`}
                                    >
                                      <span className="truncate">{row.status}</span>
                                    </span>
                                    {row.anomaly_count > 0 && (
                                      <span
                                        className={`inline-flex items-center justify-center w-[16px] shrink-0 h-[20px] rounded-[4px] border font-mono-tech text-xs md:text-[11px] font-bold ${
                                          row.anomaly_count >= 2
                                            ? 'border-rose-500/55 bg-rose-500/18 text-rose-700 dark:text-rose-300'
                                            : 'border-amber-500/55 bg-amber-500/18 text-amber-700 dark:text-amber-300'
                                        }`}
                                      >
                                        !{row.anomaly_count}
                                      </span>
                                    )}
                                  </div>
                                </td>

                                {/* Compact ACT Badge */}
                                <td className="py-1.5 px-0.5 whitespace-nowrap">
                                  <span
                                    className={`inline-flex items-center justify-center w-full h-[20px] rounded-[4px] border font-mono-tech text-xs md:text-[11px] font-bold ${ACTION_BADGE_COLORS[row.action]}`}
                                  >
                                    {row.action}
                                  </span>
                                </td>

                                {/* Fluid Readable TOOL */}
                                <td
                                  className="py-1.5 px-1.5 font-mono-tech text-[10.5px] font-semibold text-[var(--text-primary)] truncate"
                                  title={row.tool}
                                >
                                  {row.tool}
                                </td>

                                {/* Fluid Crisp Code-Pill TARGET */}
                                <td className="py-1.5 px-1" title={row.target}>
                                  <span className="block truncate px-1.5 py-0.5 rounded-[4px] bg-[var(--bg-canvas)] dark:bg-[#11141C] border border-[var(--border-hairline)] font-mono-tech text-xs md:text-[11px] text-[var(--text-secondary)]">
                                    {row.target}
                                  </span>
                                </td>

                                {/* Compact WORK ID Badge */}
                                <td className="py-1.5 px-0.5 whitespace-nowrap" title={row.work_id}>
                                  <span className="inline-flex items-center justify-center w-full h-[20px] px-1 rounded-[4px] border border-sky-500/40 bg-sky-500/10 font-mono-tech text-xs md:text-[11px] font-bold text-sky-700 dark:text-sky-300">
                                    <span className="truncate">{row.work_id}</span>
                                  </span>
                                </td>

                                {/* Tabular Right-Aligned MS */}
                                <td className="py-1.5 px-0.5 font-mono-tech text-xs md:text-[11px] tabular-nums text-right text-[var(--text-secondary)] whitespace-nowrap">
                                  {row.duration_ms !== null ? `${row.duration_ms}ms` : '—'}
                                </td>

                                {/* Tabular Right-Aligned Full HH:MM:SS */}
                                <td className="py-1.5 px-1.5 font-mono-tech text-xs md:text-[11px] tabular-nums text-right text-[var(--text-muted)] whitespace-nowrap">
                                  {row.time_display}
                                </td>
                              </>
                            )}
                          </tr>

                          {/* INLINE EXPANDABLE 3-CARD INSPECTION & COMPLIANCE CHECK PANEL DIRECTLY BELOW CLICKED ROW */}
                          {isExpanded && (
                            <tr data-testid="trace-inline-inspector-row" className="bg-[var(--bg-canvas)]/70">
                              <td colSpan={visibleColCount} className="p-2.5">
                                <div className="w-full">
                                  <TraceDetailPanel
                                    trace={row}
                                    onFilterByWorkId={handleFilterByWorkId}
                                    onInspectA2A={handleInspectA2A}
                                    onClose={() => setExpandedTraceId(null)}
                                  />
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Concise Pagination Footer */}
            <div className="px-3 py-2 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] dark:bg-[#0A0C12] flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <div className="font-mono-tech text-[11px] text-[var(--text-secondary)] tabular-nums">
                Hiển thị <strong className="text-[var(--text-primary)]">{filteredRecords.length}</strong> dòng · AIOS.db:{' '}
                <strong className="text-[var(--text-primary)]">
                  {records.length.toLocaleString('vi-VN')} / {totalInDb.toLocaleString('vi-VN')}
                </strong>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="load-more-150-btn"
                  disabled={isLoadingPage || records.length >= totalInDb}
                  onClick={() => void handleLoadMore(150)}
                  className="h-7 px-2.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] font-mono-tech text-[11px] font-bold text-[var(--text-primary)] whitespace-nowrap cursor-pointer disabled:opacity-45"
                >
                  +150 dòng
                </button>
                <button
                  type="button"
                  data-testid="load-more-500-btn"
                  disabled={isLoadingPage || records.length >= totalInDb}
                  onClick={() => void handleLoadMore(500)}
                  className="h-7 px-2.5 rounded-md border border-[var(--accent-primary)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] font-mono-tech text-[11px] font-bold text-[var(--accent-kicker)] whitespace-nowrap cursor-pointer disabled:opacity-45"
                >
                  +500
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
