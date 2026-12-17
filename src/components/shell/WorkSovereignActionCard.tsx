import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  PauseCircle,
  PlayCircle,
  Save,
  Trash2,
} from 'lucide-react';
import type { WorkItem } from '../../types/controlCenter';

interface Props {
  work: WorkItem;
  onChanged: () => void;
}

const QUADRANTS = [
  { id: 'Q1_LAM_NGAY', label: 'Q1 · Làm ngay', desc: 'Quan trọng & Cấp bách', imp: 'CAO', urg: 'KHAN' },
  { id: 'Q2_LEN_LICH', label: 'Q2 · Lên lịch', desc: 'Quan trọng · Chưa khẩn', imp: 'CAO', urg: 'TRONG_TUAN' },
  { id: 'Q3_AI_TU_XU', label: 'Q3 · AI tự xử', desc: 'Cấp bách · Tác vụ vận hành', imp: 'TRUNG_BINH', urg: 'KHAN' },
  { id: 'Q4_GON_DONG', label: 'Q4 · Gọn / Đóng', desc: 'Ưu tiên thấp / Đã xong', imp: 'THAP', urg: 'THUONG' },
];

const CATEGORIES = [
  { code: 'CORE_INFRA', label: 'Hạ tầng & Lõi hệ thống' },
  { code: 'REPORT_UI', label: 'Báo cáo & Giao diện' },
  { code: 'AUTOMATION', label: 'Tự động hóa & Điều phối' },
  { code: 'GOVERNANCE_QA', label: 'Kiểm định & An toàn' },
  { code: 'DATA_KNOWLEDGE', label: 'Dữ liệu & Tri thức' },
  { code: 'PRODUCT_BIZ', label: 'Sản phẩm & Dự án' },
  { code: 'OPS_MAINT', label: 'Vận hành hệ thống' },
];

export async function callWorkBridge(
  subPath: string,
  method: string,
  body?: unknown
): Promise<{ ok: boolean; data?: unknown; error?: string }> {
  for (const prefix of ['/api/aios-proxy', '/api/v2/aios-adapter']) {
    try {
      const isMut = method !== 'GET';
      const hdrs: Record<string, string> = { Accept: 'application/json', 'Content-Type': 'application/json' };
      if (isMut) { hdrs['X-RON-ACTOR-ID'] = 'RON_HUMAN_SOVEREIGN'; hdrs['X-RON-WORK-ID'] = 'WORK-RON-SOVEREIGN-CONSOLE'; hdrs['X-RON-SESSION-ID'] = 'RONSHO-CONTROL-CENTER-UI'; }
      const init: RequestInit = { method, headers: hdrs, credentials: 'same-origin', cache: 'no-store' };
      if (body !== undefined && method !== 'GET') {
        init.body = JSON.stringify(body);
      }
      const res = await fetch(`${prefix}${subPath}`, init);
      if (res.ok) {
        const j = (await res.json().catch(() => ({}))) as { ok?: boolean; data?: unknown; error?: string };
        if (j.ok !== false) return { ok: true, data: j.data };
      }
      if (res.status !== 404) {
        const j = (await res.json().catch(() => ({}))) as { detail?: string; error?: string };
        return { ok: false, error: j.detail || j.error || `HTTP ${res.status}` };
      }
    } catch {
      // try next prefix
    }
  }
  return { ok: false, error: 'Không kết nối được Bridge AIOS.db' };
}

