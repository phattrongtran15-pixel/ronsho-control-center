import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Pin, Play, Plus, RefreshCw } from 'lucide-react';
import { DesignContractShowcase } from '../shell/settings/DesignContractShowcase';
import { fetchWsJson, type WsBrainOverviewPayload } from './aiWorkspaceApi';
import { MORE_TOOLS_CATALOG, type MoreToolId } from './aiWorkspaceTypes';

interface AiMoreToolPanelProps {
  toolId: MoreToolId;
  isPinned: boolean;
  onTogglePin: (id: MoreToolId) => void;
  onBackToMore: () => void;
}

export const AiMoreToolPanel: React.FC<AiMoreToolPanelProps> = ({
  toolId,
  isPinned,
  onTogglePin,
  onBackToMore,
}) => {
  const meta = MORE_TOOLS_CATALOG.find((t) => t.id === toolId) ?? MORE_TOOLS_CATALOG[0];
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [inputVal, setInputVal] = useState('');
  const [actionOut, setActionOut] = useState('');

  const loadToolData = useCallback(async () => {
    if (toolId === 'design-contract') return;
    setLoading(true);
    setError('');
    try {
      const endpointMap: Record<Exclude<MoreToolId, 'design-contract'>, string> = {
        'routing-models': '/api/v1/workspace/brain/overview',
        'pipeline-chat': '/api/v1/workspace/pipelines',
        spaces: '/api/v1/workspace/spaces',
        plan: '/api/v1/workspace/brain/pipeline',
        'auto-247': '/api/v1/workspace/automations',
        fleet: '/api/v1/workspace/fleet/runs',
        plugins: '/api/v1/workspace/mcp/plugins',
        'app-updates': '/api/v1/workspace/changelog',
      };
      const res = await fetchWsJson<Record<string, unknown>>(endpointMap[toolId]);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [toolId]);

  useEffect(() => {
    setActionOut('');
    setInputVal('');
    void loadToolData();
  }, [loadToolData]);

  const handleQuickAction = async () => {
    if (!inputVal.trim()) return;
    setActionOut('Đang thực thi...');
    try {
      if (toolId === 'spaces') {
        await fetchWsJson('/api/v1/workspace/spaces', {
          method: 'POST',
          body: JSON.stringify({ title: inputVal.trim(), status: 'ACTIVE' }),
        });
        setInputVal('');
        setActionOut('Đã tạo Space mới.');
      } else if (toolId === 'auto-247') {
        await fetchWsJson('/api/v1/workspace/automations', {
          method: 'POST',
          body: JSON.stringify({ title: inputVal.trim(), schedule: 'every 6h', enabled: true }),
        });
        setInputVal('');
        setActionOut('Đã thêm công thức Auto 24/7.');
      } else if (toolId === 'fleet') {
        const res = await fetchWsJson<Record<string, unknown>>('/api/v1/workspace/fleet/dispatch', {
          method: 'POST',
          body: JSON.stringify({ goal: inputVal.trim(), sync: false }),
        });
        setInputVal('');
        setActionOut(`Đã giao mục tiêu Fleet: ${JSON.stringify(res).slice(0, 160)}`);
      }
      await loadToolData();
    } catch (err) {
      setActionOut(`Lỗi: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <div data-testid={`ai-more-active-tool-${toolId}`} className="space-y-3">
      {/* Header Bar */}
      <div className="p-3 bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBackToMore}
            className="h-8 px-2.5 border border-[var(--border-strong)] bg-[var(--bg-canvas)] font-mono-tech text-[11px] text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Kho More
          </button>
          <div className="min-w-0">
            <div className="font-mono-tech text-[10px] font-bold text-[var(--accent-kicker)]">{meta.badge} · {meta.endpointHint}</div>
            <h3 className="text-[14px] font-bold text-[var(--text-primary)] truncate">{meta.titleVi}</h3>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid={`active-tool-pin-btn-${toolId}`}
            aria-pressed={isPinned}
            onClick={() => onTogglePin(toolId)}
            className={`h-8 px-3 font-mono-tech text-[11px] font-semibold border inline-flex items-center gap-1.5 cursor-pointer ${
              isPinned
                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                : 'bg-[var(--bg-canvas)] text-[var(--text-primary)] border-[var(--border-strong)]'
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
            <span>{isPinned ? 'Đã ghim lên Sidebar' : 'Ghim lên Sidebar'}</span>
          </button>
          {toolId !== 'design-contract' && (
            <button
              type="button"
              onClick={() => void loadToolData()}
              className="h-8 px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] cursor-pointer"
              aria-label="Làm mới dữ liệu"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {toolId === 'design-contract' ? (
        <DesignContractShowcase />
      ) : (
        <div className="p-4 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-3">
          {error && <div className="p-2.5 border border-[var(--status-danger)] text-[12px] text-[var(--status-danger)]">{error}</div>}

          {(toolId === 'spaces' || toolId === 'auto-247' || toolId === 'fleet') && (
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                placeholder={
                  toolId === 'fleet'
                    ? 'Nhập mục tiêu điều phối đa tác nhân Fleet...'
                    : toolId === 'spaces'
                      ? 'Tên Space tri thức mới...'
                      : 'Tên công thức Auto 24/7 mới...'
                }
                className="flex-1 h-9 px-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12.5px] text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() => void handleQuickAction()}
                className="h-9 px-3.5 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-mono-tech text-[11px] font-bold uppercase inline-flex items-center gap-1.5 cursor-pointer"
              >
                {toolId === 'fleet' ? <Play className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{toolId === 'fleet' ? 'Điều phối ngay' : 'Thêm mới'}</span>
              </button>
            </div>
          )}

          {actionOut && <div className="font-mono-tech text-[11.5px] text-[var(--accent-kicker)]">{actionOut}</div>}

          {toolId === 'routing-models' && data ? (
            (() => {
              const b = data as unknown as WsBrainOverviewPayload;
              const cards = b.model_cards ?? [];
              return (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                      <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">BỂ KHÓA 8 KEY</div>
                      <div className="font-mono-tech text-[18px] font-bold text-[var(--text-primary)]">{b.key_pool?.ready_keys ?? 0}/{b.key_pool?.total_keys ?? 8}</div>
                    </div>
                    <div className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                      <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">MODEL CARDS</div>
                      <div className="font-mono-tech text-[18px] font-bold text-[var(--text-primary)]">{cards.length}</div>
                    </div>
                    <div className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                      <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">L&amp;D WIN / TURNS</div>
                      <div className="font-mono-tech text-[18px] font-bold text-[var(--status-ok)]">{b.ld_summary?.win_count ?? 0}/{b.ld_summary?.total_turns ?? 0}</div>
                    </div>
                    <div className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)]">
                      <div className="font-mono-tech text-[10px] text-[var(--text-muted)]">8 MODES</div>
                      <div className="font-mono-tech text-[18px] font-bold text-[var(--accent-kicker)]">{b.modes?.length ?? 8}</div>
                    </div>
                  </div>
                  <div className="max-h-72 overflow-auto border border-[var(--border-hairline)]">
                    <table className="w-full text-left border-collapse text-[11.5px]">
                      <thead className="bg-[var(--bg-elevated)] font-mono-tech text-[10px] text-[var(--text-muted)] uppercase">
                        <tr><th className="py-1.5 px-2.5">Provider</th><th className="py-1.5 px-2.5">Model ID</th><th className="py-1.5 px-2.5">Nhóm vai trò</th></tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                        {cards.slice(0, 24).map((c) => (
                          <tr key={c.card_key}>
                            <td className="py-1.5 px-2.5 font-semibold text-[var(--text-primary)]">{c.provider}</td>
                            <td className="py-1.5 px-2.5 font-mono-tech text-[var(--accent-kicker)]">{c.model_id}</td>
                            <td className="py-1.5 px-2.5 font-mono-tech text-[var(--text-secondary)]">{c.role_group}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()
          ) : (
            <pre className="p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[11.5px] text-[var(--text-primary)] max-h-80 overflow-auto whitespace-pre-wrap">
              {loading ? 'Đang tải dữ liệu thật từ :8791...' : JSON.stringify(data ?? {}, null, 2)}
            </pre>
          )}
        </div>
      )}
    </div>
  );
};
