import React from 'react';
import {
  type SubTab,
  dominoBadge,
  entityTypeBadge,
  fmtNum,
  formatDateAndAge,
  parseModelMeta,
  platformLabel,
} from './chatTruthHelpers';

function summarizeDiff(oldJson: unknown, newJson: unknown): string {
  try {
    const o = JSON.parse(String(oldJson || '{}')) as Record<string, unknown>;
    const n = JSON.parse(String(newJson || '{}')) as Record<string, unknown>;
    const diffs: string[] = [];
    for (const k of Object.keys(n)) {
      if (JSON.stringify(o[k]) !== JSON.stringify(n[k])) {
        diffs.push(`${k}: ${String(o[k] ?? 'trống')} → ${String(n[k] ?? 'trống')}`);
      }
    }
    return diffs.length ? diffs.join(' · ') : 'Cập nhật metadata';
  } catch {
    return String(newJson || '—');
  }
}

interface Props {
  tab: SubTab;
  streamView: 'table' | 'cards' | 'graph';
  items: Record<string, unknown>[];
  onOpenDetail: (kind: 'session' | 'event' | 'entity', id: string) => void;
}

export const ChatTruthTables: React.FC<Props> = ({ tab, streamView, items, onOpenDetail }) => {
  if (tab === 'sessions') {
    return (
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
            <th className="py-2 pr-3">Tiêu đề phiên chat</th>
            <th className="py-2 px-2 whitespace-nowrap">Ngày trao đổi</th>
            <th className="py-2 px-2 whitespace-nowrap">Cách đây</th>
            <th className="py-2 px-2 whitespace-nowrap">Tin / Lượt</th>
            <th className="py-2 px-2 whitespace-nowrap">Nền tảng</th>
            <th className="py-2 px-2 whitespace-nowrap">Model &amp; Suy luận</th>
            <th className="py-2 px-2 whitespace-nowrap">Work ID (SYS-02)</th>
            <th className="py-2 px-2 text-right">Token</th>
            <th className="py-2 px-2 text-right whitespace-nowrap">% Ngữ cảnh</th>
            <th className="py-2 pl-2 text-right">SK / XĐ</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/70">
          {items.map((r) => {
            const pct = Number(r.context_window_pct || 0);
            const { dateStr, ageStr } = formatDateAndAge(String(r.time_bucket_ict || ''));
            const msgCount = Number(r.message_count || 0);
            const turns = msgCount > 0 ? Math.ceil(msgCount / 2) : 0;
            const m = parseModelMeta(String(r.model_id || ''));
            const pctCls = !m.known ? 'text-slate-300' : pct >= 100 ? 'text-rose-400 font-bold' : pct >= 50 ? 'text-amber-400 font-semibold' : 'text-emerald-400';
            return (
              <tr key={String(r.conv_id)} onClick={() => onOpenDetail('session', String(r.conv_id))} className="cursor-pointer hover:bg-slate-800/50 transition">
                <td className="py-2.5 pr-3 max-w-xs"><div className="font-medium text-slate-100 line-clamp-2">{String(r.title || '(Không tiêu đề)')}</div></td>
                <td className="py-2.5 px-2 font-mono text-[11px] text-slate-300 whitespace-nowrap">{dateStr}</td>
                <td className="py-2.5 px-2 whitespace-nowrap"><span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[11px] text-sky-300">{ageStr}</span></td>
                <td className="py-2.5 px-2 whitespace-nowrap">
                  <div className="font-mono text-slate-100">{fmtNum(msgCount)} tin</div>
                  <div className="text-[10px] text-slate-400">{fmtNum(turns)} lượt qua lại</div>
                </td>
                <td className="py-2.5 px-2 whitespace-nowrap"><span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-200">{platformLabel(String(r.platform || ''))}</span></td>
                <td className="py-2.5 px-2 whitespace-nowrap">
                  {m.known ? (
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] text-emerald-300">{m.name}</span>
                      {m.reasoning && <span className="rounded border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-violet-200">{m.reasoning}</span>}
                    </div>
                  ) : <span className="italic text-[11px] text-slate-500">{m.name}</span>}
                </td>
                <td className="py-2.5 px-2 whitespace-nowrap">
                  {r.work_id ? <span className="rounded border border-violet-500/35 bg-violet-500/10 px-1.5 py-0.5 font-mono text-[10px] text-violet-200" title={String(r.work_title || '')}>{String(r.work_id).slice(0, 14)}…</span> : <span className="text-slate-600">—</span>}
                </td>
                <td className="py-2.5 px-2 text-right font-mono text-slate-200 whitespace-nowrap">{fmtNum(r.token_count)}</td>
                <td className="py-2.5 px-2 text-right whitespace-nowrap">
                  <div className={`font-mono ${pctCls}`}>{m.known ? `${pct.toFixed(2)}%` : `~${pct.toFixed(2)}%`}</div>
                  <div className="text-[10px] text-slate-500">{m.known ? `Cửa sổ ${fmtNum(r.context_window_max)}` : 'Ước lượng'}</div>
                </td>
                <td className="py-2.5 pl-2 text-right font-mono whitespace-nowrap">
                  <span className="text-slate-300">{fmtNum(r.total_events)}</span> / <span className={Number(r.conflict_edges || 0) > 0 ? 'text-rose-400 font-bold' : 'text-slate-500'}>{fmtNum(r.conflict_edges)}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }

  if (tab === 'truth') {
    return (
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
            <th className="py-2 pr-2">Định danh &amp; Tên hiển thị</th>
            <th className="py-2 px-2">Phân loại (Type)</th>
            <th className="py-2 px-2">Trạng thái hiện tại</th>
            <th className="py-2 px-2 text-center">Hội tụ lưới</th>
            <th className="py-2 px-2">Work ID (SYS-02) &amp; AI</th>
            <th className="py-2 px-2">Cập nhật gần nhất</th>
            <th className="py-2 px-2">Tương tác Domino</th>
            <th className="py-2 pl-2 text-right">Lịch sử</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/70">
          {items.map((r) => {
            const { dateStr, ageStr } = formatDateAndAge(String(r.valid_at_ict || '').slice(0, 13));
            const peers = (r.connected_entities as string[] | undefined) ?? [];
            return (
              <tr key={String(r.canonical_entity)} onClick={() => onOpenDetail('entity', String(r.canonical_entity))} className="cursor-pointer hover:bg-slate-800/50 transition">
                <td className="py-2.5 pr-2">
                  <div className="flex items-center gap-1.5">
                    <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-sky-300">{String(r.canonical_entity)}</span>
                    <span className={`rounded border px-1 py-0.5 font-mono text-[9px] font-semibold ${entityTypeBadge(String(r.entity_type_code || 'GEN')).cls}`}>{String(r.entity_type_code || 'GEN')}</span>
                  </div>
                  <div className="truncate text-[11px] font-medium text-slate-200">{String(r.entity_name || '')}</div>
                </div>
                    <span className="text-[10px] text-slate-500">({((r.raw_aliases as string[]) ?? []).slice(0, 2).join(', ')})</span>
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-white">{String(r.entity_name || r.canonical_entity)}</div>
                </td>
                <td className="py-2.5 px-2 whitespace-nowrap">
                  {(() => {
                    const tb = entityTypeBadge(String(r.entity_type_code || 'GEN'));
                    return (
                      <div>
                        <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold ${tb.cls}`}>
                          <span className="font-mono">{tb.code}</span> · {String(r.entity_type || 'Hệ thống')}
                        </span>
                        {Boolean(r.entity_zone) && <div className="mt-0.5 font-mono text-[10px] text-slate-500">{String(r.entity_zone)}</div>}
                      </div>
                    );
                  })()}
                </td>
                <td className="py-2.5 px-2 whitespace-nowrap">
                  <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-300">{String(r.current_state)}</span>
                </td>
                <td className="py-2.5 px-2 text-center whitespace-nowrap">
                  <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-200">×{fmtNum(r.convergence_score)}</span>
                </td>
                <td className="py-2.5 px-2">
                  {r.work_id ? (
                    <div>
                      <div className="font-mono text-[11px] text-violet-300">{String(r.work_id).slice(0, 16)}…</div>
                      <div className="max-w-[220px] truncate text-[10px] text-slate-400">{String(r.work_title || '')}</div>
                    </div>
                  ) : <span className="text-[11px] text-slate-500">{String(r.actor_id)}</span>}
                </td>
                <td className="py-2.5 px-2 whitespace-nowrap">
                  <div className="font-mono text-[11px] text-slate-300">{dateStr}</div>
                  <div className="text-[10px] text-sky-300">{ageStr}</div>
                </td>
                <td className="py-2.5 px-2">
                  <div className="flex flex-wrap gap-1">
                    {peers.length ? peers.slice(0, 4).map((p) => (
                      <span key={p} className="rounded border border-violet-500/30 bg-violet-500/10 px-1.5 py-0.5 font-mono text-[10px] text-violet-200">{p}</span>
                    )) : <span className="text-slate-600">—</span>}
                  </div>
                </td>
                <td className="py-2.5 pl-2 text-right font-mono text-slate-300 whitespace-nowrap">
                  {fmtNum(r.total_cards)} thẻ <span className="text-slate-500">({fmtNum(r.superseded_count)} cũ)</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }

  if (tab === 'stream' && streamView === 'cards') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {items.map((r) => {
          const active = String(r.truth_status) === 'CURRENT_TRUTH';
          const ints = (r.interactions as Record<string, unknown>[] | undefined) ?? [];
          return (
            <div
              key={String(r.cev_id)}
              onClick={() => onOpenDetail('event', String(r.cev_id))}
              className={`cursor-pointer rounded-xl border p-3.5 transition space-y-2 ${
                active ? 'border-emerald-500/40 bg-emerald-500/5 hover:border-emerald-400/70' : 'border-slate-800 bg-slate-900/50 hover:border-orange-500/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-sky-300">{String(r.canonical_entity)}</span>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">×{fmtNum(r.convergence_score)}</span>
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${active ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300' : 'border-slate-700 bg-slate-800 text-slate-400'}`}>
                    {active ? 'Hiệu lực' : 'Bản cũ'}
                  </span>
                </div>
              </div>
              <div className="text-xs text-slate-200">
                <strong>{String(r.actor_id)}</strong> → <span className="text-orange-300">{String(r.action_verb)}</span> →{' '}
                <strong className="font-mono text-emerald-300">{String(r.post_state)}</strong>
              </div>
              {Boolean(r.work_id) && <div className="font-mono text-[10px] text-violet-300">Work: {String(r.work_id).slice(0, 18)}…</div>}
              <div className="flex flex-wrap gap-1">
                {ints.slice(0, 3).map((it, idx) => {
                  const b = dominoBadge(String(it.domino_type || 'CONSISTENT'));
                  return <span key={idx} className={`rounded border px-1.5 py-0.5 text-[10px] ${b.cls}`}>{b.short} · {String(it.peer_entity)}</span>;
                })}
              </div>
              <div className="line-clamp-2 text-[11px] italic text-slate-400">“{String(r.evidence_quote || '—')}”</div>
            </div>
          );
        })}
      </div>
    );
  }

  if (tab === 'stream') {
    return (
      <table className="w-full text-left text-xs border-collapse">
        <thead>
          <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
            <th className="py-2 pr-2">Thời gian</th>
            <th className="py-2 px-2">Ai làm · Work ID</th>
            <th className="py-2 px-2">Đối tượng chuẩn</th>
            <th className="py-2 px-2">Hành động → Trạng thái sau</th>
            <th className="py-2 px-2">Hiệu lực</th>
            <th className="py-2 px-2">Tương tác Domino / Cánh bướm</th>
            <th className="py-2 pl-2">Bằng chứng</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800/70">
          {items.map((r) => {
            const active = String(r.truth_status) === 'CURRENT_TRUTH';
            const ints = (r.interactions as Record<string, unknown>[] | undefined) ?? [];
            return (
              <tr key={String(r.cev_id)} onClick={() => onOpenDetail('event', String(r.cev_id))} className="cursor-pointer hover:bg-slate-800/50 transition">
                <td className="py-2.5 pr-2 font-mono text-[11px] text-slate-400 whitespace-nowrap">{String(r.valid_at_ict || '').slice(0, 16).replace('T', ' ')}</td>
                <td className="py-2.5 px-2 whitespace-nowrap">
                  <div className="font-semibold text-white">{String(r.actor_id)}</div>
                  {Boolean(r.work_id) && <div className="font-mono text-[10px] text-violet-300">{String(r.work_id).slice(0, 14)}…</div>}
                </td>
                <td className="py-2.5 px-2">
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <button onClick={(e) => { e.stopPropagation(); onOpenDetail('entity', String(r.canonical_entity)); }} className="font-mono font-bold text-sky-300 hover:underline">
                      {String(r.canonical_entity)}
                    </button>
                    <span className={`rounded border px-1 py-0.5 font-mono text-[9px] font-semibold ${entityTypeBadge(String(r.entity_type_code || 'GEN')).cls}`}>{String(r.entity_type_code || 'GEN')}</span>
                  </div>
                  <div className="max-w-[200px] truncate text-[11px] text-slate-200">{String(r.entity_name || '')}</div>
                  <div className="text-[10px] text-slate-500">Hội tụ ×{fmtNum(r.convergence_score)}</div>
                </td>
                <td className="py-2.5 px-2 whitespace-nowrap">
                  <span className="text-orange-300">{String(r.action_verb)}</span> → <span className="font-mono text-emerald-300">{String(r.post_state)}</span>
                </td>
                <td className="py-2.5 px-2 whitespace-nowrap">
                  <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${active ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300' : 'border-slate-700 bg-slate-800 text-slate-400'}`}>
                    {active ? 'Đang hiệu lực' : 'Đã bị thay thế'}
                  </span>
                  {Boolean(r.superseded_by) && (
                    <button onClick={(e) => { e.stopPropagation(); onOpenDetail('event', String(r.superseded_by)); }} className="mt-1 block font-mono text-[10px] text-orange-300 hover:underline">
                      → {String(r.superseded_by)}
                    </button>
                  )}
                </td>
                <td className="py-2.5 px-2">
                  <div className="flex flex-wrap gap-1 max-w-[260px]">
                    {ints.length ? ints.slice(0, 3).map((it, idx) => {
                      const b = dominoBadge(String(it.domino_type || 'CONSISTENT'));
                      return <span key={idx} className={`rounded border px-1.5 py-0.5 text-[10px] ${b.cls}`}>{b.short} · {String(it.peer_entity)}</span>;
                    }) : <span className="text-slate-600">—</span>}
                  </div>
                </td>
                <td className="py-2.5 pl-2 max-w-xs text-[11px] text-slate-400 line-clamp-2">{String(r.evidence_quote || '—')}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }

  return (
    <table className="w-full text-left text-xs border-collapse">
      <thead>
        <tr className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
          <th className="py-2 pr-2">Thời điểm ghi</th>
          <th className="py-2 px-2">Hành động máy làm</th>
          <th className="py-2 px-2">Mã sự kiện</th>
          <th className="py-2 pl-2">Thay đổi (Trước → Sau)</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-800/70">
        {items.map((r) => {
          const kind = String(r.change_kind || '');
          const kindLabel = kind === 'SUPERSEDED' ? 'Vô hiệu hóa bản cũ' : kind === 'PROOF_INCREMENT' ? 'Cộng thêm bằng chứng' : kind;
          return (
            <tr key={String(r.audit_id)} onClick={() => onOpenDetail('event', String(r.cev_id))} className="cursor-pointer hover:bg-slate-800/50 transition">
              <td className="py-2.5 pr-2 font-mono text-[11px] text-slate-400 whitespace-nowrap">{String(r.changed_at_utc || '').slice(0, 19).replace('T', ' ')}</td>
              <td className="py-2.5 px-2 whitespace-nowrap">
                <span className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${kind === 'SUPERSEDED' ? 'border-rose-500/35 bg-rose-500/15 text-rose-300' : 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'}`}>
                  {kindLabel}
                </span>
              </td>
              <td className="py-2.5 px-2 font-mono text-orange-300 whitespace-nowrap">{String(r.cev_id)}</td>
              <td className="py-2.5 pl-2 font-mono text-[11px] text-slate-300">{summarizeDiff(r.old_values_json, r.new_values_json)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};
