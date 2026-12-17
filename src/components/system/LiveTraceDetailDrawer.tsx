import React from 'react';
import { Copy, Filter, RotateCcw } from 'lucide-react';

export interface TraceAnomaly {
  code: string;
  severity?: 'ERR' | 'WARN' | string;
  detail?: string;
}

export interface TraceVerificationAudit {
  verification_id?: string;
  verifier_id?: string;
  verdict?: string;
  evidence?: string;
  created_at_utc?: string;
}

export interface TraceWorkMeta {
  status?: string;
  goal?: string;
  raw_title?: string;
  has_gp07_pass?: boolean;
  gp07_id?: string;
  gp07_verifier?: string;
  acceptance_id?: string;
  accepted_by?: string;
}

export interface TraceRecord {
  trace_id: string;
  started_at?: string;
  ai_platform?: string;
  client_source?: string;
  env?: string;
  actor_id?: string;
  platform_chat_id?: string;
  chat_name?: string;
  platform_chat_title?: string;
  id_ai?: string;
  session_id?: string;
  ronsho_actor?: string;
  authority?: string;
  allowed_tools?: string[];
  allowed_tools_summary?: string;
  status?: string;
  action_type?: string;
  tool_name?: string;
  target_path?: string;
  work_id?: string;
  duration_ms?: number;
  args_redacted_json?: unknown;
  args_preview?: string;
  result_preview?: unknown;
  diff_preview?: string;
  error_message?: string;
  rationale?: string;
  checkpoint_id?: string;
  tools_used_count?: number;
  anomalies?: TraceAnomaly[];
  verification_audit?: TraceVerificationAudit[];
  work_meta?: TraceWorkMeta | null;
  ops_narrative?: { summary_vi?: string };
}

export function resolvePlatform(it: TraceRecord): string {
  const raw = String(it.ai_platform || it.client_source || it.actor_id || '').toUpperCase();
  if (raw.includes('ANTIGRAVITY') || raw.includes('AGY')) return 'ANTIGRAVITY';
  if (raw.includes('CHATGPT') || raw.includes('GPT') || raw.includes('OPENAI')) return 'GPT';
  if (raw.includes('GEMINI')) return 'GEMINI';
  if (raw.includes('CODEX')) return 'CODEX';
  if (raw.includes('CLAUDE')) return 'CLAUDE';
  if (raw.includes('KILO')) return 'KILO';
  if (raw.includes('OPENCLAW') || raw.includes('SHERRY')) return 'OPENCLAW';
  if (raw.includes('OPENCODE')) return 'OPENCODE';
  if (raw.includes('GOOSE')) return 'GOOSE';
  if (raw.includes('HERMES')) return 'HERMES';
  return raw || 'CLOUD';
}

export function extractTarget(it: TraceRecord): string {
  if (it.target_path) return it.target_path;
  try {
    const raw = it.args_redacted_json;
    const a = (typeof raw === 'string' ? JSON.parse(raw) : raw) as Record<string, unknown> | undefined;
    if (!a) return '';
    if (typeof a.relative_path === 'string' && a.relative_path) return a.relative_path;
    if (typeof a.path === 'string' && a.path) return a.path;
    if (Array.isArray(a.paths) && a.paths.length > 0) {
      return `${String(a.paths[0])}${a.paths.length > 1 ? ` +(${a.paths.length - 1})` : ''}`;
    }
    if (typeof a.mission === 'string' && a.mission) return `mission: ${a.mission}`;
    if (typeof a.command === 'string' && a.command) return a.command.slice(0, 90);
  } catch {
    // ignore invalid json
  }
  return '';
}

export function computeCollisions(list: TraceRecord[]): Set<string> {
  const byFile = new Map<string, Array<{ id: string; p: string; t: number }>>();
  const cols = new Set<string>();
  for (const it of list) {
    const fp = extractTarget(it).replace(/\\/g, '/').toLowerCase();
    if (!fp || !fp.includes('/')) continue;
    const t = Date.parse(it.started_at || '') || 0;
    const p = resolvePlatform(it);
    const arr = byFile.get(fp) ?? [];
    arr.push({ id: it.trace_id, p, t });
    byFile.set(fp, arr);
  }
  for (const arr of byFile.values()) {
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        if (arr[i].p !== arr[j].p && Math.abs(arr[i].t - arr[j].t) <= 600_000) {
          cols.add(arr[i].id);
          cols.add(arr[j].id);
        }
      }
    }
  }
  return cols;
}

