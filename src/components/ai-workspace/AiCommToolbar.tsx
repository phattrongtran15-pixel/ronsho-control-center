import React from 'react';
import { FolderGit2, GitBranch, MessageSquarePlus, Sparkles } from 'lucide-react';
import type { AiExecutionMode, WsModelItem, WsProjectItem, WsSessionItem } from './aiWorkspaceTypes';

interface AiCommToolbarProps {
  online: boolean;
  noAiAvailable: boolean;
  killSwitchLocked: boolean;
  execMode: AiExecutionMode;
  onExecModeChange: (m: AiExecutionMode) => void;
  industryPackId: string;
  onIndustryChange: (id: string) => void;
  industryPacks: Array<{ pack_id: string; name_vi: string }>;
  selectedModel: string;
  onModelChange: (id: string) => void;
  models: WsModelItem[];
  workspaces: WsProjectItem[];
  workspaceId: string;
  branch: string;
  onWorkspaceChange: (wsId: string, branch: string) => void;
  onBranchChange: (branch: string) => void;
  sessions: WsSessionItem[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  pipelines: Array<{ pipeline_id: string; name: string }>;
  selectedPipelineId: string;
  onSelectPipeline: (id: string) => void;
}

const EXEC_MODES: Array<{ id: AiExecutionMode; label: string }> = [
  { id: 'single', label: '1 AI' },
  { id: 'council_3', label: 'Hội đồng 3' },
  { id: 'council_5', label: 'Hội đồng 5' },
  { id: 'arena_gp07', label: 'Đấu trường GP-07' },
  { id: 'pipeline', label: 'Pipeline Chat' },
];

export const AiCommToolbar: React.FC<AiCommToolbarProps> = (props) => {
  const currentWs = props.workspaces.find((w) => w.workspace_id === props.workspaceId) ?? props.workspaces[0];
  const branches = currentWs?.branches?.length ? currentWs.branches : [currentWs?.default_branch || 'master'];

  const statusBadge = props.killSwitchLocked
    ? { text: '423 FROZEN', cls: 'border-[var(--status-danger)] text-[var(--status-danger)]' }
    : !props.online
      ? { text: 'OFFLINE :8791', cls: 'border-[var(--status-danger)] text-[var(--status-danger)]' }
      : props.noAiAvailable
        ? { text: 'NO_AI_AVAILABLE', cls: 'border-[var(--status-warn)] text-[var(--status-warn)]' }
        : { text: 'LIVE :8791 · SSE', cls: 'border-[var(--status-ok)] text-[var(--status-ok)]' };

  return (
    <div
      data-testid="ai-comm-toolbar"
      className="p-2.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-2"
    >
      {/* Row 1: Execution Modes (1 AI / Council 3 / Council 5 / Arena GP-07 / Pipeline) + Status */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Chế độ điều phối AI">
          {EXEC_MODES.map((m) => {
            const active = props.execMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`ai-comm-mode-${m.id}`}
                onClick={() => props.onExecModeChange(m.id)}
                className={`h-7 px-2.5 font-mono-tech text-[11px] font-semibold border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] border-[var(--accent-primary)]'
                    : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <span
            data-testid="ai-comm-status-badge"
            className={`font-mono-tech text-[10px] font-bold px-2 py-0.5 border ${statusBadge.cls}`}
          >
            {statusBadge.text}
          </span>
          <button
            type="button"
            data-testid="ai-comm-new-session-btn"
            onClick={props.onNewSession}
            className="h-7 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-strong)] hover:border-[var(--accent-primary)] font-mono-tech text-[11px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
          >
            <MessageSquarePlus className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>Phiên mới</span>
          </button>
        </div>
      </div>

      {/* Row 2: Project & Git Branch + Industry Auto + Orchestrator Auto (Quota Saver) + Session Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-1.5">
        <label className="flex items-center gap-1.5 px-2 h-8 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] min-w-0">
          <FolderGit2 className="w-3.5 h-3.5 text-[var(--accent-kicker)] shrink-0" />
          <select
            aria-label="Chọn Project"
            data-testid="ai-comm-project-select"
            value={props.workspaceId}
            onChange={(e) => {
              const ws = props.workspaces.find((w) => w.workspace_id === e.target.value);
              props.onWorkspaceChange(e.target.value, ws?.default_branch || 'master');
            }}
            className="w-full bg-transparent text-[11.5px] font-semibold text-[var(--text-primary)] focus:outline-none truncate"
          >
            {props.workspaces.map((ws) => (
              <option key={ws.workspace_id} value={ws.workspace_id} className="bg-[var(--bg-surface)]">
                {ws.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-1.5 px-2 h-8 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] min-w-0">
          <GitBranch className="w-3.5 h-3.5 text-[var(--accent-kicker)] shrink-0" />
          <select
            aria-label="Chọn Nhánh Git"
            data-testid="ai-comm-branch-select"
            value={props.branch}
            onChange={(e) => props.onBranchChange(e.target.value)}
            className="w-full bg-transparent font-mono-tech text-[11px] text-[var(--text-primary)] focus:outline-none truncate"
          >
            {branches.map((br) => (
              <option key={br} value={br} className="bg-[var(--bg-surface)]">
                {br}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center gap-1.5 px-2 h-8 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
          <select
            aria-label="Chọn Ngành tự động"
            data-testid="ai-comm-industry-select"
            value={props.industryPackId}
            onChange={(e) => props.onIndustryChange(e.target.value)}
            className="w-full bg-transparent text-[11.5px] text-[var(--text-primary)] focus:outline-none truncate"
          >
            <option value="auto" className="bg-[var(--bg-surface)]">Ngành: Tự động nhận diện</option>
            {props.industryPacks.map((p) => (
              <option key={p.pack_id} value={p.pack_id} className="bg-[var(--bg-surface)]">
                {p.name_vi}
              </option>
            ))}
          </select>
        </label>

        {props.execMode === 'pipeline' ? (
          <select
            aria-label="Chọn Chuỗi Chuyên Gia"
            data-testid="ai-comm-pipeline-select"
            value={props.selectedPipelineId}
            onChange={(e) => props.onSelectPipeline(e.target.value)}
            className="h-8 px-2 bg-[var(--bg-canvas)] border border-[var(--accent-primary)] text-[11.5px] font-semibold text-[var(--text-primary)]"
          >
            {props.pipelines.length === 0 && <option value="">Chưa có Pipeline</option>}
            {props.pipelines.map((pl) => (
              <option key={pl.pipeline_id} value={pl.pipeline_id} className="bg-[var(--bg-surface)]">
                ⚡ {pl.name}
              </option>
            ))}
          </select>
        ) : (
          <select
            aria-label="Định tuyến Model"
            data-testid="ai-comm-model-select"
            value={props.selectedModel}
            onChange={(e) => props.onModelChange(e.target.value)}
            className="h-8 px-2 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[11px] text-[var(--text-primary)] truncate"
          >
            <option value="auto" className="bg-[var(--bg-surface)]">Orchestrator Auto (Quota Saver)</option>
            {props.models.map((m) => (
              <option key={m.model_id} value={m.model_id} className="bg-[var(--bg-surface)]">
                {m.provider} · {m.label || m.model_id}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label="Lịch sử phiên"
          data-testid="ai-comm-session-select"
          value={props.activeSessionId ?? ''}
          onChange={(e) => props.onSelectSession(e.target.value)}
          className="h-8 px-2 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11.5px] text-[var(--text-primary)] truncate"
        >
          {props.sessions.length === 0 && <option value="">Phiên mới sẵn sàng</option>}
          {props.sessions.map((s) => (
            <option key={s.session_id} value={s.session_id} className="bg-[var(--bg-surface)]">
              {s.title || s.session_id}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
