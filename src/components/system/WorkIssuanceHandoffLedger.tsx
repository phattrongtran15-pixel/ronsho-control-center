import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  Copy,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useControlCenter } from '../../state/ControlCenterContext';
import { fetchShiftBoard, type ShiftBoardWorkItem } from '../../adapters/bridgeOpsClient';
import { parseCompactJobTitle } from './workloadExecutiveMapper';
import { WorkLedgerFilterMenu } from './WorkLedgerFilterMenu';

export interface WorkIssuanceRow {
  system_seq: number;
  system_total: number;
  work_id: string;
  work_name: string;
  description: string;
  ai_home: string;
  ai_code: string;
  env: string;
  actor_id: string;
  ai_home_seq: number;
  ai_home_total: number;
  chat_instance_id: string;
  lease_id: string;
  lease_status: string;
  lease_level: string;
  lease_fencing_token?: number | null;
  lease_valid_from: string;
  lease_valid_until: string;
  current_status: string;
  handoff_id: string;
  handoff_summary: string;
  handoff_run_id: string;
  handoff_evidence: string;
  one_next_action: string;
  remark: string;
  created_at: string;
  updated_at: string;
  problem_title?: string;
  category_label?: string;
  quadrant?: string;
  quadrant_label?: string;
  importance?: string;
  urgency?: string;
  status_human?: string;
}

interface LedgerApiPayload {
  ok?: boolean;
  data?: {
    total_system_works: number;
    ai_home_totals: Record<string, number>;
    items: WorkIssuanceRow[];
  };
}

function shortId(val: string, keep = 13): string {
  if (!val || val.length <= keep) return val || '—';
  return `${val.slice(0, keep - 5)}..${val.slice(-4)}`;
}

function resolveAiHome(actor: string, platform = ''): { home: string; code: string; env: string } {
  const raw = `${actor} ${platform}`.toUpperCase();
  let home = 'UNKNOWN';
  let code = 'AI';
  if (raw.includes('ANTIGRAVITY') || raw.includes('AGY')) {
    home = 'ANTIGRAVITY';
    code = 'AGY';
  } else if (raw.includes('GEMINI') || raw.includes('GEM')) {
    home = 'GEMINI';
    code = 'GEM';
  } else if (raw.includes('CLAUDE') || raw.includes('CLD')) {
    home = 'CLAUDE';
    code = 'CLD';
  } else if (raw.includes('CODEX') || raw.includes('CDX')) {
    home = 'CODEX';
    code = 'CDX';
  } else if (raw.includes('KILO') || raw.includes('KLO')) {
    home = 'KILO';
    code = 'KLO';
  } else if (raw.includes('GPT') || raw.includes('CHATGPT')) {
    home = 'CHATGPT';
    code = 'GPT';
  } else if (raw.includes('GOOSE') || raw.includes('GSE')) {
    home = 'GOOSE';
    code = 'GSE';
  } else if (raw.includes('OPENCODE') || raw.includes('OPC')) {
    home = 'OPENCODE';
    code = 'OPC';
  } else if (raw.includes('RON') || raw.includes('SOVEREIGN')) {
    home = 'RON_SOVEREIGN';
    code = 'RON';
  } else if (actor) {
    home = actor.split('_')[0].toUpperCase();
    code = home.slice(0, 3);
  }

  let env = 'LOCAL';
  if (raw.includes('WEB') || raw.includes('BROWSER')) env = 'WEB';
  else if (raw.includes('IDE') || raw.includes('ANTIGRAVITY')) env = 'IDE';
  else if (raw.includes('CLI') || raw.includes('KILO') || raw.includes('CODEX') || raw.includes('GOOSE')) env = 'CLI';
  else if (raw.includes('A2A') || raw.includes('FLEET')) env = 'A2A';
  return { home, code, env };
}

