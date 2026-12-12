import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  Download,
  ExternalLink,
  Lock,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useControlCenter } from '../state/ControlCenterContext';

interface TraceRecord {
  trace_id: string;
  started_at?: string;
  ai_platform?: string;
  env?: string;
  actor_id?: string;
  chat_name?: string;
  platform_chat_title?: string;
  id_ai?: string;
  session_id?: string;
  authority?: string;
  status?: string;
  action_type?: string;
  tool_name?: string;
  target_path?: string;
  work_id?: string;
  duration_ms?: number;
  args_preview?: string;
  result_preview?: string;
  error_message?: string;
  rationale?: string;
  checkpoint_id?: string;
  tools_used_count?: number;
  ops_narrative?: { summary_vi?: string };
}

interface PendingApproval {
  trace_id: string;
  tool_name?: string;
  reason?: string;
  target_path?: string;
  rationale?: string;
  args_preview?: string;
}

interface LessonItem {
  lesson_id: string;
  tool_name?: string;
  hit_count?: number;
  summary?: string;
  status?: string;
}

const PLATFORMS = [
  { key: 'ALL', label: 'ALL' },
  { key: 'ANTIGRAVITY', label: 'AGY' },
  { key: 'CHATGPT', label: 'GPT' },
  { key: 'GEMINI', label: 'GEM' },
  { key: 'CODEX', label: 'CDX' },
  { key: 'CLAUDE', label: 'CLD' },
  { key: 'KILO', label: 'KLO' },
  { key: 'OPENCLAW', label: 'OCL' },
  { key: 'OPENCODE', label: 'OPC' },
  { key: 'GOOSE', label: 'GSE' },
  { key: 'HERMES', label: 'HRM' },
] as const;

function resolvePlatform(it: TraceRecord): string {
  const raw = String(it.ai_platform || it.actor_id || '').toUpperCase();
  if (raw.includes('GEMINI')) return 'GEMINI';
  if (raw.includes('ANTIGRAVITY') || raw.includes('AGY')) return 'ANTIGRAVITY';
  if (raw.includes('GPT') || raw.includes('OPENAI')) return 'CHATGPT';
  if (raw.includes('CODEX')) return 'CODEX';
  if (raw.includes('CLAUDE')) return 'CLAUDE';
  if (raw.includes('KILO')) return 'KILO';
  if (raw.includes('OPENCLAW')) return 'OPENCLAW';
  if (raw.includes('OPENCODE')) return 'OPENCODE';
  if (raw.includes('GOOSE')) return 'GOOSE';
  if (raw.includes('HERMES')) return 'HERMES';
  return raw || 'OTHER';
}

function fmtTime(iso?: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(11, 19) || '-';
  return d.toLocaleTimeString('vi-VN', { hour12: false });
}

function shortId(s?: string, max = 14): string {
  const v = String(s || '');
  if (!v) return '—';
  return v.length > max ? `${v.slice(0, max - 4)}…${v.slice(-3)}` : v;
}