export function fmtTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(11, 19) || '—';
  return d.toLocaleTimeString('vi-VN', { hour12: false });
}

export function shortId(s?: string, max = 14): string {
  const v = String(s || '');
  if (!v) return '—';
  return v.length > max ? `${v.slice(0, Math.max(4, max - 5))}..${v.slice(-4)}` : v;
}

export function shortAuth(a?: string): string {
  const u = String(a || 'READ_ONLY').toUpperCase();
  if (u.includes('WRITE') && u.includes('EXEC')) return 'R+W+X';
  if (u.includes('WRITE') && u.includes('VERIFY')) return 'R+W+V';
  if (u.includes('WRITE')) return 'R+W';
  if (u.includes('VERIFY')) return 'R+VRF';
  if (u.includes('ARTIFACT')) return 'R+ART';
  return 'RO';
}

export function prettyJson(raw: unknown): string {
  if (raw == null || raw === '') return '';
  if (typeof raw === 'object') {
    try {
      return JSON.stringify(raw, null, 2);
    } catch {
      return String(raw);
    }
  }
  const s = String(raw).trim();
  if (s.startsWith('{') || s.startsWith('[')) {
    try {
      return JSON.stringify(JSON.parse(s), null, 2);
    } catch {
      return s;
    }
  }
  return s;
}

const Z1_ANOM_CODES = new Set(['NO_PLATFORM_CHAT_ID']);
const Z2_ANOM_CODES = new Set(['UNBOUND_SESSION', 'TOOL_OUT_OF_SCOPE', 'VERIFY_NO_T24', 'SAME_FAMILY_VERIFY']);

interface LiveTraceDetailDrawerProps {
  item: TraceRecord;
  zones: { z1: boolean; z2: boolean; z3: boolean };
  onCopy: (text: string, label: string) => void;
  onFilterWork: (workId: string) => void;
  onInspectWork: (workId: string) => void;
  onRollback: (traceId: string) => void;
}