function formatLeaseLeadtime(validFrom: string, validUntil: string, leaseStatus: string): { label: string; cls: string } {
  const untilMs = Date.parse(validUntil || '');
  const fromMs = Date.parse(validFrom || '');
  if (!Number.isFinite(untilMs)) {
    return { label: '—', cls: 'text-[var(--text-muted)]' };
  }
  const now = Date.now();
  const diffMin = Math.round((untilMs - now) / 60000);
  const st = (leaseStatus || '').toUpperCase();
  if (st === 'ACTIVE' && diffMin > 0) {
    const lbl = diffMin >= 60 ? `Còn ${Math.floor(diffMin / 60)}g${diffMin % 60}p` : `Còn ${diffMin}p`;
    return { label: lbl, cls: 'text-emerald-400 font-semibold' };
  }
  if (Number.isFinite(fromMs) && untilMs > fromMs) {
    const ttlMin = Math.max(1, Math.round((untilMs - fromMs) / 60000));
    const agoMin = Math.max(1, Math.round((now - untilMs) / 60000));
    const agoLbl = agoMin >= 1440 ? `${Math.floor(agoMin / 1440)}n` : agoMin >= 60 ? `${Math.floor(agoMin / 60)}g` : `${agoMin}p`;
    return {
      label: st === 'REVOKED' ? `Đóng (${ttlMin}p)` : `Hết ${agoLbl} trước`,
      cls: st === 'REVOKED' ? 'text-[var(--text-muted)]' : 'text-amber-400',
    };
  }
  return { label: 'Hết hạn', cls: 'text-red-400' };
}

