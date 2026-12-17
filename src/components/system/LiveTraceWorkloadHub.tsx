import React, { useMemo, useState } from 'react';
import type { TraceRecord } from './LiveTraceDetailDrawer';
import { LiveTraceWorkforceLayer } from './LiveTraceWorkforceLayer';
import { LiveTraceChatProjectLayer } from './LiveTraceChatProjectLayer';
import { LiveTraceProcessAnatomyLayer } from './LiveTraceProcessAnatomyLayer';
import {
  aggregateWorkBundles,
  exportWorkBlueprintMd,
  exportWorkJson,
  getChatKey,
  type WorkLookupMeta,
  type WorkloadReviewMode,
} from './workloadHubModel';
import { WorkloadMasterList } from './WorkloadMasterList';
import { WorkloadDetailPane } from './WorkloadDetailPane';
import { WorkloadGanttView } from './WorkloadGanttView';

export type { WorkloadReviewMode };

interface LiveTraceWorkloadHubProps {
  items: TraceRecord[];
  reviewMode: WorkloadReviewMode;
  onChangeReviewMode: (mode: WorkloadReviewMode) => void;
  workLookup: Map<string, WorkLookupMeta>;
  selectedPlatform: string;
  selectedWorkId: string;
  selectedChatId: string;
  onSelectPlatform: (platform: string) => void;
  onSelectWork: (workId: string) => void;
  onSelectChat: (chatId: string) => void;
  onOpenFeedForWork: (workId: string) => void;
  onOpenFeedForPlatform: (platform: string) => void;
  onOpenFeedForChat: (platform: string, chatId: string) => void;
  onInspectWork: (workId: string) => void;
  onCopy: (text: string, label: string) => void;
  onFlash: (msg: string) => void;
}

