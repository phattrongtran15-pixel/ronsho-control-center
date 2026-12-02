import React, { useCallback, useEffect, useState } from 'react';
import {
  Compass,
  FileText,
  Gamepad2,
  Globe,
  History,
  Languages,
  LogIn,
  Scale,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth, type SavedAnalysisItem } from '../../state/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { DecisionTriagePanel } from './DecisionTriagePanel';
import { SearchGroundingPanel } from './SearchGroundingPanel';
import { DocumentAnalyzerPanel } from './DocumentAnalyzerPanel';
import { SemanticSearchPanel } from './SemanticSearchPanel';
import { DeepResearchPanel } from './DeepResearchPanel';
import { LiveTranslatePanel } from './LiveTranslatePanel';
import { GenieWorldPanel } from './GenieWorldPanel';

export type WorkbenchTabId =
  | 'DECIDE'
  | 'SEARCH'
  | 'DOCS'
  | 'SEMANTIC'
  | 'RESEARCH'
  | 'TRANSLATE'
  | 'GENIE'
  | 'HISTORY';

export const AiIntelligenceWorkbench: React.FC<{ defaultTab?: WorkbenchTabId }> = ({
  defaultTab = 'DECIDE',
}) => {
  const { bi } = useI18n();
  const { user, signInWithGoogle, authFetch } = useAuth();
  const [activeTab, setActiveTab] = useState<WorkbenchTabId>(defaultTab);
  const [records, setRecords] = useState<SavedAnalysisItem[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);

  const loadRecords = useCallback(async () => {
    if (!user) {
      setRecords([]);
      return;
    }
    setLoadingRecords(true);
    try {
      const resp = await authFetch('/api/records');
      if (resp.ok) {
        const data = await resp.json();
        setRecords(Array.isArray(data.records) ? data.records : []);
      }
    } catch {
      // keep silent in UI
    } finally {
      setLoadingRecords(false);
    }
  }, [user, authFetch]);

  useEffect(() => {
    if (activeTab === 'HISTORY' && user) {
      void loadRecords();
    }
  }, [activeTab, user, loadRecords]);

  const handleDeleteRecord = async (id: number) => {
    const resp = await authFetch(`/api/records/${id}`, { method: 'DELETE' });
    if (resp.ok) {
      setRecords((prev) => prev.filter((r) => r.id !== id));
    }
  };

  const tabs: Array<{ id: WorkbenchTabId; label: string; icon: React.ReactNode }> = [
    { id: 'DECIDE', label: bi('Chấm điểm & Quyết định', 'Score & Decide'), icon: <Scale className="w-3.5 h-3.5" /> },
    { id: 'SEARCH', label: bi('Google Search', 'Web Search'), icon: <Globe className="w-3.5 h-3.5" /> },
    { id: 'DOCS', label: bi('Phân tích Tài liệu', 'Doc Analyzer'), icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'SEMANTIC', label: bi('So khớp Ngữ nghĩa', 'Smart Match'), icon: <Search className="w-3.5 h-3.5" /> },
    { id: 'RESEARCH', label: bi('Nghiên cứu Sâu', 'Deep Research'), icon: <Compass className="w-3.5 h-3.5" /> },
    { id: 'TRANSLATE', label: bi('Phiên dịch Trực tiếp', 'Live Translate'), icon: <Languages className="w-3.5 h-3.5" /> },
    { id: 'GENIE', label: bi('Thế giới Tương tác', 'Playable Worlds'), icon: <Gamepad2 className="w-3.5 h-3.5" /> },
    { id: 'HISTORY', label: bi('Lịch sử đã lưu', 'Saved History'), icon: <History className="w-3.5 h-3.5" /> },
  ];

  return (
    <section
      data-testid="ai-intelligence-workbench"
      className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden"
    >
      <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)] leading-tight">
              {bi('Trạm Điều phối Trí tuệ Vận hành', 'Operational Intelligence Workbench')}
            </h2>
          </div>
          <p className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
            {bi(
              'Phân loại quyết định, đối chiếu Google Search, đọc hồ sơ văn phòng, tìm kiếm đa phương thức, nghiên cứu sâu, phiên dịch giọng nói và mô phỏng thế giới.',
              'Decision scoring, Google Search grounding, document extraction, multimodal matching, deep research, live voice translation, and interactive worlds.'
            )}
          </p>
        </div>
      </div>

      {/* Tab Strip */}
      <div
        role="tablist"
        className="px-3 sm:px-4 py-2.5 bg-[var(--bg-canvas)] border-b border-[var(--border-hairline)] flex flex-wrap items-center gap-1.5"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`ai-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`h-8 px-2.5 font-mono-tech text-[11.5px] border inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                active
                  ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-bold'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Workbench Panel */}
      <div className="p-4 sm:p-5">
        {activeTab === 'DECIDE' && <DecisionTriagePanel onSaved={() => void loadRecords()} />}
        {activeTab === 'SEARCH' && <SearchGroundingPanel onSaved={() => void loadRecords()} />}
        {activeTab === 'DOCS' && <DocumentAnalyzerPanel onSaved={() => void loadRecords()} />}
        {activeTab === 'SEMANTIC' && <SemanticSearchPanel onSaved={() => void loadRecords()} />}
        {activeTab === 'RESEARCH' && <DeepResearchPanel onSaved={() => void loadRecords()} />}
        {activeTab === 'TRANSLATE' && <LiveTranslatePanel />}
        {activeTab === 'GENIE' && <GenieWorldPanel />}
        {activeTab === 'HISTORY' && (
          <div className="space-y-3" data-testid="ai-history-panel">
            {!user ? (
              <div className="p-6 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-center space-y-3">
                <p className="text-[13.5px] text-[var(--text-secondary)]">
                  {bi(
                    'Đăng nhập tài khoản Google để lưu trữ và đồng bộ kết quả chấm điểm, tra cứu và phân tích tài liệu.',
                    'Sign in with Google to save and sync your decision scores, grounded searches, and document analyses.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="h-9 px-4 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11.5px] font-bold uppercase tracking-[0.06em] inline-flex items-center gap-2 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{bi('Đăng nhập Google', 'Sign in with Google')}</span>
                </button>
              </div>
            ) : loadingRecords ? (
              <div className="p-6 text-center text-[13px] text-[var(--text-muted)]">
                {bi('Đang tải hồ sơ đã lưu...', 'Loading saved records...')}
              </div>
            ) : records.length === 0 ? (
              <div className="p-6 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-center text-[13px] text-[var(--text-muted)]">
                {bi(
                  'Chưa có bản ghi nào được lưu. Chạy phân tích ở các thẻ bên cạnh và nhấn Lưu.',
                  'No saved records yet. Run an analysis in any tab and click Save.'
                )}
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                {records.map((rec) => (
                  <div key={rec.id} className="p-3.5 flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tech text-[10.5px] uppercase font-bold text-[var(--accent-kicker)]">
                          {rec.featureType}
                        </span>
                        <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                          {new Date(rec.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">{rec.title}</div>
                      <p className="text-[12.5px] text-[var(--text-secondary)] line-clamp-2">{rec.inputSummary}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteRecord(rec.id)}
                      aria-label="Delete saved record"
                      className="p-1.5 text-[var(--text-muted)] hover:text-[var(--data-coral)] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