function statusBadge(raw: string): { label: string; cls: string } {
  const st = (raw || '').toUpperCase();
  if (st === 'ACCEPTED' || st === 'ACCEPTED_QUALIFIED' || st === 'COMPLETED_ACCEPTED' || st === 'CLOSED') {
    return { label: 'Đã chốt', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35' };
  }
  if (st === 'VERIFIED') {
    return { label: 'Đã GP-07', cls: 'bg-sky-500/15 text-sky-400 border-sky-500/35' };
  }
  if (st === 'DONE') {
    return { label: 'Đã xong', cls: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30' };
  }
  if (st === 'IN_PROCESS' || st === 'RUNNING' || st === 'READY') {
    return { label: 'Đang làm', cls: 'bg-blue-500/15 text-blue-400 border-blue-500/35' };
  }
  if (st === 'HOLD' || st === 'HOLD_PENDING' || st === 'PENDING') {
    return { label: 'Tạm dừng', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/35' };
  }
  if (st === 'BLOCKED') {
    return { label: 'Bị chặn', cls: 'bg-red-500/15 text-red-400 border-red-500/40' };
  }
  if (st === 'CANCELLED' || st === 'SUPERSEDED') {
    return { label: 'Đã hủy', cls: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30' };
  }
  return { label: st || 'Mở', cls: 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)]' };
}

export const WorkIssuanceHandoffLedger: React.FC = () => {
  const { snapshot, selectEntity } = useControlCenter();
  const [rows, setRows] = useState<WorkIssuanceRow[]>([]);
  const [totalSystemWorks, setTotalSystemWorks] = useState<number>(0);
  const [aiHomeTotals, setAiHomeTotals] = useState<Record<string, number>>({});
  const [sourceMode, setSourceMode] = useState<'LEDGER_API' | 'SNAPSHOT_FALLBACK'>('SNAPSHOT_FALLBACK');
  const [loading, setLoading] = useState<boolean>(true);

  const [query, setQuery] = useState<string>('');
  const [aiHomeFilter, setAiHomeFilter] = useState<string>('ALL');
  const [includeCancelled, setIncludeCancelled] = useState<boolean>(false);
  const [excludeAutoBind, setExcludeAutoBind] = useState<boolean>(true);
  const [excludeCompleted, setExcludeCompleted] = useState<boolean>(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadLedger = useCallback(async () => {
    setLoading(true);
    const qs = `limit=250&include_cancelled=${includeCancelled ? 'true' : 'false'}&exclude_auto_bind=${excludeAutoBind ? 'true' : 'false'}&exclude_completed=${excludeCompleted ? 'true' : 'false'}`;
    for (const url of [
      `/api/aios-proxy/work-issuance-ledger?${qs}`,
      `/api/v2/aios-adapter/work-issuance-ledger?${qs}`,
    ]) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (res.ok) {
          const json = (await res.json()) as LedgerApiPayload;
          if (json?.ok && json.data && Array.isArray(json.data.items)) {
            setRows(json.data.items);
            setTotalSystemWorks(json.data.total_system_works || json.data.items.length);
            setAiHomeTotals(json.data.ai_home_totals || {});
            setSourceMode('LEDGER_API');
            setLoading(false);
            return;
          }
        }
      } catch {
        // try next endpoint
      }
    }

    // Graceful live fallback when :8001 hasn't reloaded the new route yet
    let shiftMap = new Map<string, ShiftBoardWorkItem>();
    try {
      const sb = await fetchShiftBoard();
      for (const item of sb.work_items ?? []) {
        shiftMap.set(item.work_id, item);
      }
    } catch {
      // ignore
    }

    const sessionByWid = new Map<string, { chatId: string; platform: string }>();
    for (const s of snapshot.sessions ?? []) {
      const r = s as unknown as Record<string, unknown>;
      const wid = String(r.activeWorkId ?? r.workId ?? '');
      if (wid && wid !== 'NONE') {
        sessionByWid.set(wid, {
          chatId: String(r.id ?? r.chatInstanceId ?? ''),
          platform: String(r.platform ?? r.host ?? ''),
        });
      }
    }

    const sortedAsc = [...(snapshot.works ?? [])].sort((a, b) =>
      String(a.updatedAt || '').localeCompare(String(b.updatedAt || '')) || a.id.localeCompare(b.id)
    );
    const totalSys = Math.max(Number(snapshot.counts?.totalWorks ?? 0), sortedAsc.length);
    const offsetBase = Math.max(0, totalSys - sortedAsc.length);
    const homeCount: Record<string, number> = {};

    const built: WorkIssuanceRow[] = sortedAsc.map((w, idx) => {
      const sbItem = shiftMap.get(w.id);
      const sess = sessionByWid.get(w.id);
      const actor = sbItem?.agent_id || w.ownerActorId || 'UNASSIGNED';
      const { home, code, env } = resolveAiHome(actor, sess?.platform || '');
      homeCount[home] = (homeCount[home] || 0) + 1;
      const rawSt = String(sbItem?.canonical_state || w.rawState || w.state || 'PENDING').toUpperCase();

      return {
        system_seq: offsetBase + idx + 1,
        system_total: totalSys,
        work_id: w.id,
        work_name: w.title || w.id,
        description: w.mission && w.mission !== w.title ? w.mission : w.expected || w.title || '',
        ai_home: home,
        ai_code: code,
        env,
        actor_id: actor,
        ai_home_seq: homeCount[home],
        ai_home_total: 0,
        chat_instance_id: sbItem?.chat_binding || sess?.chatId || w.sessionId || '',
        lease_id: sbItem?.owner_health ? `LEASE (${sbItem.owner_health})` : '',
        lease_status: sbItem?.owner_health === 'HEALTHY' ? 'ACTIVE' : sbItem?.is_stale ? 'EXPIRED' : '',
        lease_level: '',
        lease_fencing_token: null,
        lease_valid_from: '',
        lease_valid_until: '',
        current_status: rawSt,
        handoff_id: '',
        handoff_summary: w.actual || sbItem?.checkpoint_label || '',
        handoff_run_id: '',
        handoff_evidence: (w.evidenceRefs || []).join(', '),
        one_next_action: sbItem?.next_action || w.nextAction || '',
        remark: [sbItem?.blocker || w.blocker || '', sbItem?.fault_reason || ''].filter(Boolean).join(' · '),
        created_at: w.updatedAt || '',
        updated_at: sbItem?.updated_at_utc || w.updatedAt || '',
      };
    });

    for (const item of built) {
      item.ai_home_total = homeCount[item.ai_home] || 1;
    }
    built.reverse();
    const filteredBuilt = built.filter((x) => {
      if (!includeCancelled && (x.current_status === 'CANCELLED' || x.current_status === 'SUPERSEDED')) return false;
      if (excludeAutoBind && x.work_name.startsWith('MCP Auto-Bind')) return false;
      if (excludeCompleted && ['DONE','COMPLETED','ACCEPTED','ACCEPTED_QUALIFIED','COMPLETED_ACCEPTED'].includes(x.current_status)) return false;
      return true;
    });

    setRows(filteredBuilt);
    setTotalSystemWorks(totalSys);
    setAiHomeTotals(homeCount);
    setSourceMode('SNAPSHOT_FALLBACK');
    setLoading(false);
  }, [includeCancelled, excludeAutoBind, excludeCompleted, snapshot.counts?.totalWorks, snapshot.sessions, snapshot.works]);

  useEffect(() => {
    void loadLedger();
  }, [loadLedger]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (aiHomeFilter !== 'ALL' && r.ai_home !== aiHomeFilter) return false;
      if (!q) return true;
      return (
        r.work_id.toLowerCase().includes(q) ||
        String(r.system_seq).includes(q) ||
        r.work_name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q) ||
        r.ai_home.toLowerCase().includes(q) ||
        r.actor_id.toLowerCase().includes(q) ||
        r.chat_instance_id.toLowerCase().includes(q) ||
        r.handoff_summary.toLowerCase().includes(q) ||
        r.one_next_action.toLowerCase().includes(q) ||
        r.remark.toLowerCase().includes(q)
      );
    });
  }, [rows, query, aiHomeFilter]);

  const handleCopyText = (key: string, text: string) => {
    try {
      void navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
  };

  const handleCopyHandoffPack = (r: WorkIssuanceRow) => {
    const pack = [
      `## HANDOFF — TIẾP QUẢN WORK (${r.work_id})`,
      `- **Work_ID:** #${r.system_seq}/${r.system_total} · ${r.work_id}`,
      `- **Work Name:** ${r.work_name}`,
      `- **Description:** ${r.description || r.work_name}`,
      `- **Origin AI Home / Env / Actor:** ${r.ai_home} · ${r.env} · ${r.actor_id} (${r.ai_code}-${r.ai_home_seq}/${r.ai_home_total}${r.chat_instance_id ? ` · ${r.chat_instance_id}` : ''})`,
      `- **Lease:** ${r.lease_id || 'NONE'}${r.lease_status ? ` (${r.lease_status})` : ''}${r.lease_fencing_token ? ` · FT#${r.lease_fencing_token}` : ''}`,
      `- **Current Status:** ${r.current_status}`,
      `- **Handoff Summary:** ${r.handoff_summary || 'Chưa có tóm tắt bàn giao — đọc git log / AIOS.db theo Work ID trên'}`,
      `- **Evidence Refs:** ${r.handoff_evidence || 'Tra cứu qua SYS-06 theo Work ID'}`,
      `- **One Next Action:** ${r.one_next_action || 'Tiếp tục xử lý và chốt DONE + GP-07'}`,
      `- **Remark / Blocker:** ${r.remark || 'NONE'}`,
    ].join('\n');
    handleCopyText(`hnd-${r.work_id}`, pack);
  };

  const aiHomeEntries = useMemo(
    () => Object.entries(aiHomeTotals).sort((a, b) => b[1] - a[1]),
    [aiHomeTotals]
  );

  return (
    <div
      data-testid="sys02-work-issuance-ledger"
      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden flex flex-col"
    >
      {/* HEADER BAR */}
      <div className="px-3 sm:px-3.5 py-2 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 bg-[var(--bg-elevated)]/40">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/40 font-mono-tech text-[9.5px] sm:text-[10px] font-bold text-[var(--accent-kicker)] uppercase">SỔ CẤP MÃ WORK &amp; TRUYỀN THỪA</span>
          <span className="font-mono-tech text-[10.5px] sm:text-[11px] text-[var(--text-secondary)]">Tổng: <strong className="text-[var(--text-primary)]">#{totalSystemWorks}</strong> · Đang hiện: <strong className="text-[var(--text-primary)]">{filteredRows.length}</strong></span>
          {sourceMode === 'LEDGER_API' && (<span className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/35 font-mono-tech text-[9px] font-bold text-emerald-400">LIVE</span>)}
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 w-full sm:w-auto">
          <div className="relative w-full sm:w-[196px]">
            <Search className="w-3 h-3 text-[var(--text-muted)] absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input type="search" data-compact-touch="true" value={query} onChange={(ev) => setQuery(ev.target.value)} placeholder="Tìm #STT, mã Work, AI, nội dung..." className="w-full h-7 pl-6 pr-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]" />
          </div>
          <div className="grid grid-cols-[1fr_1fr_auto] sm:flex items-center gap-1.5 w-full sm:w-auto">
            <select aria-label="Lọc theo AI Home" data-compact-touch="true" value={aiHomeFilter} onChange={(ev) => setAiHomeFilter(ev.target.value)} className="w-full sm:w-auto h-7 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[10.5px] font-semibold text-[var(--text-primary)] cursor-pointer truncate">
              <option value="ALL">AI: Tất cả ({totalSystemWorks})</option>
              {aiHomeEntries.map(([home, cnt]) => (<option key={home} value={home}>{home} ({cnt})</option>))}
            </select>
            <WorkLedgerFilterMenu excludeCompleted={excludeCompleted} includeCancelled={includeCancelled} excludeAutoBind={excludeAutoBind} onChangeExcludeCompleted={setExcludeCompleted} onChangeIncludeCancelled={setIncludeCancelled} onChangeExcludeAutoBind={setExcludeAutoBind} />
            <button type="button" data-compact-touch="true" onClick={() => void loadLedger()} disabled={loading} className="h-7 w-7 sm:w-auto sm:px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[10.5px] inline-flex items-center justify-center cursor-pointer shrink-0" title="Làm mới sổ cấp mã"><RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} /></button>
          </div>
        </div>
      </div>

      {/* 13-COLUMN FIXED-HEADER SCROLLABLE TABLE */}
      <div className="max-h-[380px] overflow-auto pb-12 pr-10">
        <table className="w-full min-w-[1680px] text-left border-collapse text-[11px]">
          <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] border-b border-[var(--border-strong)] font-mono-tech text-[9.5px] font-bold uppercase text-[var(--text-muted)]">
            <tr>
              <th className="py-2 px-2.5 w-[155px] whitespace-nowrap">Work_ID (#STT)</th>
              <th className="py-2 px-2.5 w-[210px]">Work name</th>
              <th className="py-2 px-2.5 w-[210px]">Description Work</th>
              <th className="py-2 px-2 w-[96px] text-center">AI Home</th>
              <th className="py-2 px-2 w-[56px] text-center">env</th>
              <th className="py-2 px-2 w-[125px]">actorID</th>
              <th className="py-2 px-2 w-[115px] text-center">ID_AI (Số Job)</th>
              <th className="py-2 px-2 w-[135px]">lease</th>
              <th className="py-2 px-2 w-[96px] text-right">Leadtime</th>
              <th className="py-2 px-2 w-[92px] text-center">Status</th>
              <th className="py-2 px-2.5 w-[240px]">handoff (Truyền thừa)</th>
              <th className="py-2 px-2.5 w-[200px]">one next action</th>
              <th className="py-2 px-2.5 w-[160px]">remark</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)]/70">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={13} className="py-8 text-center text-[12px] text-[var(--text-muted)]">
                  {loading ? 'Đang tải sổ cấp mã Work ID...' : 'Không có Work ID nào khớp bộ lọc.'}
                </td>
              </tr>
            ) : (
              filteredRows.map((r) => {
                const compact = parseCompactJobTitle(r.work_name);
                const st = statusBadge(r.current_status);
                const lt = formatLeaseLeadtime(r.lease_valid_from, r.lease_valid_until, r.lease_status);
                const isCopiedId = copiedKey === `id-${r.work_id}`;
                const isCopiedHnd = copiedKey === `hnd-${r.work_id}`;
                return (
                  <tr
                    key={r.work_id}
                    onClick={() => selectEntity({ type: 'WORK', id: r.work_id }, true)}
                    className="hover:bg-[var(--bg-hover)]/75 cursor-pointer transition-colors align-middle"
                  >
                    {/* 1. Work_ID (#STT hệ thống + WRK) */}
                    <td className="py-1.5 px-2.5 font-mono-tech whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <span
                          title={`Work thứ ${r.system_seq} trong tổng số ${r.system_total} Work của hệ thống`}
                          className="px-1.5 py-0.2 rounded bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/35 text-[var(--accent-kicker)] text-[9.5px] font-bold font-tabular"
                        >
                          #{r.system_seq}
                        </span>
                        <span className="text-[10px] text-sky-400 font-semibold" title={r.work_id}>
                          {shortId(r.work_id, 13)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopyText(`id-${r.work_id}`, r.work_id);
                          }}
                          className="p-0.5 rounded hover:bg-[var(--bg-surface)] text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          data-compact-touch="true" title="Copy Work ID đầy đủ"
                        >
                          {isCopiedId ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                    </td>

                    {/* 2. Work name + Category & Eisenhower Q1-Q4 */}
                    <td className="py-1.5 px-2.5 max-w-[240px]">
                      <div className="font-semibold text-[var(--text-primary)] truncate" title={r.problem_title || compact.fullTitle}>
                        {r.problem_title || compact.shortTitle}
                      </div>
                      {(r.quadrant_label || r.category_label) && (<div className="mt-0.5 flex items-center gap-1 flex-wrap">{r.quadrant_label && (<span className={`px-1 py-0.2 rounded text-[8.5px] font-mono-tech font-bold border ${r.quadrant === 'Q1_LAM_NGAY' ? 'border-red-500/40 bg-red-500/15 text-red-300' : r.quadrant === 'Q2_LEN_LICH' ? 'border-amber-500/40 bg-amber-500/15 text-amber-300' : 'border-sky-500/35 bg-sky-500/10 text-sky-300'}`}>{r.quadrant_label}</span>)}{r.category_label && (<span className="text-[9px] text-[var(--text-muted)] truncate">{r.category_label}</span>)}</div>)}
                    </td>

                    {/* 3. Description Work */}
                    <td className="py-1.5 px-2.5 max-w-[210px]">
                      <div className="text-[10.5px] text-[var(--text-secondary)] truncate" title={r.description}>
                        {r.description || '—'}
                      </div>
                    </td>

                    {/* 4. AI Home */}
                    <td className="py-1.5 px-2 text-center font-mono-tech">
                      <span className="inline-block w-[84px] py-0.2 rounded border border-sky-500/35 bg-sky-500/10 text-sky-300 text-[9px] font-bold truncate text-center">
                        {r.ai_home}
                      </span>
                    </td>

                    {/* 5. env */}
                    <td className="py-1.5 px-2 text-center font-mono-tech">
                      <span className="inline-block w-[42px] py-0.2 rounded border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] text-[9px] font-bold text-center">
                        {r.env}
                      </span>
                    </td>

                    {/* 6. actorID */}
                    <td className="py-1.5 px-2 font-mono-tech text-[10px] text-[var(--text-primary)] max-w-[125px] truncate" title={r.actor_id}>
                      {r.actor_id}
                    </td>

                    {/* 7. ID_AI (Job thứ mấy của AI Home này) */}
                    <td className="py-1.5 px-2 text-center font-mono-tech whitespace-nowrap">
                      <div
                        title={`${r.ai_home} đã nhận ${r.ai_home_total} job · Đây là job thứ ${r.ai_home_seq}`}
                        className="text-[10px] font-bold text-amber-400 font-tabular"
                      >
                        {r.ai_code}-{r.ai_home_seq}/{r.ai_home_total}
                      </div>
                      {r.chat_instance_id && (
                        <div className="text-[8.5px] text-[var(--text-muted)] truncate max-w-[105px] mx-auto">
                          {r.chat_instance_id}
                        </div>
                      )}
                    </td>

                    {/* 8. lease */}
                    <td className="py-1.5 px-2 font-mono-tech text-[9.5px] whitespace-nowrap">
                      {r.lease_id ? (
                        <div className="flex items-center gap-1">
                          <span className="text-[var(--text-secondary)]" title={r.lease_id}>
                            {shortId(r.lease_id, 11)}
                          </span>
                          {r.lease_status && (
                            <span
                              className={`px-1 py-0.2 rounded text-[8px] font-bold border ${
                                r.lease_status === 'ACTIVE'
                                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-400'
                                  : 'border-zinc-500/35 bg-zinc-500/10 text-zinc-400'
                              }`}
                            >
                              {r.lease_status}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>

                    {/* 9. Leadtime (lease) */}
                    <td className={`py-1.5 px-2 text-right font-mono-tech text-[10px] whitespace-nowrap font-tabular ${lt.cls}`}>
                      {lt.label}
                    </td>

                    {/* 10. Current status */}
                    <td className="py-1.5 px-2 text-center font-mono-tech whitespace-nowrap">
                      <span className={`inline-block w-[74px] py-0.2 rounded border text-[9px] font-bold text-center ${st.cls}`}>
                        {st.label}
                      </span>
                    </td>

                    {/* 11. handoff + 1-click Copy Handoff Pack */}
                    <td className="py-1.5 px-2.5 max-w-[240px]">
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className="text-[10px] text-[var(--text-secondary)] truncate flex-1"
                          title={r.handoff_summary || 'Chưa có bản ghi handoff'}
                        >
                          {r.handoff_id ? `[${r.handoff_id.slice(0, 8)}] ` : ''}
                          {r.handoff_summary || '—'}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopyHandoffPack(r);
                          }}
                          data-compact-touch="true" title="Copy Gói Truyền thừa (Handoff Pack) để dán cho AI khác tiếp quản khi hết quota"
                          className={`shrink-0 h-5 px-1.5 rounded border font-mono-tech text-[8.5px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                            isCopiedHnd
                              ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-300'
                              : 'border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/10 text-[var(--accent-kicker)] hover:bg-[var(--accent-primary)] hover:text-[var(--accent-primary-ink)]'
                          }`}
                        >
                          {isCopiedHnd ? <Check className="w-2.5 h-2.5" /> : <ArrowRightLeft className="w-2.5 h-2.5" />}
                          <span>{isCopiedHnd ? 'Đã copy' : 'Bàn giao'}</span>
                        </button>
                      </div>
                    </td>

                    {/* 12. one next action */}
                    <td className="py-1.5 px-2.5 max-w-[200px]">
                      <div className="text-[10px] text-[var(--text-primary)] truncate" title={r.one_next_action}>
                        {r.one_next_action || '—'}
                      </div>
                    </td>

                    {/* 13. remark */}
                    <td className="py-1.5 px-2.5 max-w-[160px]">
                      <div
                        className={`text-[10px] truncate ${
                          r.remark ? 'text-amber-400' : 'text-[var(--text-muted)]'
                        }`}
                        title={r.remark}
                      >
                        {r.remark || '—'}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