export const M14NativeLiveTrace: React.FC = () => {
  const { selectEntity } = useControlCenter();
  const [items, setItems] = useState<TraceRecord[]>([]);
  const [totalInDb, setTotalInDb] = useState(0);
  const [sseState, setSseState] = useState<'LIVE' | 'PAUSED' | 'RECONNECTING'>('LIVE');
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  const [loading, setLoading] = useState(true);
  const [gateMode, setGateMode] = useState<string>('OFF');
  const [locksCount, setLocksCount] = useState<number>(0);
  const [pendingApprovals, setPendingApprovals] = useState<PendingApproval[]>([]);
  const [lessonsOpen, setLessonsOpen] = useState(false);
  const [lessons, setLessons] = useState<LessonItem[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters
  const [platFilter, setPlatFilter] = useState<string>('ALL');
  const [envFilter, setEnvFilter] = useState<string>('ALL');
  const [actFilter, setActFilter] = useState<string>('ALL');
  const [sinceDays, setSinceDays] = useState<number>(0);
  const [query, setQuery] = useState<string>('');
  const [zones, setZones] = useState(() => {
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    return isMobile ? { z1: false, z2: false, z3: true } : { z1: true, z2: true, z3: true };
  });

  const flash = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((c) => (c === msg ? null : c)), 3000);
  }, []);

  const loadRecent = useCallback(async () => {
    setLoading(true);
    try {
      const qs = `?limit=150&offset=0${sinceDays > 0 ? `&since_days=${sinceDays}` : ''}`;
      const [rTraces, rGate, rLocks] = await Promise.all([
        fetch(`/traces/recent${qs}`, { cache: 'no-store' }),
        fetch('/traces/gate', { cache: 'no-store' }).catch(() => null),
        fetch('/traces/locks', { cache: 'no-store' }).catch(() => null),
      ]);
      if (rTraces.ok) {
        const j = (await rTraces.json()) as { entries?: TraceRecord[]; total_in_db?: number };
        setItems(j.entries ?? []);
        setTotalInDb(Number(j.total_in_db ?? j.entries?.length ?? 0));
      }
      if (rGate && rGate.ok) {
        const g = (await rGate.json()) as { mode?: string };
        setGateMode(g.mode || 'OFF');
      }
      if (rLocks && rLocks.ok) {
        const l = (await rLocks.json()) as { count?: number };
        setLocksCount(Number(l.count ?? 0));
      }
    } finally {
      setLoading(false);
    }
  }, [sinceDays]);

  useEffect(() => {
    void loadRecent();
  }, [loadRecent]);

  useEffect(() => {
    let es: EventSource | null = null;
    let retryTimer: number | null = null;
    let retryDelayMs = 2000;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      es = new EventSource('/traces/stream');
      es.onopen = () => {
        retryDelayMs = 2000;
        setSseState(pausedRef.current ? 'PAUSED' : 'LIVE');
      };
      es.onerror = () => {
        setSseState('RECONNECTING');
        es?.close();
        es = null;
        if (disposed) return;
        const delay = retryDelayMs;
        retryDelayMs = Math.min(30000, retryDelayMs * 2);
        retryTimer = window.setTimeout(async () => {
          if (disposed) return;
          try {
            const ks = await fetch('/health/kill-switch', { cache: 'no-store' });
            if (ks.status === 423) {
              setSseState('PAUSED');
              return;
            }
          } catch {
            // Bridge restarting — continue backoff reconnect
          }
          connect();
        }, delay);
      };
      es.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data) as TraceRecord & { event?: string };
          if (data.event === 'approval_required') {
            setPendingApprovals((prev) => [
              ...prev.filter((p) => p.trace_id !== data.trace_id),
              data as PendingApproval,
            ]);
            return;
          }
          if (data.event === 'approval_resolved') {
            setPendingApprovals((prev) => prev.filter((p) => p.trace_id !== data.trace_id));
            return;
          }
          if (pausedRef.current || !data.trace_id) return;
          setItems((prev) => {
            const idx = prev.findIndex((x) => x.trace_id === data.trace_id);
            if (idx >= 0) {
              const copy = [...prev];
              copy[idx] = { ...copy[idx], ...data };
              return copy;
            }
            setTotalInDb((c) => c + 1);
            return [data, ...prev].slice(0, 250);
          });
        } catch {
          // ignore malformed sse packet
        }
      };
    };

    connect();
    return () => {
      disposed = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      es?.close();
    };
  }, []);

  const platCounts = useMemo(() => {
    const c: Record<string, number> = { ALL: items.length };
    items.forEach((it) => {
      const p = resolvePlatform(it);
      c[p] = (c[p] || 0) + 1;
    });
    return c;
  }, [items]);

  const envOptions = useMemo(
    () => Array.from(new Set(items.map((x) => x.env || 'CLI'))).sort(),
    [items]
  );
  const actOptions = useMemo(
    () => Array.from(new Set(items.map((x) => x.action_type || 'OPS'))).sort(),
    [items]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (platFilter !== 'ALL' && resolvePlatform(it) !== platFilter) return false;
      if (envFilter !== 'ALL' && (it.env || 'CLI') !== envFilter) return false;
      if (actFilter !== 'ALL' && (it.action_type || 'OPS') !== actFilter) return false;
      if (q) {
        const hay = `${resolvePlatform(it)} ${it.env || ''} ${it.actor_id || ''} ${it.chat_name || ''} ${it.tool_name || ''} ${it.target_path || ''} ${it.work_id || ''} ${it.status || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, platFilter, envFilter, actFilter, query]);

  const handleToggleGate = async () => {
    const next = gateMode === 'ARMED' ? 'OFF' : 'ARMED';
    const r = await fetch('/traces/gate/mode', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: next }),
    });
    if (r.ok) {
      setGateMode(next);
      flash(`Approval Gate: ${next}`);
    }
  };

  const handleToggleLessons = async () => {
    const next = !lessonsOpen;
    setLessonsOpen(next);
    if (next) {
      const r = await fetch('/traces/lessons?limit=25', { cache: 'no-store' });
      if (r.ok) {
        const j = (await r.json()) as { lessons?: LessonItem[] };
        setLessons(j.lessons ?? []);
      }
    }
  };

  const handleDecideApproval = async (traceId: string, decision: 'APPROVE' | 'DENY') => {
    await fetch(`/traces/approval/${encodeURIComponent(traceId)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, note: 'DECIDED_FROM_3000' }),
    });
    setPendingApprovals((prev) => prev.filter((p) => p.trace_id !== traceId));
    flash(`Đã gửi quyết định ${decision} cho ${shortId(traceId)}`);
  };

  const handleRollback = async (traceId: string) => {
    if (!window.confirm('Khôi phục file về trạng thái trước thao tác này?')) return;
    const r = await fetch(`/traces/rollback/${encodeURIComponent(traceId)}`, { method: 'POST' });
    const j = (await r.json().catch(() => ({}))) as { status?: string; error?: string };
    flash(j.status === 'SUCCESS' ? 'Đã khôi phục checkpoint thành công.' : `Lỗi rollback: ${j.error || r.status}`);
  };

  const handleExportCsv = () => {
    const cols = ['started_at', 'ai_platform', 'env', 'actor_id', 'chat_name', 'id_ai', 'authority', 'status', 'action_type', 'tool_name', 'target_path', 'work_id', 'duration_ms'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
    const lines = [cols.join(',')];
    filtered.forEach((it) => {
      lines.push(
        [
          it.started_at,
          resolvePlatform(it),
          it.env || 'CLI',
          it.actor_id || '',
          it.chat_name || it.platform_chat_title || '',
          it.id_ai || it.session_id || '',
          it.authority || '',
          it.status || '',
          it.action_type || '',
          it.tool_name || '',
          it.target_path || '',
          it.work_id || '',
          it.duration_ms != null ? Math.round(it.duration_ms) : '',
        ]
          .map(esc)
          .join(',')
      );
    });
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ronsho_live_trace_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    flash(`Đã xuất ${filtered.length} dòng CSV.`);
  };

  return (
    <section
      data-testid="module-m14-native-live-trace"
      className="flex flex-col w-full h-[calc(100dvh-5.2rem)] min-h-[600px] gap-2 overflow-hidden"
    >
      {/* ROW 1: LIVE SSE STATUS + 10-AI PLATFORM PILLS + GATE/LESSONS/CSV */}
      <div className="shrink-0 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[var(--accent-kicker)] font-mono-tech text-[10.5px] font-bold">
              <Activity className={`w-3 h-3 ${sseState === 'LIVE' ? 'animate-pulse' : ''}`} />
              <span>{sseState === 'LIVE' ? 'LIVE SSE' : sseState === 'PAUSED' ? 'PAUSED' : 'RECONNECTING'}</span>
            </span>
            <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
              AIOS.db: <strong className="text-[var(--text-primary)]">{filtered.length}</strong> / {totalInDb}
            </span>
            <button
              type="button"
              onClick={() => void handleToggleGate()}
              className={`h-6 px-2 rounded border font-mono-tech text-[10.5px] font-bold cursor-pointer ${
                gateMode === 'ARMED'
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 text-[var(--accent-kicker)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
              }`}
            >
              GATE: {gateMode}
            </button>
            <button
              type="button"
              onClick={() => void handleToggleLessons()}
              className={`h-6 px-2 rounded border font-mono-tech text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                lessonsOpen
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
              }`}
            >
              <BookOpen className="w-3 h-3" />
              <span>LESSONS</span>
            </button>
            <span className="h-6 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[10.5px] text-[var(--text-secondary)] inline-flex items-center gap-1">
              <Lock className="w-3 h-3" />
              <span>LOCKS: {locksCount}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                const next = !paused;
                setPaused(next);
                setSseState(next ? 'PAUSED' : 'LIVE');
              }}
              className="h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              {paused ? <Play className="w-3 h-3 text-emerald-400" /> : <Pause className="w-3 h-3 text-amber-400" />}
              <span>{paused ? 'Tiếp tục' : 'Tạm dừng'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="h-7 px-2.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => void loadRecent()}
              disabled={loading}
              className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11px] inline-flex items-center cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <a
              href="/traces/ui"
              target="_blank"
              rel="noopener noreferrer"
              title="Mở bản độc lập :8001/traces/ui"
              className="h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11px] inline-flex items-center"
            >
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* ROW 2: 10-AI HORIZONTAL PILLS + FILTERS + 3 ZONE TOGGLES */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex flex-nowrap md:flex-wrap items-center gap-1 overflow-x-auto snap-rail w-full md:w-auto pb-0.5 md:pb-0">
            {PLATFORMS.map((p) => {
              const cnt = platCounts[p.key] || 0;
              const active = platFilter === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setPlatFilter(p.key)}
                  className={`h-6 px-2 rounded font-mono-tech text-[10px] font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                    active
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]'
                      : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {p.label} <span className="opacity-75">{cnt}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 ml-auto">
            <div className="relative min-w-[170px]">
              <Search className="w-3 h-3 text-[var(--text-muted)] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Lọc tool, file, Chat, WRK..."
                className="w-full h-6 pl-6 pr-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>
            <select
              value={envFilter}
              onChange={(e) => setEnvFilter(e.target.value)}
              className="h-6 px-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[10.5px] text-[var(--text-primary)]"
            >
              <option value="ALL">ENV: Tất cả</option>
              {envOptions.map((e) => (
                <option key={e} value={e}>{e}</option>
              ))}
            </select>
            <select
              value={actFilter}
              onChange={(e) => setActFilter(e.target.value)}
              className="h-6 px-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[10.5px] text-[var(--text-primary)]"
            >
              <option value="ALL">ACT: Tất cả</option>
              {actOptions.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
            <select
              value={sinceDays}
              onChange={(e) => setSinceDays(Number(e.target.value))}
              className="h-6 px-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[10.5px] text-[var(--text-primary)]"
            >
              <option value={0}>Thời gian: Tất cả</option>
              <option value={1}>24 giờ</option>
              <option value={3}>3 ngày</option>
              <option value={7}>7 ngày</option>
            </select>

            <div className="inline-flex items-center gap-1">
              {(
                [
                  ['z1', '1. Nhà AI'],
                  ['z2', '2. RON-SHO'],
                  ['z3', '3. Vận hành'],
                ] as const
              ).map(([zk, lbl]) => (
                <button
                  key={zk}
                  type="button"
                  onClick={() => setZones((prev) => ({ ...prev, [zk]: !prev[zk] }))}
                  className={`h-6 px-2 rounded border text-[10px] font-bold cursor-pointer ${
                    zones[zk]
                      ? 'border-sky-500/45 bg-sky-500/15 text-sky-400'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* APPROVALS / LESSONS / NOTICE */}
      {notice && (
        <div className="shrink-0 px-3 py-1.5 rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[11.5px] text-[var(--text-primary)]">
          {notice}
        </div>
      )}

      {pendingApprovals.length > 0 && (
        <div className="shrink-0 space-y-1.5">
          {pendingApprovals.map((p) => (
            <div
              key={p.trace_id}
              className="rounded-lg border border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px]"
            >
              <div className="flex items-center gap-2 min-w-0">
                <ShieldAlert className="w-4 h-4 text-[var(--accent-kicker)] shrink-0" />
                <span className="font-mono-tech font-bold truncate">
                  CHỜ DUYỆT: {p.tool_name} · {p.target_path || p.reason || 'high_risk'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleDecideApproval(p.trace_id, 'APPROVE')}
                  className="px-2.5 py-1 rounded bg-emerald-600 text-white text-[10.5px] font-bold cursor-pointer"
                >
                  APPROVE
                </button>
                <button
                  type="button"
                  onClick={() => void handleDecideApproval(p.trace_id, 'DENY')}
                  className="px-2.5 py-1 rounded bg-red-600 text-white text-[10.5px] font-bold cursor-pointer"
                >
                  DENY
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {lessonsOpen && (
        <div className="shrink-0 max-h-[160px] overflow-y-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5 space-y-1.5 text-[11px]">
          <div className="font-bold text-[var(--text-primary)]">Bài học GDPL / Lessons ({lessons.length})</div>
          {lessons.length === 0 ? (
            <div className="text-[var(--text-muted)]">Chưa có ứng viên bài học mới.</div>
          ) : (
            lessons.map((l) => (
              <div key={l.lesson_id} className="flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-1">
                <span className="truncate">
                  <strong className="font-mono-tech text-[var(--accent-kicker)]">{l.tool_name}</strong> ({l.hit_count}x) — {l.summary || l.lesson_id}
                </span>
                <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">{l.status || 'PENDING'}</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* MAIN 3-ZONE TRACE TABLE */}
      <div className="flex-1 min-h-0 overflow-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <table className="w-full text-left border-collapse text-[11px]">
          <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] border-b border-[var(--border-hairline)] text-[10px] font-mono-tech uppercase text-[var(--text-muted)]">
            <tr>
              {zones.z1 && (
                <>
                  <th className="py-2 px-2.5 text-sky-400">AI</th>
                  <th className="py-2 px-2">ENV</th>
                  <th className="py-2 px-2">Actor</th>
                  <th className="py-2 px-2">Chat Name</th>
                </>
              )}
              {zones.z2 && (
                <>
                  <th className="py-2 px-2 text-amber-400">ID_AI</th>
                  <th className="py-2 px-2">Quyền</th>
                  <th className="py-2 px-2">Status</th>
                </>
              )}
              {zones.z3 && (
                <>
                  <th className="py-2 px-2 text-emerald-400">ACT</th>
                  <th className="py-2 px-2">Tool</th>
                  <th className="py-2 px-2">Target</th>
                  <th className="py-2 px-2">Work ID</th>
                  <th className="py-2 px-2 text-right">MS</th>
                  <th className="py-2 px-2.5 text-right">Giờ</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]">
            {filtered.map((it) => {
              const plat = resolvePlatform(it);
              const isOpen = expandedId === it.trace_id;
              const ok = String(it.status || '').toUpperCase().includes('SUCC') || String(it.status || '').toUpperCase() === 'OK';
              const isErr = String(it.status || '').toUpperCase().includes('ERR') || String(it.status || '').toUpperCase().includes('BLOCK') || String(it.status || '').toUpperCase().includes('DENY');
              const stCls = isErr
                ? 'bg-red-500/15 text-red-400 border-red-500/35'
                : ok
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
                  : 'bg-amber-500/15 text-amber-400 border-amber-500/35';
              const colSpan = (zones.z1 ? 4 : 0) + (zones.z2 ? 3 : 0) + (zones.z3 ? 6 : 0);

              return (
                <React.Fragment key={it.trace_id}>
                  <tr
                    onClick={() => setExpandedId(isOpen ? null : it.trace_id)}
                    className={`cursor-pointer transition-colors ${isOpen ? 'bg-[var(--bg-elevated)]/70' : 'hover:bg-[var(--bg-hover)]'}`}
                  >
                    {zones.z1 && (
                      <>
                        <td className="py-1.5 px-2.5 font-mono-tech font-bold text-sky-400 whitespace-nowrap">{plat}</td>
                        <td className="py-1.5 px-2 font-mono-tech text-[10px] text-[var(--text-secondary)] whitespace-nowrap">{it.env || 'CLI'}</td>
                        <td className="py-1.5 px-2 font-mono-tech text-[10px] text-[var(--text-muted)] max-w-[110px] truncate">{shortId(it.actor_id, 13)}</td>
                        <td className="py-1.5 px-2 text-[var(--text-primary)] max-w-[150px] truncate">{it.chat_name || it.platform_chat_title || '—'}</td>
                      </>
                    )}
                    {zones.z2 && (
                      <>
                        <td className="py-1.5 px-2 font-mono-tech text-[10px] text-amber-400 whitespace-nowrap">{shortId(it.id_ai || it.session_id, 12)}</td>
                        <td className="py-1.5 px-2 font-mono-tech text-[10px] text-[var(--text-secondary)] whitespace-nowrap">{it.authority || 'R+W'}</td>
                        <td className="py-1.5 px-2 whitespace-nowrap">
                          <span className={`px-1.5 py-0.5 rounded border font-mono-tech text-[9.5px] font-bold ${stCls}`}>
                            {it.status || 'OK'}
                          </span>
                        </td>
                      </>
                    )}
                    {zones.z3 && (
                      <>
                        <td className="py-1.5 px-2 font-mono-tech text-[10px] text-[var(--accent-kicker)] font-bold whitespace-nowrap">{it.action_type || 'OPS'}</td>
                        <td className="py-1.5 px-2 font-mono-tech font-semibold text-[var(--text-primary)] max-w-[150px] truncate">{it.tool_name || '-'}</td>
                        <td className="py-1.5 px-2 font-mono-tech text-[10px] text-[var(--text-secondary)] max-w-[170px] truncate">{it.target_path || '—'}</td>
                        <td className="py-1.5 px-2 font-mono-tech text-[10px] whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {it.work_id ? (
                            <button
                              type="button"
                              onClick={() => selectEntity({ type: 'WORK', id: it.work_id! }, true)}
                              className="text-sky-400 hover:underline cursor-pointer"
                            >
                              {shortId(it.work_id, 12)}
                            </button>
                          ) : (
                            <span className="text-[var(--text-muted)]">—</span>
                          )}
                        </td>
                        <td className="py-1.5 px-2 font-mono-tech text-[10px] text-[var(--text-muted)] text-right whitespace-nowrap">
                          {it.duration_ms != null ? `${Math.round(it.duration_ms)}ms` : '—'}
                        </td>
                        <td className="py-1.5 px-2.5 font-mono-tech text-[10px] text-[var(--text-muted)] text-right whitespace-nowrap">
                          {fmtTime(it.started_at)}
                        </td>
                      </>
                    )}
                  </tr>

                  {isOpen && (
                    <tr className="bg-[var(--bg-canvas)]">
                      <td colSpan={Math.max(1, colSpan)} className="p-3">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5">
                          <div className="rounded-lg border border-[var(--border-hairline)] border-t-2 border-t-sky-500 bg-[var(--bg-surface)] p-2.5 space-y-1 text-[11px]">
                            <div className="text-[10px] font-mono-tech font-bold uppercase text-sky-400">1. Thông tin Nhà AI</div>
                            <div><strong>Platform:</strong> {plat} ({it.env || 'CLI'})</div>
                            <div><strong>Actor:</strong> <span className="font-mono-tech">{it.actor_id || '-'}</span></div>
                            <div><strong>Chat:</strong> {it.chat_name || it.platform_chat_title || '—'}</div>
                          </div>
                          <div className="rounded-lg border border-[var(--border-hairline)] border-t-2 border-t-amber-500 bg-[var(--bg-surface)] p-2.5 space-y-1 text-[11px]">
                            <div className="text-[10px] font-mono-tech font-bold uppercase text-amber-400">2. Nhà RON-SHO</div>
                            <div><strong>Session / ID_AI:</strong> <span className="font-mono-tech">{it.id_ai || it.session_id || '-'}</span></div>
                            <div><strong>Work ID:</strong> <span className="font-mono-tech">{it.work_id || 'NONE'}</span></div>
                            <div><strong>Quyền &amp; Trạng thái:</strong> {it.authority || '-'} · {it.status}</div>
                          </div>
                          <div className="rounded-lg border border-[var(--border-hairline)] border-t-2 border-t-emerald-500 bg-[var(--bg-surface)] p-2.5 space-y-1.5 text-[11px]">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-mono-tech font-bold uppercase text-emerald-400">3. Vận hành &amp; Bằng chứng</span>
                              <div className="flex items-center gap-1.5">
                                {it.work_id && (
                                  <button
                                    type="button"
                                    onClick={() => selectEntity({ type: 'WORK', id: it.work_id! }, true)}
                                    className="px-2 py-0.5 rounded border border-sky-500/40 bg-sky-500/10 text-sky-400 text-[10px] font-bold cursor-pointer"
                                  >
                                    Mở Inspector
                                  </button>
                                )}
                                {it.checkpoint_id && (
                                  <button
                                    type="button"
                                    onClick={() => void handleRollback(it.trace_id)}
                                    className="px-2 py-0.5 rounded border border-red-500/40 bg-red-500/10 text-red-400 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <RotateCcw className="w-2.5 h-2.5" />
                                    <span>Rollback</span>
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="text-[var(--text-secondary)]">
                              {it.ops_narrative?.summary_vi ||
                                `AI ${plat} chạy ${it.tool_name || '-'}${it.target_path ? ` trên ${it.target_path}` : ''} — ${it.status || 'OK'}.`}
                            </div>
                            {it.args_preview && (
                              <pre className="max-h-24 overflow-auto rounded bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-2 font-mono-tech text-[10px] text-[var(--text-secondary)] whitespace-pre-wrap break-all">
                                {it.args_preview}
                              </pre>
                            )}
                            {it.error_message && (
                              <div className="px-2 py-1 rounded bg-red-500/10 border border-red-500/35 text-red-400 font-mono-tech text-[10px]">
                                {it.error_message}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
