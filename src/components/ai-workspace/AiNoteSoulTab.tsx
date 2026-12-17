import React, { useCallback, useEffect, useState } from 'react';
import { Brain, FileText, RefreshCw, Save, Sparkles } from 'lucide-react';
import { M18AiNotes } from '../../modules/M18AiNotes';
import { fetchWsJson, type WsBrainOverviewPayload } from './aiWorkspaceApi';

type NoteSubView = 'NOTES_CANVAS' | 'SOUL_5_LAYERS' | 'THINKING_8_MODES';

interface MemoryLayersResponse {
  profile?: { username?: string; role?: string };
  soul?: { content?: string; local_path?: string };
  user?: { content?: string; local_path?: string };
  context?: { content?: string; local_path?: string };
}

export const AiNoteSoulTab: React.FC = () => {
  const [subView, setSubView] = useState<NoteSubView>('NOTES_CANVAS');
  const [activeLayer, setActiveLayer] = useState<'soul' | 'user' | 'context'>('soul');
  const [layers, setLayers] = useState<MemoryLayersResponse | null>(null);
  const [layerDraft, setLayerDraft] = useState('');
  const [memoryStats, setMemoryStats] = useState<Record<string, unknown> | null>(null);
  const [modes, setModes] = useState<NonNullable<WsBrainOverviewPayload['modes']>>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState('');

  const loadSoulAndModes = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, mState, bRes] = await Promise.all([
        fetchWsJson<MemoryLayersResponse>('/api/v1/workspace/memory/layers').catch(() => null),
        fetchWsJson<Record<string, unknown>>('/api/v1/workspace/brain/memory-state').catch(() => null),
        fetchWsJson<WsBrainOverviewPayload>('/api/v1/workspace/brain/overview').catch(() => null),
      ]);
      if (lRes) {
        setLayers(lRes);
        setLayerDraft(String(lRes[activeLayer]?.content ?? ''));
      }
      if (mState) setMemoryStats(mState);
      if (bRes?.modes) setModes(bRes.modes);
    } finally {
      setLoading(false);
    }
  }, [activeLayer]);

  useEffect(() => {
    if (subView !== 'NOTES_CANVAS') {
      void loadSoulAndModes();
    }
  }, [subView, loadSoulAndModes]);

  const handleSwitchLayer = (next: 'soul' | 'user' | 'context') => {
    setActiveLayer(next);
    setLayerDraft(String(layers?.[next]?.content ?? ''));
    setNotice('');
  };

  const handleSaveLayer = async () => {
    setNotice('');
    try {
      await fetchWsJson('/api/v1/workspace/memory/layers', {
        method: 'PATCH',
        body: JSON.stringify({ layer: activeLayer, content: layerDraft }),
      });
      setNotice(`Đã lưu tầng ${activeLayer.toUpperCase()} vào kho Trí nhớ :8791.`);
      await loadSoulAndModes();
    } catch (err) {
      setNotice(`Lỗi lưu tầng nhớ: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <div data-testid="ai-note-soul-tab" className="space-y-3">
      {/* Sub-view Bar */}
      <div className="p-2.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Phân khu Note, Soul & 8 Modes">
          {([
            ['NOTES_CANVAS', 'Ghi chú & Canvas (M18)', <FileText key="n" className="w-3.5 h-3.5" />],
            ['SOUL_5_LAYERS', 'Bản sắc & Trí nhớ 5 Tầng (Soul / Memory)', <Brain key="s" className="w-3.5 h-3.5" />],
            ['THINKING_8_MODES', '8 Mode & Khung Tư duy (:8791)', <Sparkles key="m" className="w-3.5 h-3.5" />],
          ] as Array<[NoteSubView, string, React.ReactNode]>).map(([id, label, icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={subView === id}
              data-testid={`ai-note-subtab-${id}`}
              onClick={() => setSubView(id)}
              className={`h-8 px-3 font-mono-tech text-[11px] font-semibold border inline-flex items-center gap-1.5 cursor-pointer ${
                subView === id
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
              }`}
            >
              {icon}
              <span>{label}</span>
            </button>
          ))}
        </div>

        {subView !== 'NOTES_CANVAS' && (
          <button
            type="button"
            onClick={() => void loadSoulAndModes()}
            className="h-8 px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] font-mono-tech text-[10.5px] text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} /> Đồng bộ :8791
          </button>
        )}
      </div>

      {subView === 'NOTES_CANVAS' && <M18AiNotes />}

      {subView === 'SOUL_5_LAYERS' && (
        <section data-testid="ai-soul-5layers-panel" className="p-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {[
              { code: 'L1 · SOUL', desc: 'Bản sắc & Nguyên tắc cốt lõi' },
              { code: 'L2 · USER', desc: 'Hồ sơ Chủ quyền Anh Ron' },
              { code: 'L3 · WORKSPACE', desc: 'Ngữ cảnh Repo & Kiến trúc' },
              { code: 'L4 · ROLLING', desc: `${String(memoryStats?.snapshots_count ?? 'Live')} tóm tắt phiên` },
              { code: 'L5 · HINDSIGHT', desc: 'Kho Kinh nghiệm & Bài học SQLite' },
            ].map((l) => (
              <div key={l.code} className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                <div className="font-mono-tech text-[10.5px] font-bold text-[var(--accent-kicker)]">{l.code}</div>
                <div className="text-[11.5px] text-[var(--text-secondary)] mt-0.5">{l.desc}</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-hairline)]">
            <div className="flex items-center gap-1.5">
              {(['soul', 'user', 'context'] as const).map((ly) => (
                <button
                  key={ly}
                  type="button"
                  onClick={() => handleSwitchLayer(ly)}
                  className={`h-8 px-3 font-mono-tech text-[11px] font-bold uppercase border cursor-pointer ${
                    activeLayer === ly
                      ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)]'
                      : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)]'
                  }`}
                >
                  Tầng {ly}
                </button>
              ))}
            </div>
            <button
              type="button"
              data-testid="ai-soul-save-btn"
              onClick={() => void handleSaveLayer()}
              className="h-8 px-3.5 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" /> Lưu Tầng nhớ
            </button>
          </div>

          {notice && <div className="font-mono-tech text-[11.5px] text-[var(--accent-kicker)]">{notice}</div>}

          <textarea
            rows={10}
            value={layerDraft}
            onChange={(e) => setLayerDraft(e.target.value)}
            aria-label="Nội dung tầng bản sắc và trí nhớ"
            className="w-full p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </section>
      )}

      {subView === 'THINKING_8_MODES' && (
        <section data-testid="ai-8modes-panel" className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {modes.length === 0 ? (
            <div className="col-span-full p-6 bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center text-[12.5px] text-[var(--text-muted)]">
              {loading ? 'Đang tải 8 Mode & Khung Tư duy từ :8791...' : 'Chưa tải được danh sách 8 Mode (kiểm tra kết nối :8791).'}
            </div>
          ) : (
            modes.map((m) => (
              <article key={m.mode_id} className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tech text-[11.5px] font-bold uppercase text-[var(--accent-kicker)]">{m.mode_id}</span>
                  <span className="font-mono-tech text-[10px] px-2 py-0.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
                    Budget: {m.thinking_budget || 'medium'}
                  </span>
                </div>
                <div className="text-[13.5px] font-bold text-[var(--text-primary)]">{m.name_vi}</div>
                {m.summary_vi && <p className="text-[12px] text-[var(--text-secondary)]">{m.summary_vi}</p>}
              </article>
            ))
          )}
        </section>
      )}
    </div>
  );
};
