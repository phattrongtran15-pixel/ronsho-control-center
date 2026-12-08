import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Columns3, Compass, FileText, Lock, Pin, Sparkles, X } from 'lucide-react';
import { resolveInspectorDetail } from '../../data/adapter';
import { useControlCenter } from '../../state/ControlCenterContext';
import { useSteward } from '../../state/StewardContext';
import { useI18n } from '../../i18n/I18nContext';
import { StatusIndicator } from '../ui/Primitives';

export const InspectorPanel: React.FC = () => {
  const { bi } = useI18n();
  const {
    snapshot,
    selection,
    inspectorOpen,
    inspectorWidth,
    setInspectorOpen,
    setInspectorWidth,
    navigate,
    selectEntity,
  } = useControlCenter();
  const { openWithPrompt, pinContext } = useSteward();

  const [isDockedViewport, setIsDockedViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1680 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 1680px)');
    const onChange = (e: MediaQueryListEvent) => setIsDockedViewport(e.matches);
    setIsDockedViewport(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  if (!inspectorOpen) return null;

  const detail = resolveInspectorDetail(snapshot, selection);

  const cycleWidth = () => {
    if (inspectorWidth < 340) setInspectorWidth(360);
    else if (inspectorWidth < 420) setInspectorWidth(440);
    else setInspectorWidth(304);
  };

  const body = (
    <div className="flex flex-col h-full min-w-0 overflow-x-hidden bg-[var(--bg-surface)] text-[var(--text-primary)]">
      {/* Header */}
      <div className="h-12 px-4 flex items-center justify-between border-b border-[var(--border-hairline)] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
          <span className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
            {bi('Chi tiết & Đối chiếu', 'Context Inspector')}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {isDockedViewport && (
            <button
              type="button"
              onClick={cycleWidth}
              title={bi('Đổi chiều rộng bảng Chi tiết', 'Cycle Inspector width')}
              aria-label={bi('Đổi chiều rộng bảng Chi tiết', 'Cycle Inspector width')}
              className="inline-flex p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Columns3 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setInspectorOpen(false)}
            aria-label={bi('Đóng bảng Chi tiết', 'Close Inspector')}
            className="w-9 h-9 inline-flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-5 text-[13.5px] min-w-0">
        {!detail ? (
          <div className="py-10 text-center space-y-3">
            <FileText className="w-8 h-8 text-[var(--text-muted)] mx-auto" aria-hidden="true" />
            <div className="text-[15px] font-bold text-[var(--text-primary)]">
              {bi('Chưa chọn đối tượng', 'No entity selected')}
            </div>
            <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
              {bi(
                'Nhấn vào bất kỳ Work, Quyết định, Phiên AI, Core Block, Lỗ hổng, Tài sản hoặc Quy trình OW nào để truy xuất Kỳ vọng vs Thực tế và liên kết xuyên phân khu.',
                'Click any Work, Decision, AI Session, Core Block, Gap, Asset, or Operational Workflow to inspect provenance, Expected vs Actual, and cross-module links.'
              )}
            </p>
            <button
              type="button"
              onClick={() => selectEntity({ type: 'WORK', id: snapshot.works[0].id }, true)}
              className="h-9 px-4 text-[13px] font-semibold border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] transition-colors cursor-pointer"
            >
              {bi('Xem mẫu:', 'Inspect sample:')} <span className="font-mono-tech text-[12px]">{snapshot.works[0].id}</span>
            </button>
          </div>
        ) : (
          <>
            {/* Identity & Status */}
            <div className="space-y-2 pb-4 border-b border-[var(--border-hairline)] min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap min-w-0">
                <span className="font-mono-tech text-[12px] text-[var(--accent-kicker)] font-bold break-all">
                  {detail.entityType} · {detail.id}
                </span>
                <StatusIndicator label={detail.statusLabel} level={detail.statusLevel} />
              </div>
              <h3 className="font-display text-[17px] font-bold text-[var(--text-primary)] leading-snug break-words">
                {detail.title}
              </h3>
              <p className="font-mono-tech text-[12px] text-[var(--text-muted)] break-words [overflow-wrap:anywhere]">{detail.subtitle}</p>
              <p className="text-[13.5px] text-[var(--text-secondary)] leading-relaxed pt-1 break-words [overflow-wrap:anywhere]">{detail.summary}</p>
            </div>

            {/* Expected vs Actual */}
            <div className="space-y-2.5 min-w-0">
              <h4 className="text-[13px] font-semibold text-[var(--text-muted)]">
                {bi('Kỳ vọng vs Thực tế', 'Expected vs Actual')}
              </h4>
              <div className="grid grid-cols-1 gap-2 min-w-0">
                <div className="p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] min-w-0 overflow-hidden">
                  <div className="text-[12.5px] font-semibold text-[var(--data-emerald)] mb-1">
                    {bi('Kỳ vọng (Expected)', 'Expected')}
                  </div>
                  <p className="text-[13px] text-[var(--text-primary)] leading-relaxed break-words [overflow-wrap:anywhere]">{detail.expected}</p>
                </div>
                <div className="p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] min-w-0 overflow-hidden">
                  <div className="text-[12.5px] font-semibold text-[var(--accent-kicker)] mb-1">
                    {bi('Thực tế (Actual)', 'Actual')}
                  </div>
                  <p className="text-[13px] text-[var(--text-primary)] leading-relaxed break-words [overflow-wrap:anywhere]">{detail.actual}</p>
                </div>
              </div>
            </div>

            {/* Metadata */}
            <dl className="space-y-3 text-[13px] min-w-0">
              <div className="min-w-0">
                <dt className="text-[12.5px] font-semibold text-[var(--text-muted)]">
                  {bi('Chủ sở hữu / Tác nhân', 'Owner / Actor')}
                </dt>
                <dd className="text-[var(--text-primary)] font-medium mt-0.5 break-words [overflow-wrap:anywhere]">{detail.owner}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[12.5px] font-semibold text-[var(--text-muted)] flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" /> {bi('Thẩm quyền', 'Authority')}
                </dt>
                <dd className="text-[var(--text-primary)] mt-0.5 break-words [overflow-wrap:anywhere]">{detail.authority}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[12.5px] font-semibold text-[var(--text-muted)]">
                  {bi('Điểm nghẽn / Rủi ro', 'Blocker / Risk')}
                </dt>
                <dd className="text-[var(--text-primary)] mt-0.5 break-words [overflow-wrap:anywhere]">{detail.blocker}</dd>
              </div>
              <div>
                <dt className="text-[12.5px] font-semibold text-[var(--text-muted)]">
                  {bi('Phụ thuộc', 'Dependencies')}
                </dt>
                <dd className="mt-1 flex flex-wrap gap-x-2 gap-y-1 font-mono-tech text-[12px] text-[var(--text-secondary)]">
                  {detail.dependencies.map((dep, i) => (
                    <span key={`${dep}-${i}`}>
                      {dep}
                      {i < detail.dependencies.length - 1 ? ' ·' : ''}
                    </span>
                  ))}
                </dd>
              </div>
              <div>
                <dt className="text-[12.5px] font-semibold text-[var(--text-muted)]">
                  {bi('Bằng chứng & Đường dẫn', 'Evidence & paths')}
                </dt>
                <dd className="mt-1 space-y-1">
                  {detail.evidence.map((ev, idx) => (
                    <div
                      key={`${ev}-${idx}`}
                      className="font-mono-tech text-[12px] text-[var(--text-secondary)] break-all bg-[var(--bg-canvas)] px-2.5 py-1.5 border border-[var(--border-hairline)]"
                    >
                      {ev}
                    </div>
                  ))}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[12.5px] font-semibold text-[var(--text-muted)]">
                  {bi('Lịch sử / Mốc bàn giao', 'History / Checkpoint')}
                </dt>
                <dd className="text-[var(--text-secondary)] mt-0.5 leading-relaxed break-words [overflow-wrap:anywhere]">{detail.history}</dd>
              </div>
            </dl>

            {/* Next Action */}
            <div
              className="p-3.5 bg-[var(--bg-elevated)] border border-[var(--border-strong)] space-y-1.5 min-w-0 overflow-hidden"
              style={{ borderLeft: '3px solid var(--accent-primary)' }}
            >
              <div className="text-[12.5px] font-semibold text-[var(--accent-kicker)]">
                {bi('Hành động tiếp theo (Chỉ đọc)', 'Next action (Read-only guidance)')}
              </div>
              <p className="text-[13px] text-[var(--text-primary)] leading-relaxed break-words [overflow-wrap:anywhere]">{detail.nextAction}</p>
            </div>

            {/* Contextual RON-SHO Assistant Actions */}
            <div className="p-3 rounded-[var(--ui-radius-sm)] bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2">
              <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--accent-kicker)]">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{bi('Trợ lý AI ngữ cảnh (Đối tượng này)', 'Contextual AI Assistant')}</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    void openWithPrompt(
                      `Đối chiếu chi tiết Expected vs Actual, bằng chứng và rủi ro cho ${detail.entityType} ${detail.id} (${detail.title}).`,
                      'sidebar',
                      'REVIEW'
                    )
                  }
                  className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] text-[12px] text-[var(--text-primary)] text-left truncate cursor-pointer"
                >
                  {bi('Đối chiếu Expected vs Actual', 'Compare Expected vs Actual')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void openWithPrompt(
                      `Phân tích điểm nghẽn (Blocker) và đề xuất phương án gỡ bỏ an toàn cho ${detail.entityType} ${detail.id}: ${detail.blocker}`,
                      'sidebar',
                      'ANALYZE'
                    )
                  }
                  className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)] text-[12px] text-[var(--text-primary)] text-left truncate cursor-pointer"
                >
                  {bi('Phân tích Blocker & đề xuất gỡ', 'Analyze Blocker & Next Steps')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    pinContext({
                      kind: detail.entityType === 'WORK' ? 'WORK' : 'EVIDENCE',
                      refId: detail.id,
                      label: `${detail.entityType}: ${detail.title}`,
                      summary: `Expected: ${detail.expected} | Actual: ${detail.actual}`,
                      sourceState: snapshot.meta.dataMode === 'CONNECTED' ? 'LIVE' : 'DEMO',
                    })
                  }
                  className="h-8 px-2.5 rounded-[var(--ui-radius-xs)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Pin className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                  <span className="truncate">{bi('Ghim vào Context Basket AI', 'Pin to AI Context Basket')}</span>
                </button>
              </div>
            </div>

            {/* Cross-Module Navigation Links */}
            {detail.crossLinks.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)] min-w-0">
                <div className="text-[12.5px] font-semibold text-[var(--text-muted)]">
                  {bi('Liên kết xuyên phân khu (Giữ ngữ cảnh)', 'Cross-module links (Context preserved)')}
                </div>
                <div className="space-y-1.5">
                  {detail.crossLinks.map((link) => (
                    <button
                      key={`${link.moduleId}-${link.label}`}
                      type="button"
                      onClick={() => navigate(link.moduleId, link.selection ?? selection, true)}
                      className="w-full min-h-[40px] flex items-center justify-between gap-2 px-3 py-2 text-[13px] font-medium bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] hover:border-[var(--border-strong)] text-[var(--text-primary)] transition-colors text-left cursor-pointer"
                    >
                      <span className="truncate">{link.label}</span>
                      <ArrowUpRight className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Provenance Footer */}
            <div className="pt-3 border-t border-[var(--border-hairline)] text-[12.5px] text-[var(--text-muted)] break-words [overflow-wrap:anywhere]">
              {bi('Nguồn:', 'Source:')} <span className="font-mono-tech text-[12px]">{detail.provenance}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );

  if (isDockedViewport) {
    return (
      <aside
        aria-label={bi('Chi tiết & Đối chiếu', 'Context Inspector')}
        className="no-print shrink-0 border-l border-[var(--border-hairline)]"
        style={{ width: `${inspectorWidth}px` }}
      >
        <div className="sticky top-0 h-[calc(100vh-2.25rem)]">{body}</div>
      </aside>
    );
  }

  return (
    <div className="no-print fixed inset-x-0 bottom-0 top-[52px] md:top-12 z-40 flex flex-col justify-end md:flex-row md:justify-end">
      <div
        className="fixed inset-x-0 bottom-0 top-[52px] md:top-12 bg-black/65"
        onClick={() => setInspectorOpen(false)}
        aria-hidden="true"
      />
      <aside
        aria-label={bi('Chi tiết & Đối chiếu', 'Context Inspector')}
        className="relative z-10 w-full h-[84vh] md:h-full md:w-[400px] md:max-w-[92vw] border-t md:border-t-0 md:border-l border-[var(--border-strong)] shadow-2xl"
      >
        {body}
      </aside>
    </div>
  );
};
