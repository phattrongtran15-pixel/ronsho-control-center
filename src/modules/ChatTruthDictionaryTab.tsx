import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, GitBranch, Lock, Plus, Radar, ShieldAlert, X } from 'lucide-react';
import { entityTypeBadge } from './chatTruthHelpers';

interface DictItem {
  entry_id: string;
  canonical_entity: string;
  entity_name?: string;
  entity_type?: string;
  entity_type_code?: string;
  attribute_key: string;
  scope_key: string;
  scope_level: number;
  applies_when: string;
  override_mode: string;
  value_summary: string;
  lifecycle_status: string;
  commitment_level: string;
  sync_status: string;
  pinned_by_sovereign: number;
  version_no: number;
  effective_at_ict: string;
}

interface ProbeReport {
  report_id: string;
  canonical_entity: string;
  attribute_key: string;
  probe_kind: string;
  sync_status: string;
  expected: string;
  actual: string;
}

const SYNC_BADGE: Record<string, { cls: string; label: string }> = {
  SYNCED: { cls: 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300', label: 'Khớp thực tế' },
  DRIFTED: { cls: 'border-rose-500/55 bg-rose-500/15 text-rose-300', label: 'Lệch thực tế' },
  CHAT_ONLY: { cls: 'border-slate-600 bg-slate-800/80 text-slate-300', label: 'Chỉ có trong Chat' },
  SYSTEM_ONLY: { cls: 'border-sky-500/45 bg-sky-500/15 text-sky-300', label: 'Chỉ có trên Hệ thống' },
};

const LIFE_BADGE: Record<string, { cls: string; label: string }> = {
  ACTIVE: { cls: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300', label: 'Hiệu lực' },
  CONFLICT: { cls: 'border-amber-500/55 bg-amber-500/15 text-amber-200', label: 'Xung đột' },
  SUPERSEDED: { cls: 'border-slate-700 bg-slate-900 text-slate-400', label: 'Đã bị đè' },
  MERGED: { cls: 'border-violet-500/40 bg-violet-500/15 text-violet-300', label: 'Đã gộp' },
  DEPRECATED: { cls: 'border-slate-700 bg-slate-900 text-slate-500', label: 'Đã bỏ' },
};

export const ChatTruthDictionaryTab: React.FC<{ searchQuery: string }> = ({ searchQuery }) => {
  const [items, setItems] = useState<DictItem[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [lifeFilter, setLifeFilter] = useState('ACTIVE');
  const [syncFilter, setSyncFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [probing, setProbing] = useState(false);
  const [probeReports, setProbeReports] = useState<ProbeReport[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [fEntity, setFEntity] = useState('0POL-0001');
  const [fAttr, setFAttr] = useState('max_loc');
  const [fScope, setFScope] = useState('global');
  const [fValue, setFValue] = useState('');
  const [fWhen, setFWhen] = useState('');
  const [fMode, setFMode] = useState<'SUPERSEDE' | 'FORK' | 'MERGE'>('SUPERSEDE');
  const [fPin, setFPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadDict = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const qs = new URLSearchParams({ status: lifeFilter, q: searchQuery });
      const res = await fetch(`/api/chat-truth/dictionary?${qs.toString()}`);
      const json = (await res.json()) as { ok?: boolean; items?: DictItem[]; counts?: Record<string, number>; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setItems(json.items ?? []);
      setCounts(json.counts ?? {});
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [lifeFilter, searchQuery]);

  useEffect(() => { void loadDict(); }, [loadDict]);

  const handleProbe = async () => {
    setProbing(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch('/api/chat-truth/dictionary/probe', { method: 'POST' });
      const json = (await res.json()) as { ok?: boolean; probed_count?: number; synced_count?: number; drifted_count?: number; reports?: ProbeReport[]; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setProbeReports(json.reports ?? []);
      setMsg(`Cảm biến đã soi ${json.probed_count ?? 0} ràng buộc vật lý: ${json.synced_count ?? 0} khớp, ${json.drifted_count ?? 0} lệch.`);
      await loadDict();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setProbing(false);
    }
  };

  const handlePropose = async (payload: Record<string, unknown>, okLabel?: string) => {
    setSubmitting(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch('/api/chat-truth/dictionary/propose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok?: boolean; action?: string; reason?: string; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setMsg(okLabel || `Đã xử lý: ${json.action}${json.reason ? ` (${json.reason})` : ''}`);
      setShowForm(false);
      setFValue('');
      await loadDict();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecide = async (entryId: string, decision: 'SUPERSEDE' | 'FORK' | 'REJECT') => {
    setSubmitting(true);
    setErr(null);
    try {
      const newScope = decision === 'FORK' ? (window.prompt('Nhập tên phạm vi (Scope) cho nhánh tách song song:', 'complex_module') || '') : '';
      if (decision === 'FORK' && !newScope.trim()) { setSubmitting(false); return; }
      const res = await fetch('/api/chat-truth/dictionary/decide', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entry_id: entryId, decision, new_scope: newScope.trim() }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) throw new Error(json.error || `HTTP ${res.status}`);
      setMsg(`Đã phân xử xung đột ${entryId} → ${decision}`);
      await loadDict();
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setSubmitting(false);
    }
  };

  const openPrefill = (it: DictItem, mode: 'SUPERSEDE' | 'FORK') => {
    setFEntity(it.canonical_entity);
    setFAttr(it.attribute_key);
    setFScope(mode === 'FORK' ? 'standard_file' : it.scope_key);
    setFValue(it.value_summary);
    setFWhen(it.applies_when || '');
    setFMode(mode);
    setFPin(Boolean(it.pinned_by_sovereign));
    setShowForm(true);
  };

  const visible = syncFilter === 'ALL' ? items : items.filter((i) => i.sync_status === syncFilter);
  const driftedCount = items.filter((i) => i.sync_status === 'DRIFTED').length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {([
            ['ACTIVE', `Hiệu lực (${counts.ACTIVE ?? 0})`],
            ['CONFLICT', `Xung đột (${counts.CONFLICT ?? 0})`],
            ['SUPERSEDED', `Đã đè (${counts.SUPERSEDED ?? 0})`],
            ['MERGED', `Đã gộp (${counts.MERGED ?? 0})`],
            ['ALL', 'Tất cả'],
          ] as const).map(([k, lbl]) => (
            <button key={k} onClick={() => setLifeFilter(k)} className={`rounded-lg border px-2.5 py-1 font-medium transition ${lifeFilter === k ? 'border-orange-500/60 bg-orange-500/15 text-orange-200' : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-white'}`}>{lbl}</button>
          ))}
          <select value={syncFilter} onChange={(e) => setSyncFilter(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-200">
            <option value="ALL">Mọi đối chiếu thực tế</option>
            <option value="DRIFTED">Lệch thực tế — DRIFTED ({driftedCount})</option>
            <option value="SYNCED">Đã khớp — SYNCED</option>
            <option value="CHAT_ONLY">Chỉ có trong Chat</option>
            <option value="SYSTEM_ONLY">Chỉ có trên Hệ thống</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => void handleProbe()} disabled={probing} className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/15 hover:bg-cyan-500/25 px-3 py-1.5 text-xs font-semibold text-cyan-200 disabled:opacity-60">
            <Radar className={`h-3.5 w-3.5 ${probing ? 'animate-spin' : ''}`} />
            {probing ? 'Đang soi ổ cứng & port...' : 'Quét lệch thực tế (Probe)'}
          </button>
          <button onClick={() => setShowForm((v) => !v)} className="inline-flex items-center gap-1 rounded-lg bg-orange-500 hover:bg-orange-400 px-3 py-1.5 text-xs font-bold text-slate-950">
            <Plus className="h-3.5 w-3.5" /> Chốt / Tách định nghĩa
          </button>
        </div>
      </div>

      {msg && <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">{msg}</div>}
      {err && <div className="rounded-lg border border-rose-500/45 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">Lỗi: {err}</div>}

      {probeReports && probeReports.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          {probeReports.map((r) => (
            <div key={r.report_id} className={`rounded-lg border p-2.5 text-xs ${r.sync_status === 'DRIFTED' ? 'border-rose-500/50 bg-rose-500/10' : 'border-emerald-500/35 bg-emerald-500/5'}`}>
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="font-bold text-white">{r.canonical_entity} · {r.attribute_key}</span>
                <span className={r.sync_status === 'DRIFTED' ? 'text-rose-300 font-bold' : 'text-emerald-300'}>{r.probe_kind} · {r.sync_status}</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-300">Chuẩn: {r.expected}</div>
              <div className="text-[11px] text-slate-400">Thực tế: {r.actual}</div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <div className="rounded-xl border border-orange-500/35 bg-slate-950/90 p-3.5 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-orange-200">Chốt sự thật 3 chiều (Thực thể × Thuộc tính × Phạm vi)</span>
            <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-white"><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input value={fEntity} onChange={(e) => setFEntity(e.target.value)} placeholder="Mã thực thể (0POL-0001)" className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white font-mono" />
            <input value={fAttr} onChange={(e) => setFAttr(e.target.value)} placeholder="Thuộc tính (max_loc, status...)" className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white font-mono" />
            <input value={fScope} onChange={(e) => setFScope(e.target.value)} placeholder="Phạm vi (global, standard_file...)" className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white font-mono" />
            <select value={fMode} onChange={(e) => setFMode(e.target.value as 'SUPERSEDE' | 'FORK' | 'MERGE')} className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-200">
              <option value="SUPERSEDE">Đè cùng phạm vi (SUPERSEDE)</option>
              <option value="FORK">Tách nhánh song song (FORK)</option>
              <option value="MERGE">Gộp & thu hồi nhánh con (MERGE)</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input value={fValue} onChange={(e) => setFValue(e.target.value)} placeholder="Giá trị chính thức (vd: Tối đa 400 dòng/file)" className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" />
            <input value={fWhen} onChange={(e) => setFWhen(e.target.value)} placeholder="Điều kiện áp dụng (applies_when, tùy chọn)" className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" />
          </div>
          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
              <input type="checkbox" checked={fPin} onChange={(e) => setFPin(e.target.checked)} className="rounded border-slate-600" />
              Ghim cứng Chủ quyền (chặn AI tự đè)
            </label>
            <button
              disabled={submitting || !fEntity.trim() || !fValue.trim()}
              onClick={() => void handlePropose({
                canonical_entity: fEntity.trim(),
                attribute_key: fAttr.trim() || 'status',
                scope_key: fScope.trim() || 'global',
                value_summary: fValue.trim(),
                applies_when: fWhen.trim(),
                action_hint: fMode,
                pinned_by_sovereign: fPin,
                force_sovereign: true,
                commitment_level: 'DECIDED',
                authority_tier: 1,
                actor_id: 'RON_USER',
              })}
              className="rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 px-3.5 py-1.5 font-bold text-slate-950"
            >
              Lưu vào Từ điển
            </button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-900/90 text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-800">
            <tr>
              <th className="px-3 py-2.5">Thực thể (Entity)</th>
              <th className="px-3 py-2.5">Thuộc tính × Phạm vi</th>
              <th className="px-3 py-2.5">Giá trị chính thức</th>
              <th className="px-3 py-2.5">Đối chiếu thực tế</th>
              <th className="px-3 py-2.5">Trạng thái</th>
              <th className="px-3 py-2.5 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {loading && <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-400">Đang tải Từ điển 3 chiều...</td></tr>}
            {!loading && visible.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-slate-500">Không có mục từ phù hợp bộ lọc.</td></tr>}
            {!loading && visible.map((it) => {
              const tb = entityTypeBadge(it.entity_type_code || 'GEN');
              const sb = SYNC_BADGE[it.sync_status] || SYNC_BADGE.CHAT_ONLY;
              const lb = LIFE_BADGE[it.lifecycle_status] || LIFE_BADGE.ACTIVE;
              return (
                <tr key={it.entry_id} className="hover:bg-slate-900/60">
                  <td className="px-3 py-2.5 align-top">
                    <div className="flex items-center gap-1.5">
                      <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold ${tb.cls}`}>{tb.code}</span>
                      <span className="font-mono font-semibold text-white">{it.canonical_entity}</span>
                      {it.pinned_by_sovereign === 1 && <span title="Đã ghim cứng Chủ quyền"><Lock className="h-3 w-3 text-amber-400" /></span>}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400 truncate max-w-[230px]">{it.entity_name || it.canonical_entity}</div>
                  </td>
                  <td className="px-3 py-2.5 align-top font-mono">
                    <div className="text-sky-300">{it.attribute_key}</div>
                    <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
                      <GitBranch className="h-2.5 w-2.5 text-violet-400" /> {it.scope_key}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <div className="font-medium text-slate-100">{it.value_summary}</div>
                    {it.applies_when && <div className="mt-0.5 text-[11px] text-slate-400">Áp dụng: {it.applies_when}</div>}
                    <div className="mt-0.5 text-[10px] text-slate-500">v{it.version_no} · {it.commitment_level}</div>
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${sb.cls}`}>
                      {it.sync_status === 'DRIFTED' ? <AlertTriangle className="h-3 w-3" /> : it.sync_status === 'SYNCED' ? <CheckCircle2 className="h-3 w-3" /> : null}
                      {sb.label}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 align-top">
                    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${lb.cls}`}>
                      {it.lifecycle_status === 'CONFLICT' && <ShieldAlert className="h-3 w-3" />}
                      {lb.label}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 align-top text-right whitespace-nowrap space-x-1">
                    {it.lifecycle_status === 'ACTIVE' && (
                      <>
                        <button onClick={() => openPrefill(it, 'SUPERSEDE')} className="rounded border border-slate-700 hover:border-orange-500/60 px-2 py-0.5 text-[11px] text-slate-300 hover:text-orange-200">Đè</button>
                        <button onClick={() => openPrefill(it, 'FORK')} className="rounded border border-slate-700 hover:border-violet-500/60 px-2 py-0.5 text-[11px] text-slate-300 hover:text-violet-200">Tách nhánh</button>
                        {it.pinned_by_sovereign === 0 && (
                          <button disabled={submitting} onClick={() => void handlePropose({ canonical_entity: it.canonical_entity, attribute_key: it.attribute_key, scope_key: it.scope_key, value_summary: it.value_summary, pinned_by_sovereign: true, authority_tier: 1, actor_id: 'RON_USER' }, `Đã ghim cứng ${it.canonical_entity}`)} className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-200 hover:bg-amber-500/20">Ghim</button>
                        )}
                      </>
                    )}
                    {it.lifecycle_status === 'CONFLICT' && (
                      <>
                        <button disabled={submitting} onClick={() => void handleDecide(it.entry_id, 'SUPERSEDE')} className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] text-emerald-200">Chốt Đè</button>
                        <button disabled={submitting} onClick={() => void handleDecide(it.entry_id, 'FORK')} className="rounded border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-[11px] text-violet-200">Tách nhánh</button>
                        <button disabled={submitting} onClick={() => void handleDecide(it.entry_id, 'REJECT')} className="rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[11px] text-rose-200">Bỏ</button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