export const LiveTraceWorkloadHub: React.FC<LiveTraceWorkloadHubProps> = ({
  items,
  reviewMode,
  onChangeReviewMode,
  workLookup,
  selectedPlatform,
  selectedWorkId,
  selectedChatId,
  onSelectPlatform,
  onSelectWork: _onSelectWork,
  onSelectChat,
  onOpenFeedForWork,
  onOpenFeedForPlatform,
  onOpenFeedForChat,
  onInspectWork,
  onCopy,
  onFlash,
}) => {
  const [activeWorkKey, setActiveWorkKey] = useState<string>('');
  const [activeShiftFilter, setActiveShiftFilter] = useState<string>('ALL');
  const [audienceMode, setAudienceMode] = useState<'EXEC' | 'TECH'>('EXEC');
  const [seqMode, setSeqMode] = useState<'COMPRESSED' | 'FULL'>('COMPRESSED');
  const [mobilePane, setMobilePane] = useState<'LIST' | 'DETAIL'>('LIST');

  const { bundles, globalTimeSpan } = useMemo(
    () => aggregateWorkBundles(items, workLookup),
    [items, workLookup]
  );

  const effectiveBundle = useMemo(() => {
    if (selectedWorkId !== 'ALL') {
      const found = bundles.find((b) => b.workId === selectedWorkId);
      if (found) return found;
    }
    if (activeWorkKey) {
      const found = bundles.find((b) => b.workId === activeWorkKey);
      if (found) return found;
    }
    return bundles[0] ?? null;
  }, [bundles, selectedWorkId, activeWorkKey]);

  const displayedCompressed = useMemo(() => {
    if (!effectiveBundle) return [];
    const base =
      activeShiftFilter === 'ALL'
        ? effectiveBundle.compressed
        : effectiveBundle.compressed.filter((s) => s.chatId === activeShiftFilter);
    if (audienceMode === 'EXEC') {
      return base.filter((s) => !s.human.isTempScript || s.isErr || s.isBlk);
    }
    return base;
  }, [effectiveBundle, activeShiftFilter, audienceMode]);

  const displayedRaw = useMemo(() => {
    if (!effectiveBundle) return [];
    if (activeShiftFilter === 'ALL') return effectiveBundle.records;
    return effectiveBundle.records.filter((r) => getChatKey(r) === activeShiftFilter);
  }, [effectiveBundle, activeShiftFilter]);

  return (
    <div data-testid="sys06-control-workload-hub" className="flex-1 min-h-0 flex flex-col gap-2 lg:overflow-hidden">
      {reviewMode === 'WORK_SPLIT' && (
        <>
        <div className="lg:hidden grid grid-cols-2 gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 font-mono-tech text-[11px] font-bold">
          <button type="button" data-compact-touch="true" onClick={() => setMobilePane('LIST')} className={`h-7 rounded-md cursor-pointer transition-colors ${mobilePane === 'LIST' ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]' : 'text-[var(--text-secondary)]'}`}>Danh sách Job ({bundles.length})</button>
          <button type="button" data-compact-touch="true" onClick={() => setMobilePane('DETAIL')} className={`h-7 rounded-md cursor-pointer transition-colors ${mobilePane === 'DETAIL' ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)]' : 'text-[var(--text-secondary)]'}`}>Chi tiết Job</button>
        </div>
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 lg:overflow-hidden">
          <div className={`${mobilePane === 'LIST' ? 'flex' : 'hidden'} lg:flex lg:col-span-4 min-h-0 flex-col`}>
          <WorkloadMasterList
            bundles={bundles}
            selectedWorkId={effectiveBundle?.workId ?? null}
            onSelectWork={(wid) => {
              setActiveWorkKey(wid);
              setActiveShiftFilter('ALL');
              setMobilePane('DETAIL');
            }}
          />
          </div>
          <div className={`${mobilePane === 'DETAIL' ? 'flex' : 'hidden'} lg:flex lg:col-span-8 min-h-0 flex-col`}>
          <WorkloadDetailPane
            onBackToList={() => setMobilePane('LIST')}
            bundle={effectiveBundle}
            activeShiftFilter={activeShiftFilter}
            onChangeShiftFilter={setActiveShiftFilter}
            audienceMode={audienceMode}
            onChangeAudienceMode={setAudienceMode}
            seqMode={seqMode}
            onChangeSeqMode={setSeqMode}
            displayedCompressed={displayedCompressed}
            displayedRaw={displayedRaw}
            onInspectWork={onInspectWork}
            onOpenFeedForWork={onOpenFeedForWork}
            onExportMd={(b) => exportWorkBlueprintMd(b, onFlash)}
            onExportJson={(b) => exportWorkJson(b, onFlash)}
          />
          </div>
        </div>
        </>
      )}

      {reviewMode === 'WORK_GANTT' && (
        <WorkloadGanttView
          bundles={bundles}
          globalTimeSpan={globalTimeSpan}
          onOpenWorkDetail={(wid, shiftChatId) => {
            setActiveWorkKey(wid);
            setActiveShiftFilter(shiftChatId ?? 'ALL');
            onChangeReviewMode('WORK_SPLIT');
          }}
        />
      )}

      {reviewMode === 'LAYERS_3' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-0.5">
          <LiveTraceWorkforceLayer
            items={items}
            selectedPlatform={selectedPlatform}
            onSelectPlatform={onSelectPlatform}
            onOpenFeedForPlatform={onOpenFeedForPlatform}
          />
          <LiveTraceChatProjectLayer
            items={items}
            selectedPlatform={selectedPlatform}
            selectedChatId={selectedChatId}
            onSelectChat={onSelectChat}
            onOpenFeedForChat={onOpenFeedForChat}
            onInspectWork={onInspectWork}
            onCopy={onCopy}
          />
          <LiveTraceProcessAnatomyLayer
            items={items}
            selectedChatId={selectedChatId}
            onSelectChat={onSelectChat}
            onOpenFeedForChat={onOpenFeedForChat}
            onInspectWork={onInspectWork}
            onFlash={onFlash}
          />
        </div>
      )}
    </div>
  );
};
