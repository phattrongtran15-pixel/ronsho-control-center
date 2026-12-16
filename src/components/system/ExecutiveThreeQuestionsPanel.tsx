import React from 'react';
import { AlertTriangle, ArrowRight, Bot, CheckCircle2, ShieldCheck } from 'lucide-react';
import type { ModuleId } from '../../types/controlCenter';
import type { ExecutiveBriefCard, ExecutiveWorkSplit } from './executiveReportModel';
interface Props { cards: ExecutiveBriefCard[]; workSplit: ExecutiveWorkSplit; onNavigate: (id: ModuleId) => void; }
const TONE_BADGE: Record<ExecutiveBriefCard['tone'], string> = {
  critical: 'border-red-500/45 bg-red-500/10 text-red-600 dark:text-red-400',
  warning: 'border-amber-500/45 bg-amber-500/10 text-amber-600 dark:text-amber-400',
  info: 'border-sky-500/45 bg-sky-500/10 text-sky-600 dark:text-sky-400',
  success: 'border-emerald-500/45 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  neutral: 'border-[var(--rs-border-strong)] bg-[var(--rs-elevated)] text-[var(--rs-text-muted)]',
};
export const ExecutiveThreeQuestionsPanel: React.FC<Props> = ({ cards, workSplit, onNavigate }) => {
  const iconOf = (id: ExecutiveBriefCard['id']) => id === 'BLOCKERS' ? <AlertTriangle className='w-4 h-4 text-red-500 shrink-0' strokeWidth={1.75} /> : id === 'AI_HANDLING' ? <Bot className='w-4 h-4 text-[var(--rs-accent)] shrink-0' strokeWidth={1.75} /> : <ShieldCheck className='w-4 h-4 text-amber-500 shrink-0' strokeWidth={1.75} />;
  return (
    <div data-testid='executive-brief' className='space-y-2.5'>
      <div className='flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--rs-border)] bg-[var(--rs-elevated)]/60 px-3 py-2 text-[11.5px] text-[var(--rs-text-secondary)]'>
        <div className='flex items-center gap-1.5'><CheckCircle2 className='w-3.5 h-3.5 text-emerald-500 shrink-0' strokeWidth={1.75} /><span>Báo cáo Điều hành 3 Câu hỏi (DC-02) · Tách sạch Work hiệu lực khỏi bản ghi đã hủy/thay thế</span></div>
        <div className='font-mono-tech text-[11px] text-[var(--rs-text)] font-tabular'>Hiệu lực: <strong>{workSplit.activeValid.toLocaleString('vi-VN')}</strong> · Đã hủy/Thay thế: <strong>{workSplit.archivedExcluded.toLocaleString('vi-VN')}</strong> · Tổng DB: {workSplit.totalAll.toLocaleString('vi-VN')}</div>
      </div>
      <div className='grid grid-cols-1 lg:grid-cols-3 gap-3'>
        {cards.map((c) => (
          <div key={c.id} data-testid={`exec-q-${c.id.toLowerCase()}`} className='rounded-lg border border-[var(--rs-border)] bg-[var(--rs-surface)] p-3.5 flex flex-col justify-between gap-2.5'>
            <div className='space-y-2'>
              <div className='flex items-center justify-between gap-2'>
                <span className='font-mono-tech text-[10px] font-bold tracking-[0.06em] text-[var(--rs-text-muted)]'>{c.kicker}</span>
                <span className={`px-1.5 py-0.5 rounded border font-mono-tech text-[10px] font-bold whitespace-nowrap ${TONE_BADGE[c.tone]}`}>{c.countLabel}</span>
              </div>
              <div className='flex items-center gap-2'>{iconOf(c.id)}<h3 className='text-[13.5px] font-semibold text-[var(--rs-text)] leading-snug'>{c.title}</h3></div>
              <p className='text-[12px] text-[var(--rs-text-secondary)] leading-relaxed'>{c.summary}</p>
              <ul className='space-y-1 text-[11.5px] text-[var(--rs-text-secondary)] list-disc pl-4'>{c.bullets.map((b, i) => <li key={i} className='leading-snug'>{b}</li>)}</ul>
            </div>
            <div className='pt-2 border-t border-[var(--rs-border)] flex justify-end'>
              <button type='button' onClick={() => onNavigate(c.targetModule)} className='text-[11.5px] font-semibold text-[var(--accent-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer'><span>{c.ctaLabel}</span><ArrowRight className='w-3.5 h-3.5' /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