export const WorkSovereignActionCard: React.FC<Props> = ({ work, onChanged }) => {
  const br = work.executiveBrief;
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{ target: string; label: string } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const [pTitle, setPTitle] = useState(br?.problemTitle || work.title);
  const [catCode, setCatCode] = useState(br?.categoryCode || 'OPS_MAINT');
  const [quad, setQuad] = useState(br?.quadrant || 'Q2_LEN_LICH');
  const [phenom, setPhenom] = useState(br?.phenomenon || work.mission || '');
  const [keyPt, setKeyPt] = useState(br?.keyPoint || work.blocker || '');

  useEffect(() => {
    setMsg(null);
    setNote('');
    setConfirmAction(null);
    setEditOpen(false);
    setPTitle(work.executiveBrief?.problemTitle || work.title);
    setCatCode(work.executiveBrief?.categoryCode || 'OPS_MAINT');
    setQuad(work.executiveBrief?.quadrant || 'Q2_LEN_LICH');
    setPhenom(work.executiveBrief?.phenomenon || work.mission || '');
    setKeyPt(work.executiveBrief?.keyPoint || work.blocker || '');
  }, [work.id, work.executiveBrief, work.title, work.mission, work.blocker]);

  const rawSt = (work.rawState || work.state || '').toUpperCase();
  const isAccepted = ['ACCEPTED', 'ACCEPTED_QUALIFIED', 'COMPLETED_ACCEPTED', 'RON_ACCEPTED'].includes(rawSt);

  const runStatus = async (target: string, label: string) => {
    setBusy(true);
    setConfirmAction(null);
    setMsg(null);
    const r = await callWorkBridge(`/works/${encodeURIComponent(work.id)}/status`, 'PATCH', {
      target_status: target,
      sovereign_confirmed: true,
      note: note.trim() || `Ron: ${label}`,
    });
    setBusy(false);
    if (r.ok) {
      setMsg({ ok: true, text: `Đã cập nhật: ${label} (${target}).` });
      onChanged();
    } else {
      setMsg({ ok: false, text: r.error || 'Lỗi ghi AIOS.db' });
    }
  };

  const saveBrief = async () => {
    setBusy(true);
    setMsg(null);
    const qObj = QUADRANTS.find((q) => q.id === quad) || QUADRANTS[1];
    const cObj = CATEGORIES.find((c) => c.code === catCode) || CATEGORIES[6];
    const r = await callWorkBridge(`/works/${encodeURIComponent(work.id)}/brief`, 'POST', {
      problemTitle: pTitle.trim() || work.title,
      categoryCode: cObj.code,
      categoryLabel: cObj.label,
      importance: qObj.imp,
      urgency: qObj.urg,
      quadrant: qObj.id,
      phenomenon: phenom.trim() || br?.phenomenon || work.mission,
      keyPoint: keyPt.trim() || br?.keyPoint || work.blocker || '',
      deliveredSummary: br?.deliveredSummary || work.actual,
      recommendedAction: br?.recommendedAction || work.nextAction,
      updatedBy: 'RON_HUMAN_SOVEREIGN',
    });
    setBusy(false);
    if (r.ok) {
      setMsg({ ok: true, text: 'Đã lưu định danh & phân loại Q1-Q4 vào AIOS.db.' });
      setEditOpen(false);
      onChanged();
    } else {
      setMsg({ ok: false, text: r.error || 'Lỗi lưu hồ sơ điều hành' });
    }
  };

  const activeQuad = QUADRANTS.find((q) => q.id === (br?.quadrant || quad)) || QUADRANTS[1];

  return (
    <div className="rounded-xl border border-[var(--accent-primary)]/35 bg-[var(--bg-surface)] p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2 min-w-0">
        <span className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
          Quyết định &amp; Điều hành (T4)
        </span>
        <button
          type="button"
          onClick={() => setEditOpen((v) => !v)}
          title="Sửa định danh vấn đề & phân loại ma trận Q1–Q4"
          className="h-6 px-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[10.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Edit3 className="w-3 h-3 shrink-0" />
          <span>{editOpen ? 'Đóng' : 'Sửa Q1–Q4'}</span>
        </button>
      </div>

      {/* Eisenhower Priority Matrix Strip */}
      <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]">
        <div className="min-w-0">
          <div className="font-semibold text-[var(--text-primary)] truncate">
            {br?.quadrantLabel || activeQuad.label}
          </div>
          <div className="text-[10.5px] text-[var(--text-muted)] truncate">
            {br?.quadrantDesc || activeQuad.desc}
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[10px] font-semibold text-[var(--text-secondary)] shrink-0">
          {br?.categoryLabel || 'Vận hành hệ thống'}
        </span>
      </div>

      {editOpen && (
        <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-2.5 space-y-2 text-[11.5px]">
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Đặt tên vấn đề chuẩn
            </label>
            <input
              type="text"
              value={pTitle}
              onChange={(e) => setPTitle(e.target.value)}
              className="w-full h-7 px-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11.5px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Lĩnh vực
              </label>
              <select
                value={catCode}
                onChange={(e) => setCatCode(e.target.value)}
                className="w-full h-7 px-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] text-[var(--text-primary)]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                Ma trận Q1–Q4
              </label>
              <select
                value={quad}
                onChange={(e) => setQuad(e.target.value)}
                className="w-full h-7 px-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] text-[var(--text-primary)]"
              >
                {QUADRANTS.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Khái quát hiện tượng
            </label>
            <textarea
              rows={2}
              value={phenom}
              onChange={(e) => setPhenom(e.target.value)}
              className="w-full px-2 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11.5px] text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              Điểm then chốt (Nút thắt)
            </label>
            <textarea
              rows={2}
              value={keyPt}
              onChange={(e) => setKeyPt(e.target.value)}
              className="w-full px-2 py-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11.5px] text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void saveBrief()}
            className="w-full h-8 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{busy ? 'Đang lưu...' : 'Lưu hồ sơ điều hành'}</span>
          </button>
        </div>
      )}

      <textarea
        rows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Ghi chú chỉ đạo của anh Ron (tùy chọn)..."
        className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-2 text-[11.5px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] resize-none"
      />

      {msg && (
        <div
          className={`rounded-lg px-2.5 py-2 text-[11.5px] border ${
            msg.ok
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
              : 'border-[var(--data-coral)]/45 bg-[var(--data-coral)]/10 text-[var(--data-coral)]'
          }`}
        >
          {msg.text}
        </div>
      )}

      {confirmAction ? (
        <div className="rounded-lg border border-amber-500/45 bg-amber-500/10 p-2.5 space-y-2">
          <div className="text-[11.5px] font-semibold text-amber-400">
            Xác nhận: {confirmAction.label}?
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void runStatus(confirmAction.target, confirmAction.label)}
              className="flex-1 h-8 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-semibold cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Đang ghi...' : 'Xác nhận ngay'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmAction(null)}
              className="h-8 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[12px] cursor-pointer"
            >
              Hủy
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-1.5">
          {!isAccepted && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void runStatus('ACCEPTED', 'Nghiệm thu chốt sổ')}
              className="w-full h-9 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Nghiệm thu chốt xong</span>
            </button>
          )}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void runStatus('IN_PROCESS', 'Mở chạy tiếp')}
              className="h-8 rounded-lg border border-sky-500/45 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20 text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <PlayCircle className="w-3.5 h-3.5" />
              <span>Chạy tiếp</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmAction({ target: 'HOLD', label: 'Tạm giữ để rà soát' })}
              className="h-8 rounded-lg border border-amber-500/45 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <PauseCircle className="w-3.5 h-3.5" />
              <span>Tạm giữ</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmAction({ target: 'CANCELLED', label: 'Đóng / Hủy hồ sơ' })}
              className="h-8 rounded-lg border border-[var(--data-coral)]/50 text-[var(--data-coral)] hover:bg-[var(--data-coral)]/15 text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Đóng/Hủy</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