const AnomalyList: React.FC<{ list: TraceAnomaly[] }> = ({ list }) => {
  if (!list.length) return null;
  return (
    <div className="rounded-md border border-red-500/45 border-l-4 border-l-red-500 bg-red-500/10 p-2 space-y-1 font-mono-tech text-[10.5px]">
      {list.map((a, idx) => (
        <div key={`${a.code}-${idx}`} className="leading-snug">
          <span
            className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold mr-1.5 ${
              a.severity === 'ERR'
                ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                : 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
            }`}
          >
            {a.code}
          </span>
          <span className="text-[var(--text-primary)]">{a.detail || ''}</span>
        </div>
      ))}
    </div>
  );
};

const UnifiedDiffBox: React.FC<{ diffText?: string }> = ({ diffText }) => {
  if (!diffText) return null;
  const lines = String(diffText).split('\n');
  return (
    <div className="space-y-1">
      <div className="text-[9.5px] font-mono-tech font-bold uppercase tracking-wider text-[var(--text-muted)]">
        UNIFIED DIFF
      </div>
      <div className="max-h-40 overflow-auto rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 font-mono-tech text-[10.5px] leading-snug">
        {lines.map((l, idx) => {
          const cls =
            l.startsWith('+++') || l.startsWith('---') || l.startsWith('@@')
              ? 'text-sky-400'
              : l.startsWith('+')
                ? 'text-emerald-400 bg-emerald-500/10'
                : l.startsWith('-')
                  ? 'text-red-400 bg-red-500/10'
                  : 'text-[var(--text-secondary)]';
          return (
            <div key={idx} className={`whitespace-pre-wrap break-words ${cls}`}>
              {l || ' '}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const LiveTraceDetailDrawer: React.FC<LiveTraceDetailDrawerProps> = ({
  item: it,
  zones,
  onCopy,
  onFilterWork,
  onInspectWork,
  onRollback,
}) => {
  const plat = resolvePlatform(it);
  const env = String(it.env || 'CLI').toUpperCase();
  const act = String(it.action_type || 'OPS').toUpperCase();
  const actorId = it.actor_id || it.platform_chat_id || '';
  const chatName = it.chat_name || it.platform_chat_title || '';
  const idAi = it.id_ai || it.session_id || 'UNBOUND';
  const ronActor = it.ronsho_actor || '—';
  const auth = it.authority || 'READ_ONLY';
  const tgt = extractTarget(it);
  const durTxt = it.duration_ms != null ? `${Math.round(it.duration_ms)}ms` : '…';

  const toolsArr = Array.isArray(it.allowed_tools) ? it.allowed_tools : [];
  const anoms = Array.isArray(it.anomalies) ? it.anomalies : [];
  const aZ1 = anoms.filter((a) => Z1_ANOM_CODES.has(a.code));
  const aZ2 = anoms.filter((a) => Z2_ANOM_CODES.has(a.code));
  const aZ3 = anoms.filter((a) => !Z1_ANOM_CODES.has(a.code) && !Z2_ANOM_CODES.has(a.code));
  const vrfList = Array.isArray(it.verification_audit) ? it.verification_audit : [];

  const statusUp = String(it.status || 'OK').toUpperCase();
  const opsNarr =
    it.ops_narrative?.summary_vi ||
    `AI ${plat} (${idAi}) thực thi công cụ ${it.tool_name || '-'}${tgt ? ` trên ${tgt}` : ''} — Trạng thái: ${statusUp} (${durTxt}).`;
  const opsBadge =
    statusUp === 'SUCCESS' || statusUp === 'OK'
      ? { text: 'HOÀN TẤT', cls: 'text-emerald-400' }
      : statusUp === 'BLOCKED'
        ? { text: 'BỊ CHẶN', cls: 'text-red-400' }
        : statusUp === 'ERROR'
          ? { text: 'LỖI', cls: 'text-red-400' }
          : { text: 'ĐANG CHẠY', cls: 'text-amber-400' };

  const wm = it.work_meta || null;
  const wst = String(wm?.status || 'IN_PROGRESS').toUpperCase();
  const wGoal = wm?.goal || chatName || wm?.raw_title || 'Đang theo dõi phiên làm việc tự động';
  const isAcc = wst === 'ACCEPTED';
  const isVrf = wst === 'VERIFIED' || isAcc || Boolean(wm?.has_gp07_pass);
  const isDone = wst === 'DONE' || isVrf;
  const isBlk = wst === 'BLOCKED' || wst === 'CANCELLED' || wst === 'HOLD';
  const stepCls = (state: 'done' | 'cur' | 'blk' | '') =>
    state === 'done'
      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
      : state === 'cur'
        ? 'bg-amber-500/15 border-amber-500/40 text-amber-400'
        : state === 'blk'
          ? 'bg-red-500/15 border-red-500/40 text-red-400'
          : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] text-[var(--text-muted)]';

  const inputArgsTxt = prettyJson(it.args_redacted_json ?? it.args_preview ?? '{}');
  const outputPreviewTxt = prettyJson(it.result_preview ?? '');

  const visibleCards = [zones.z1, zones.z2, zones.z3].filter(Boolean).length;
  const gridCols =
    visibleCards === 3
      ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)_minmax(0,1.55fr)]'
      : visibleCards === 2
        ? 'grid-cols-1 md:grid-cols-2'
        : 'grid-cols-1';

  return (
    <div className={`grid ${gridCols} gap-2.5 items-stretch`}>
      {/* CARD 1: THÔNG TIN NHÀ AI */}
      {zones.z1 && (
        <div className="rounded-lg border border-[var(--border-hairline)] border-t-2 border-t-sky-500 bg-[var(--bg-surface)] p-3 flex flex-col gap-2 text-[11px] min-w-0">
          <div className="flex items-center justify-between pb-1.5 border-b border-[var(--border-hairline)]">
            <span className="text-[10px] font-mono-tech font-bold uppercase tracking-wider text-sky-400">
              1. Thông tin Nhà AI
            </span>
            <span className="px-1.5 py-0.5 rounded border border-sky-500/35 bg-sky-500/10 font-mono-tech text-[9.5px] font-bold text-sky-400">
              {plat}
            </span>
          </div>

          <div className="grid grid-cols-[78px_minmax(0,1fr)] gap-y-1 gap-x-2 font-mono-tech text-[10.5px]">
            <span className="text-[var(--text-muted)]">ENV</span>
            <span className="text-[var(--text-primary)] font-semibold">{env}</span>

            <span className="text-[var(--text-muted)]">ACTOR ID</span>
            <span className="flex items-center gap-1.5 flex-wrap break-all">
              <span className={actorId ? 'text-[var(--text-primary)]' : 'text-amber-400 font-semibold'}>
                {actorId || 'UNKNOWN'}
              </span>
              {actorId && (
                <button
                  type="button"
                  onClick={() => onCopy(actorId, 'Actor ID')}
                  className="px-1.5 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[9.5px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-2.5 h-2.5" />
                  <span>Copy</span>
                </button>
              )}
            </span>

            <span className="text-[var(--text-muted)]">CHAT NAME</span>
            <span className="font-sans text-[11px] font-semibold text-[var(--text-primary)] break-words">
              {chatName || '—'}
            </span>

            <span className="text-[var(--text-muted)]">CLIENT SRC</span>
            <span className="text-[var(--text-secondary)] break-all">{it.client_source || '—'}</span>

            <span className="text-[var(--text-muted)]">THỜI GIAN</span>
            <span className="text-[var(--text-secondary)]">
              {fmtTime(it.started_at)} · {durTxt}
            </span>
          </div>

          <div className="rounded-md border border-sky-500/35 border-l-4 border-l-sky-500 bg-sky-500/10 p-2 space-y-1">
            <div className="flex items-center justify-between font-mono-tech text-[9.5px] font-bold">
              <span className="text-sky-400">DIỄN GIẢI VẬN HÀNH</span>
              <span className={opsBadge.cls}>{opsBadge.text}</span>
            </div>
            <div className="text-[11px] leading-relaxed text-[var(--text-primary)]">{opsNarr}</div>
          </div>

          <AnomalyList list={aZ1} />
        </div>
      )}

      {/* CARD 2: THÔNG TIN NHÀ RON-SHO */}
      {zones.z2 && (
        <div className="rounded-lg border border-[var(--border-hairline)] border-t-2 border-t-amber-500 bg-[var(--bg-surface)] p-3 flex flex-col gap-2 text-[11px] min-w-0">
          <div className="flex items-center justify-between pb-1.5 border-b border-[var(--border-hairline)]">
            <span className="text-[10px] font-mono-tech font-bold uppercase tracking-wider text-amber-400">
              2. Thông tin Nhà RON-SHO
            </span>
            <span className="px-1.5 py-0.5 rounded border border-amber-500/35 bg-amber-500/10 font-mono-tech text-[9.5px] font-bold text-amber-400">
              {idAi}
            </span>
          </div>

          <div className="grid grid-cols-[74px_minmax(0,1fr)] gap-y-1 gap-x-2 font-mono-tech text-[10.5px]">
            <span className="text-[var(--text-muted)]">ACTOR</span>
            <span className="text-[var(--text-primary)]">{ronActor}</span>

            <span className="text-[var(--text-muted)]">QUYỀN</span>
            <span className="text-emerald-400 font-semibold break-all">{auth}</span>

            <span className="text-[var(--text-muted)]">WORK ID</span>
            <span className="flex items-center gap-1.5 flex-wrap break-all">
              <span className="text-[var(--text-primary)]">{it.work_id || '—'}</span>
              {it.work_id && (
                <>
                  <button
                    type="button"
                    onClick={() => onCopy(it.work_id!, 'Work ID')}
                    className="px-1.5 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent-primary)] text-[9.5px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-2.5 h-2.5" />
                    <span>Copy</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onFilterWork(it.work_id!)}
                    className="px-1.5 py-0.5 rounded border border-sky-500/40 bg-sky-500/10 text-sky-400 text-[9.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Filter className="w-2.5 h-2.5" />
                    <span>Lọc</span>
                  </button>
                </>
              )}
            </span>
          </div>

          {/* Allowed Tools Pills */}
          <div className="space-y-1">
            <div className="text-[9.5px] font-mono-tech font-bold uppercase tracking-wider text-[var(--text-muted)]">
              CÔNG CỤ ĐƯỢC PHÉP ({toolsArr.length})
            </div>
            {toolsArr.length > 0 ? (
              <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                {toolsArr.map((t) => (
                  <span
                    key={t}
                    className="px-1.5 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[9.5px] text-[var(--text-secondary)]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            ) : (
              <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                {it.allowed_tools_summary || '—'}
              </div>
            )}
          </div>

          {/* 4-Step Work Progress Card */}
          {it.work_id && (
            <div className="rounded-md border border-amber-500/35 border-l-4 border-l-amber-500 bg-amber-500/10 p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2 font-mono-tech text-[9.5px] font-bold">
                <span className="text-amber-400">MỤC TIÊU &amp; TIẾN ĐỘ GÓI VIỆC</span>
                <span className={isAcc ? 'text-emerald-400' : isBlk ? 'text-red-400' : 'text-amber-400'}>
                  {isAcc
                    ? 'ĐÃ CHỐT'
                    : isVrf
                      ? 'ĐÃ GP-07 · CHỜ CHỐT'
                      : isBlk
                        ? wst
                        : 'ĐANG THỰC HIỆN'}
                </span>
              </div>
              <div className="text-[11px] font-semibold text-[var(--text-primary)] break-words">{wGoal}</div>
              <div className="grid grid-cols-4 gap-1 font-mono-tech text-[9px] font-bold text-center">
                <div className={`py-1 px-1 rounded border ${stepCls(isDone ? 'done' : isBlk ? 'blk' : 'cur')}`}>
                  1. LÀM
                </div>
                <div className={`py-1 px-1 rounded border ${stepCls(isVrf ? 'done' : wst === 'DONE' ? 'cur' : '')}`}>
                  2. XONG
                </div>
                <div className={`py-1 px-1 rounded border ${stepCls(isAcc ? 'done' : isVrf ? 'cur' : '')}`}>
                  3. GP-07
                </div>
                <div className={`py-1 px-1 rounded border ${stepCls(isAcc ? 'done' : '')}`}>
                  4. CHỐT
                </div>
              </div>
              {wm?.gp07_id && (
                <div className="font-mono-tech text-[10px] text-sky-400">
                  Giám định GP-07: <strong>{wm.gp07_id}</strong> ({wm.gp07_verifier || 'VERIFIER'} · PASS)
                </div>
              )}
              {wm?.acceptance_id && (
                <div className="font-mono-tech text-[10px] text-emerald-400">
                  Biên lai chốt: <strong>{wm.acceptance_id}</strong> ({wm.accepted_by || 'RON'})
                </div>
              )}
            </div>
          )}

          {/* Verification Audit T24 */}
          {vrfList.length > 0 && (
            <div className="space-y-1">
              <div className="text-[9.5px] font-mono-tech font-bold uppercase tracking-wider text-[var(--text-muted)]">
                VERIFICATION AUDIT (T24 · {vrfList.length})
              </div>
              <div className="rounded-md border border-emerald-500/35 border-l-4 border-l-emerald-500 bg-emerald-500/10 p-2 space-y-1.5 font-mono-tech text-[10px]">
                {vrfList.map((v, idx) => (
                  <div key={`${v.verification_id || idx}`} className="space-y-0.5">
                    <div>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold mr-1.5 ${
                          v.verdict === 'PASS' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                        }`}
                      >
                        {v.verdict || 'INFO'}
                      </span>
                      <strong>{v.verification_id}</strong> · {v.verifier_id} · {fmtTime(v.created_at_utc)}
                    </div>
                    {v.evidence && <div className="text-[var(--text-secondary)] break-words">{v.evidence}</div>}
                  </div>
                ))}
              </div>
            </div>
          )}

          <AnomalyList list={aZ2} />
        </div>
      )}

      {/* CARD 3: THÔNG TIN VẬN HÀNH & BẰNG CHỨNG */}
      {zones.z3 && (
        <div className={`rounded-lg border border-[var(--border-hairline)] border-t-2 border-t-emerald-500 bg-[var(--bg-surface)] p-3 flex flex-col gap-2 text-[11px] min-w-0 ${visibleCards === 3 ? 'md:col-span-2 xl:col-span-1' : ''}`}>
          <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-[var(--border-hairline)]">
            <span className="text-[10px] font-mono-tech font-bold uppercase tracking-wider text-emerald-400">
              3. Vận hành &amp; Bằng chứng
            </span>
            <div className="flex items-center gap-1.5">
              {it.work_id && (
                <button
                  type="button"
                  onClick={() => onInspectWork(it.work_id!)}
                  className="px-2 py-0.5 rounded border border-sky-500/40 bg-sky-500/10 text-sky-400 text-[10px] font-bold cursor-pointer"
                >
                  Mở Inspector
                </button>
              )}
              {it.checkpoint_id && (
                <button
                  type="button"
                  onClick={() => onRollback(it.trace_id)}
                  className="px-2 py-0.5 rounded border border-red-500/40 bg-red-500/10 text-red-400 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>Rollback ({shortId(it.checkpoint_id, 12)})</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[10.5px]">
            <span className="px-1.5 py-0.5 rounded bg-[var(--accent-primary)]/15 text-[var(--accent-kicker)] font-bold text-[9.5px]">
              {act}
            </span>
            <strong className="text-[var(--text-primary)]">{it.tool_name || '-'}</strong>
            <span className="text-[var(--text-muted)]">·</span>
            <span className="text-[var(--text-muted)] text-[10px] break-all">{it.trace_id}</span>
            <button
              type="button"
              onClick={() => onCopy(it.trace_id, 'Trace ID')}
              className="ml-auto px-1.5 py-0.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] text-[9.5px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-2.5 h-2.5" />
              <span>Copy</span>
            </button>
          </div>

          {tgt && (
            <div className="grid grid-cols-[62px_minmax(0,1fr)] gap-2 font-mono-tech text-[10.5px]">
              <span className="text-[var(--text-muted)]">TARGET</span>
              <span className="text-[var(--text-primary)] break-all">{tgt}</span>
            </div>
          )}

          <AnomalyList list={aZ3} />

          {it.rationale && (
            <div className="space-y-1">
              <div className="text-[9.5px] font-mono-tech font-bold uppercase tracking-wider text-[var(--text-muted)]">
                RATIONALE
              </div>
              <pre className="max-h-24 overflow-auto rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 font-mono-tech text-[10.5px] text-[var(--text-primary)] whitespace-pre-wrap break-words">
                {it.rationale}
              </pre>
            </div>
          )}

          {it.error_message && (
            <div className="space-y-1">
              <div className="text-[9.5px] font-mono-tech font-bold uppercase tracking-wider text-red-400">
                ERROR
              </div>
              <pre className="max-h-28 overflow-auto rounded-md border border-red-500/40 bg-red-500/10 p-2 font-mono-tech text-[10.5px] text-red-400 whitespace-pre-wrap break-words">
                {it.error_message}
              </pre>
            </div>
          )}

          <UnifiedDiffBox diffText={it.diff_preview} />

          <details className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
            <summary className="cursor-pointer select-none px-2.5 py-1.5 font-mono-tech text-[10px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
              ▸ XEM DỮ LIỆU KỸ THUẬT GỐC (INPUT ARGS / OUTPUT PREVIEW)
            </summary>
            <div className="p-2.5 border-t border-[var(--border-hairline)] space-y-2">
              <div className="space-y-1">
                <div className="text-[9.5px] font-mono-tech font-bold uppercase text-[var(--text-muted)]">
                  INPUT ARGS
                </div>
                <pre className="max-h-36 overflow-auto rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 font-mono-tech text-[10px] text-[var(--text-primary)] whitespace-pre-wrap break-words">
                  {inputArgsTxt || '{}'}
                </pre>
              </div>
              <div className="space-y-1">
                <div className="text-[9.5px] font-mono-tech font-bold uppercase text-[var(--text-muted)]">
                  OUTPUT PREVIEW
                </div>
                <pre className="max-h-36 overflow-auto rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2 font-mono-tech text-[10px] text-[var(--text-secondary)] whitespace-pre-wrap break-words">
                  {outputPreviewTxt || '—'}
                </pre>
              </div>
            </div>
          </details>
        </div>
      )}
    </div>
  );
};
