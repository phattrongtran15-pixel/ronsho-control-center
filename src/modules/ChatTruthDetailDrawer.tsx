import React from 'react';
import { ArrowRight, Briefcase, GitBranch, Layers, Sparkles, X } from 'lucide-react';
import {
  dominoBadge,
  entityTypeBadge,
  fmtNum,
  formatDateAndAge,
  parseModelMeta,
  platformLabel,
} from './chatTruthHelpers';

export interface DetailPayload {
  ok: boolean;
  kind?: 'session' | 'event' | 'entity';
  session?: Record<string, unknown> | null;
  events?: Record<string, unknown>[];
  event?: Record<string, unknown> | null;
  blast_radius?: Record<string, unknown>[];
  entity?: Record<string, unknown> | null;
  timeline?: Record<string, unknown>[];
  error?: string;
}

interface Props {
  detail: DetailPayload | null;
  loading: boolean;
  onClose: () => void;
  onOpenEvent: (cevId: string) => void;
  onOpenEntity: (entityId: string) => void;
}

export const ChatTruthDetailDrawer: React.FC<Props> = ({
  detail,
  loading,
  onClose,
  onOpenEvent,
  onOpenEntity,
}) => {
  if (!detail && !loading) return null;

  const sess = detail?.session;
  const sessModel = sess ? parseModelMeta(String(sess.model_id || '')) : null;
  const sessDate = sess ? formatDateAndAge(String(sess.time_bucket_ict || '')) : null;
  const msgCount = Number(sess?.message_count || 0);
  const turns = msgCount > 0 ? Math.ceil(msgCount / 2) : 0;

  const ev = detail?.event;
  const ent = detail?.entity;

  return (
    <aside className="fixed top-0 right-0 z-40 flex h-full w-full max-w-[470px] flex-col border-l border-slate-700/90 bg-[#0e1117]/95 text-xs text-slate-200 shadow-2xl backdrop-blur-md">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-4 py-3.5">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-wider text-orange-300">
            {detail?.kind === 'session'
              ? 'Cột chi tiết · Phiên chat'
              : detail?.kind === 'entity'
                ? 'Cột chi tiết · Hiện trạng & Tiến hóa Đối tượng'
                : 'Cột chi tiết · Thẻ Sự thật & Domino'}
          </div>
          <h2 className="mt-1 truncate text-sm font-bold text-white">
            {loading
              ? 'Đang tải...'
              : detail?.kind === 'session'
                ? String(sess?.title || sess?.conv_id || '')
                : detail?.kind === 'entity'
                  ? `${String(ent?.canonical_entity || '')}${ent?.entity_name ? ` · ${String(ent.entity_name)}` : ''}`
                  : `${String(ev?.canonical_entity || '')} · ${String(ev?.cev_id || '')}`}
          </h2>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg border border-slate-700 p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          title="Đóng cột chi tiết"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading ? (
          <div className="py-12 text-center text-slate-400">Đang truy xuất chi tiết...</div>
        ) : detail?.error ? (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-rose-200">
            Lỗi: {detail.error}
          </div>
        ) : detail?.kind === 'session' && sess ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="text-[10px] text-slate-400">Ngày trao đổi · Cách đây</div>
                <div className="mt-0.5 font-mono text-white">{sessDate?.dateStr}</div>
                <div className="text-[10px] text-sky-300">{sessDate?.ageStr}</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="text-[10px] text-slate-400">Tin nhắn / Lượt qua lại</div>
                <div className="mt-0.5 font-mono text-white">{fmtNum(msgCount)} tin</div>
                <div className="text-[10px] text-slate-400">{fmtNum(turns)} lượt luân phiên</div>
              </div>
              <div className="col-span-2 rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="text-[10px] text-slate-400">Nền tảng · Model &amp; Suy luận</div>
                <div className="mt-0.5 text-white">
                  {platformLabel(String(sess.platform || ''))} ·{' '}
                  <span className="font-mono text-emerald-300">{sessModel?.name}</span>
                  {sessModel?.reasoning ? ` (${sessModel.reasoning})` : ''}
                </div>
              </div>
            </div>

            {Boolean(sess.work_id) && (
              <div className="rounded-lg border border-violet-500/35 bg-violet-500/10 p-2.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-violet-300">
                  <Briefcase className="h-3 w-3" /> Liên kết SYS-02 Work Control
                </div>
                <div className="mt-1 font-mono text-[11px] text-white">{String(sess.work_id)}</div>
                <div className="mt-0.5 text-[11px] text-slate-300">{String(sess.work_title || '')}</div>
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center gap-1.5 font-semibold text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-orange-400" />
                Thẻ sự kiện rút ra từ phiên này ({detail.events?.length ?? 0})
              </div>
              {(detail.events ?? []).length === 0 ? (
                <div className="rounded-lg border border-slate-800 bg-slate-900/40 p-3 text-slate-500">
                  Phiên chat này chưa tạo thẻ thay đổi trạng thái nào.
                </div>
              ) : (
                <div className="space-y-2">
                  {(detail.events ?? []).map((item) => (
                    <div
                      key={String(item.cev_id)}
                      onClick={() => onOpenEvent(String(item.cev_id))}
                      className="cursor-pointer rounded-lg border border-slate-800 bg-slate-900/60 p-2.5 hover:border-orange-500/45"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-bold text-sky-300">{String(item.canonical_entity)}</span>
                        <span className="text-[10px] text-slate-400">
                          {String(item.truth_status) === 'CURRENT_TRUTH' ? 'Đang hiệu lực' : 'Đã bị thay thế'}
                        </span>
                      </div>
                      <div className="mt-1 text-slate-200">
                        <strong>{String(item.actor_id)}</strong> → {String(item.action_verb)} →{' '}
                        <span className="font-mono text-emerald-300">{String(item.post_state)}</span>
                      </div>
                      {Boolean(item.evidence_quote) && (
                        <div className="mt-1 line-clamp-2 text-[11px] italic text-slate-400">
                          “{String(item.evidence_quote)}”
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : detail?.kind === 'entity' && ent ? (
          <>
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-bold text-white">{String(ent.canonical_entity)}</span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200">
                  Hội tụ ×{fmtNum(ent.convergence_score)}
                </span>
              </div>
              <div className="text-xs font-semibold text-white">{String(ent.entity_name || '')}</div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${entityTypeBadge(String(ent.entity_type_code || 'GEN')).cls}`}>
                  {String(ent.entity_type_code || 'GEN')} · {String(ent.entity_type || 'Hệ thống')}
                </span>
                {Boolean(ent.entity_zone) && <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">{String(ent.entity_zone)}</span>}
                {Boolean(ent.asset_id) && <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">{String(ent.asset_id)}</span>}
              </div>
              <div className="text-slate-300">
                Trạng thái hiện tại:{' '}
                <strong className="font-mono text-emerald-300">{String(ent.current_state)}</strong>
              </div>
              <div className="text-[11px] text-slate-400">
                Bí danh gốc: {(ent.raw_aliases as string[] | undefined)?.join(', ') || '—'} ·{' '}
                {fmtNum(ent.total_cards)} thẻ ({fmtNum(ent.superseded_count)} bản cũ)
              </div>
              {Boolean(ent.work_id) && (
                <div className="mt-1 rounded border border-violet-500/30 bg-violet-500/10 px-2 py-1 text-[11px] text-violet-200">
                  <span className="font-mono">{String(ent.work_id)}</span> — {String(ent.work_title || '')}
                </div>
              )}
            </div>

            {((ent.connected_entities as string[] | undefined) ?? []).length > 0 && (
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-300">
                  <GitBranch className="h-3.5 w-3.5 text-violet-400" />
                  Đối tượng tương tác Domino / Cánh bướm
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {((ent.connected_entities as string[]) ?? []).map((peer) => (
                    <button
                      key={peer}
                      onClick={() => onOpenEntity(peer)}
                      className="rounded-md border border-violet-500/35 bg-violet-500/10 px-2 py-1 font-mono text-[11px] text-violet-200 hover:bg-violet-500/20"
                    >
                      {peer}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center gap-1.5 font-semibold text-slate-300">
                <Layers className="h-3.5 w-3.5 text-orange-400" />
                Chuỗi tiến hóa trạng thái ({detail.timeline?.length ?? 0} thẻ)
              </div>
              <div className="space-y-2">
                {(detail.timeline ?? []).map((c) => {
                  const active = String(c.truth_status) === 'CURRENT_TRUTH';
                  return (
                    <div
                      key={String(c.cev_id)}
                      onClick={() => onOpenEvent(String(c.cev_id))}
                      className={`cursor-pointer rounded-lg border p-2.5 transition ${
                        active
                          ? 'border-emerald-500/45 bg-emerald-500/10'
                          : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] text-slate-400">
                          {String(c.valid_at_ict || '').slice(0, 16).replace('T', ' ')}
                        </span>
                        <span className={`text-[10px] font-semibold ${active ? 'text-emerald-300' : 'text-slate-500'}`}>
                          {active ? '● Đang hiệu lực' : 'Đã bị thay thế'}
                        </span>
                      </div>
                      <div className="mt-1 text-slate-200">
                        <strong>{String(c.actor_id)}</strong> → {String(c.action_verb)} →{' '}
                        <span className="font-mono text-emerald-300">{String(c.post_state)}</span>
                      </div>
                      <div className="mt-1 line-clamp-2 text-[11px] italic text-slate-400">
                        “{String(c.evidence_quote || '—')}”
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        ) : detail?.kind === 'event' && ev ? (
          <>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={() => onOpenEntity(String(ev.canonical_entity))}
                  className="font-mono text-sm font-bold text-sky-300 hover:underline"
                >
                  {String(ev.canonical_entity)}
                </button>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                  Hội tụ ×{fmtNum(ev.convergence_score)}
                </span>
              </div>
              <div className="text-slate-200">
                <strong>{String(ev.actor_id)}</strong> → <span className="text-orange-300">{String(ev.action_verb)}</span> →{' '}
                <strong className="font-mono text-emerald-300">{String(ev.post_state)}</strong>
              </div>
              <div className="text-[11px] text-slate-400">
                Phiên nguồn: <span className="text-slate-200">{String(ev.source_title || '—')}</span>
              </div>
              {Boolean(ev.superseded_by) && (
                <button
                  onClick={() => onOpenEvent(String(ev.superseded_by))}
                  className="inline-flex items-center gap-1 rounded-md border border-orange-500/40 bg-orange-500/10 px-2.5 py-1 text-[11px] font-semibold text-orange-200 hover:bg-orange-500/20"
                >
                  Nhảy tới bản mới thay thế ({String(ev.superseded_by)}) <ArrowRight className="h-3 w-3" />
                </button>
              )}
              {Boolean(ev.evidence_quote) && (
                <div className="rounded bg-slate-950/80 p-2 text-[11px] italic text-slate-300">
                  “{String(ev.evidence_quote)}”
                </div>
              )}
            </div>

            {Boolean(ev.work_id) && (
              <div className="rounded-lg border border-violet-500/35 bg-violet-500/10 p-2.5">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-violet-300">
                  <Briefcase className="h-3 w-3" /> SYS-02 Work ID phụ trách
                </div>
                <div className="mt-1 font-mono text-[11px] text-white">{String(ev.work_id)}</div>
                <div className="mt-0.5 text-[11px] text-slate-300">{String(ev.work_title || '')}</div>
              </div>
            )}

            <div>
              <div className="mb-2 font-semibold text-slate-300">
                Tương tác Domino / Cánh bướm ({(ev.interactions as unknown[] | undefined)?.length ?? 0})
              </div>
              {((ev.interactions as Record<string, unknown>[] | undefined) ?? []).length === 0 ? (
                <div className="rounded-lg border border-slate-800 bg-slate-900/40 p-3 text-slate-500">
                  Chưa có cạnh tương tác Domino nào gắn với thẻ này.
                </div>
              ) : (
                <div className="space-y-2">
                  {((ev.interactions as Record<string, unknown>[]) ?? []).map((it, i) => {
                    const b = dominoBadge(String(it.domino_type || 'CONSISTENT'));
                    return (
                      <div
                        key={i}
                        onClick={() => onOpenEvent(String(it.peer_cev_id))}
                        className="cursor-pointer rounded-lg border border-slate-800 bg-slate-900/50 p-2.5 hover:border-orange-500/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${b.cls}`}>
                            {b.label}
                          </span>
                          <span className="font-mono text-[10px] text-sky-300">{String(it.peer_entity)}</span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                          <span>Trạng thái liên quan: <strong className="text-slate-200">{String(it.peer_state)}</strong></span>
                          <span className="text-orange-200">{String(it.winner_label)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        ) : null}
      </div>
    </aside>
  );
};
