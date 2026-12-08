import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Info, ShieldCheck } from 'lucide-react';
import { useA2AProtocol } from '../../state/A2AProtocolContext';
import {
  LIFECYCLE_STAGES,
  computeTimelineBars,
  formatDurationMs,
} from '../../data/a2aProtocol';

const STAGE_BAR_COLORS: Record<1 | 2 | 3 | 4, string> = {
  1: 'var(--data-cyan)',
  2: 'var(--accent-primary)',
  3: 'var(--data-emerald)',
  4: 'var(--status-ok)',
};

export const TimelineTraceSection: React.FC = () => {
  const { dataset, activeTraceId, setActiveTraceId } = useA2AProtocol();

  const activeTrace = useMemo(
    () => dataset.traces.find((tr) => tr.run_id === activeTraceId) ?? dataset.traces[0],
    [activeTraceId, dataset.traces]
  );

  const bars = useMemo(() => (activeTrace ? computeTimelineBars(activeTrace) : []), [activeTrace]);
  const [selectedSpanId, setSelectedSpanId] = useState<string>(() => bars[0]?.span_id ?? '');

  useEffect(() => {
    if (bars.length > 0 && !bars.some((b) => b.span_id === selectedSpanId)) {
      setSelectedSpanId(bars[0].span_id);
    }
  }, [bars, selectedSpanId]);

  if (!activeTrace) return null;

  const selectedSpan = bars.find((b) => b.span_id === selectedSpanId) ?? bars[0];

  return (
    <section aria-label="Biểu đồ Trace Theo Dòng Thời Gian" className="space-y-4 min-w-0 max-w-full overflow-hidden">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pb-3 border-b border-[var(--border-hairline)] min-w-0 max-w-full overflow-hidden">
        <div className="space-y-1 min-w-0">
          <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
            03. Biểu đồ Trace Theo Dòng Thời Gian (Timeline Trace)
          </h2>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Trực quan hóa chuỗi gọi chéo giữa các AI (trần <span className="font-mono-tech font-bold text-[var(--text-primary)]">max_hop = {activeTrace.max_hop}</span>), thời lượng từng chặng và bấm vào từng thanh để đọc diễn giải tiếng Việt vận hành.
          </p>
        </div>

        {/* Trace Run Selector */}
        <div className="flex items-center gap-2 min-w-0 max-w-full overflow-hidden lg:shrink-0">
          <label htmlFor="trace-run-select" className="text-[12px] text-[var(--text-muted)] whitespace-nowrap shrink-0">
            Phiên chạy:
          </label>
          <select
            id="trace-run-select"
            data-testid="trace-run-select"
            value={activeTrace.run_id}
            onChange={(e) => setActiveTraceId(e.target.value)}
            className="w-full max-w-full min-w-0 truncate h-8 px-2.5 bg-[var(--bg-surface)] border border-[var(--border-strong)] font-mono-tech text-[12px] text-[var(--text-primary)]"
          >
            {dataset.traces.map((tr) => (
              <option key={tr.run_id} value={tr.run_id}>
                {tr.work_id} ({tr.used_hops}/{tr.max_hop} hops · {formatDurationMs(tr.total_duration_ms)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4-Stage Lifecycle Progress Bar: 1. LÀM → 2. XONG → 3. GP-07 → 4. CHỐT */}
      <div
        data-testid="lifecycle-4-stage-bar"
        className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12.5px]">
          <span className="font-semibold text-[var(--text-primary)]">
            Vòng đời nghiệm thu 4 nấc — {activeTrace.work_id}
          </span>
          <span className="font-mono-tech text-[12px] tabular-nums text-[var(--text-secondary)]">
            Hop sử dụng: {activeTrace.used_hops}/{activeTrace.max_hop} · Tổng thời lượng: {formatDurationMs(activeTrace.total_duration_ms)}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {LIFECYCLE_STAGES.map((st) => {
            const reached = activeTrace.current_stage >= st.stage;
            const isSelectedStage = selectedSpan?.stage === st.stage;
            return (
              <div
                key={st.stage}
                className={`p-3 border transition-colors ${
                  isSelectedStage
                    ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                    : reached
                      ? 'border-[var(--border-strong)] bg-[var(--bg-canvas)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] opacity-55'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono-tech text-[12.5px] font-bold ${
                      reached ? 'text-[var(--text-primary)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {st.labelVi}
                  </span>
                  {reached && <CheckCircle2 className="w-3.5 h-3.5 text-[var(--status-ok)] shrink-0" />}
                </div>
                <p className="text-[11.5px] text-[var(--text-secondary)] mt-1 leading-snug">
                  {st.detailVi}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Gantt Timeline + Selected Hop Vietnamese Operational Explanation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Gantt Chart */}
        <div className="lg:col-span-8 bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
            <span className="font-display text-[14px] font-bold text-[var(--text-primary)]">
              Biểu đồ Gantt chuỗi gọi AI (Bấm từng chặng để xem diễn giải)
            </span>
            <span className="font-mono-tech text-[11.5px] text-[var(--text-muted)] tabular-nums">
              0ms → {formatDurationMs(activeTrace.total_duration_ms)}
            </span>
          </div>

          {/* Time Axis Ticks */}
          <div className="grid grid-cols-4 font-mono-tech text-[10.5px] text-[var(--text-muted)] tabular-nums border-b border-[var(--border-hairline)] pb-1">
            <span>0ms</span>
            <span className="text-center">{formatDurationMs(activeTrace.total_duration_ms * 0.33)}</span>
            <span className="text-center">{formatDurationMs(activeTrace.total_duration_ms * 0.66)}</span>
            <span className="text-right">{formatDurationMs(activeTrace.total_duration_ms)}</span>
          </div>

          {/* Spans */}
          <div className="space-y-2.5" data-testid="gantt-spans-list">
            {bars.map((span) => {
              const isSelected = selectedSpan?.span_id === span.span_id;
              return (
                <button
                  key={span.span_id}
                  type="button"
                  data-testid={`trace-span-hop-${span.hop}`}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedSpanId(span.span_id)}
                  className={`w-full text-left p-2.5 border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[12px] mb-2">
                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap font-mono-tech">
                      <span className="font-bold text-[var(--accent-kicker)]">
                        Hop {span.hop}/{activeTrace.max_hop}
                      </span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="font-semibold text-[var(--text-primary)]">{span.from_actor}</span>
                      <ArrowRight className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                      <span className="font-semibold text-[var(--text-primary)]">{span.to_actor}</span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="text-[var(--text-secondary)]">{span.stage_label_vi}</span>
                    </div>
                    <span className="font-mono-tech text-[12px] font-bold tabular-nums text-[var(--text-primary)] shrink-0">
                      {formatDurationMs(span.duration_ms)}
                    </span>
                  </div>

                  {/* Gantt Track & Bar */}
                  <div className="relative h-6 w-full bg-[var(--bg-surface)] border border-[var(--border-hairline)]">
                    <div
                      className="absolute top-0.5 bottom-0.5 flex items-center px-2 overflow-hidden"
                      style={{
                        left: `${span.leftPct}%`,
                        width: `${span.widthPct}%`,
                        backgroundColor: STAGE_BAR_COLORS[span.stage],
                      }}
                    >
                      <span className="font-mono-tech text-[10.5px] font-bold text-[#08080A] truncate">
                        {span.action_label}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Vietnamese Operational Explanation Panel */}
        <div
          data-testid="trace-span-explanation"
          className="lg:col-span-4 bg-[var(--bg-surface)] border border-[var(--border-strong)] p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)]">
            <h3 className="font-display text-[14.5px] font-bold text-[var(--text-primary)] inline-flex items-center gap-2">
              <Info className="w-4 h-4 text-[var(--accent-primary)]" />
              <span>Diễn giải vận hành · Hop {selectedSpan.hop}/{activeTrace.max_hop}</span>
            </h3>
            <span className="font-mono-tech text-[11.5px] font-bold text-[var(--accent-kicker)]">
              {selectedSpan.stage_label_vi}
            </span>
          </div>

          <div className="font-mono-tech text-[12.5px] font-bold text-[var(--text-primary)] flex items-center gap-1.5 flex-wrap">
            <span>{selectedSpan.from_actor}</span>
            <ArrowRight className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>{selectedSpan.to_actor}</span>
          </div>

          <p className="text-[13.5px] text-[var(--text-primary)] leading-relaxed">
            {selectedSpan.explanation_vi}
          </p>

          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2 text-[12px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--text-muted)] inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>Thời lượng / Bắt đầu</span>
              </span>
              <span className="font-mono-tech tabular-nums text-[var(--text-primary)]">
                {formatDurationMs(selectedSpan.duration_ms)} (+{formatDurationMs(selectedSpan.start_ms)})
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--text-muted)]">Tách bạch họ AI</span>
              <span className="font-mono-tech text-[var(--text-primary)]">
                {selectedSpan.from_family} → {selectedSpan.to_family}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--text-muted)]">Transport</span>
              <span className="font-mono-tech text-[var(--text-secondary)]">{selectedSpan.transport}</span>
            </div>

            {selectedSpan.fencing_token && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">fencing_token</span>
                <span className="font-mono-tech font-bold text-[var(--data-cyan)]">
                  {selectedSpan.fencing_token}
                </span>
              </div>
            )}

            {selectedSpan.artifact_id && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)]">Artifact-Out</span>
                <span className="font-mono-tech text-[var(--accent-kicker)]">{selectedSpan.artifact_id}</span>
              </div>
            )}

            {selectedSpan.verdict_id && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[var(--text-muted)] inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--status-ok)]" />
                  <span>Biên lai GP-07</span>
                </span>
                <span className="font-mono-tech font-bold text-[var(--status-ok)]">
                  {selectedSpan.verdict_id}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
