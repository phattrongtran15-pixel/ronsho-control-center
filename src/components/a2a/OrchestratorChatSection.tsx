import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, FileCode2, Send, ShieldCheck, Workflow } from 'lucide-react';
import { useA2AProtocol } from '../../state/A2AProtocolContext';
import type { A2AOrchestrationMessage } from '../../types/a2a';

const PRESET_PROMPTS = [
  'Kiểm tra sức khỏe cổng OpenClaw :18789 với return_immediately=true rồi chuyển CODEX_EXEC nghiệm thu GP-07.',
  'Rà soát và vá cấu hình khóa file FCFS trong B03 bằng ANTIGRAVITY_EXEC kèm kiểm định chéo GP-07.',
  'Chạy KILO_EXEC chẩn đoán lỗi runtime cổng 8001, thu thập Artifact JSON và khóa trạng thái nghiệm thu.',
];

export const OrchestratorChatSection: React.FC = () => {
  const { orchestrationMessages, runOrchestratorCommand } = useA2AProtocol();
  const [promptInput, setPromptInput] = useState('');
  const [lastWorkId, setLastWorkId] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = promptInput.trim();
    if (!clean) return;
    const res = runOrchestratorCommand(clean);
    setLastWorkId(res.workId);
    setPromptInput('');
  };

  const renderMessageCard = (msg: A2AOrchestrationMessage) => {
    if (msg.kind === 'OPERATOR_PROMPT') {
      return (
        <div
          key={msg.id}
          className="p-3.5 bg-[var(--bg-elevated)] border border-[var(--border-strong)] space-y-1.5"
        >
          <div className="flex items-center justify-between gap-2 font-mono-tech text-[11.5px] text-[var(--accent-kicker)]">
            <span>YÊU CẦU VẬN HÀNH · {msg.work_id}</span>
            <span className="text-[var(--text-muted)]">RON OPERATOR</span>
          </div>
          <p className="text-[13.5px] font-semibold text-[var(--text-primary)] leading-snug">{msg.body}</p>
        </div>
      );
    }

    if (msg.kind === 'TASK_IN') {
      return (
        <div
          key={msg.id}
          data-testid={`chat-task-in-${msg.work_id}`}
          className="p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] space-y-2"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex items-center gap-2 font-mono-tech text-[12px] font-bold text-[var(--data-cyan)]">
              <Workflow className="w-3.5 h-3.5" />
              <span>TASK-IN · Hop {msg.hop}/4</span>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="text-[var(--text-primary)]">
                {msg.actor_id} <ArrowRight className="w-3 h-3 inline mx-0.5" /> {msg.target_actor_id}
              </span>
            </div>
            <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
              task_in_artifact_out_only
            </span>
          </div>
          <div className="text-[13px] font-semibold text-[var(--text-primary)]">{msg.title}</div>
          <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">{msg.body}</p>
          {msg.json_payload && (
            <pre className="p-2.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[11px] text-[var(--text-secondary)] overflow-x-auto">
              {JSON.stringify(msg.json_payload, null, 2)}
            </pre>
          )}
        </div>
      );
    }

    if (msg.kind === 'ARTIFACT_OUT') {
      return (
        <div
          key={msg.id}
          data-testid={`chat-artifact-out-${msg.work_id}`}
          className="p-3.5 bg-[var(--bg-canvas)] border border-[var(--border-strong)] space-y-2"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex items-center gap-2 font-mono-tech text-[12px] font-bold text-[var(--accent-kicker)]">
              <FileCode2 className="w-3.5 h-3.5" />
              <span>ARTIFACT-OUT · {msg.artifact_id}</span>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="text-[var(--text-primary)]">{msg.actor_id}</span>
            </div>
            {msg.artifact_sha256 && (
              <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                SHA-256: {msg.artifact_sha256.slice(0, 14)}…
              </span>
            )}
          </div>
          <div className="text-[13px] font-semibold text-[var(--text-primary)]">{msg.title}</div>
          <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">{msg.body}</p>
          {msg.json_payload && (
            <pre className="p-2.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-tech text-[11px] text-[var(--text-secondary)] overflow-x-auto">
              {JSON.stringify(msg.json_payload, null, 2)}
            </pre>
          )}
        </div>
      );
    }

    if (msg.kind === 'GP07_VERDICT') {
      return (
        <div
          key={msg.id}
          data-testid={`chat-gp07-${msg.work_id}`}
          className="p-3.5 bg-[var(--status-ok-bg)] border border-[var(--status-ok)] space-y-2"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex items-center gap-2 font-mono-tech text-[12px] font-bold text-[var(--status-ok)]">
              <ShieldCheck className="w-4 h-4" />
              <span>NGHIỆM THU ĐỘC LẬP GP-07 · {msg.verdict_id}</span>
            </div>
            <span className="font-mono-tech text-[11.5px] font-semibold text-[var(--status-ok)] inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>VERIFIED → ACCEPTED</span>
            </span>
          </div>
          <div className="text-[13px] font-semibold text-[var(--text-primary)]">{msg.title}</div>
          <p className="text-[12.5px] text-[var(--text-primary)] leading-relaxed">{msg.body}</p>
        </div>
      );
    }

    // LEAD_PLAN
    return (
      <div
        key={msg.id}
        className="p-3.5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] space-y-1.5"
      >
        <div className="font-mono-tech text-[11.5px] font-bold text-[var(--data-cyan)]">
          {msg.actor_id} · LEAD ORCHESTRATOR · {msg.work_id}
        </div>
        <div className="text-[13px] font-semibold text-[var(--text-primary)]">{msg.title}</div>
        <p className="text-[12.5px] text-[var(--text-secondary)] leading-relaxed">{msg.body}</p>
      </div>
    );
  };

  return (
    <section aria-label="Khung Chat Điều Phối Lead Orchestrator" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
        <div>
          <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
            02. Khung Chat Điều Phối (Lead Orchestrator · GEMINI_EXEC)
          </h2>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Nhập yêu cầu vận hành bất kỳ → GEMINI_EXEC tự chia Task-In cho AI chuyên môn, thu Artifact-Out và chuyển CODEX_EXEC nghiệm thu GP-07.
          </p>
        </div>
        {lastWorkId && (
          <span className="font-mono-tech text-[12px] text-[var(--status-ok)] whitespace-nowrap">
            ✓ Đã cập nhật Trace cho {lastWorkId}
          </span>
        )}
      </div>

      <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] flex flex-col">
        {/* Preset Quick Operational Prompts */}
        <div className="p-3 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex items-center gap-2 flex-wrap">
          <span className="text-[12px] font-semibold text-[var(--text-muted)] shrink-0">Lệnh mẫu:</span>
          {PRESET_PROMPTS.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setPromptInput(preset)}
              className="px-2.5 py-1 border border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-left transition-colors cursor-pointer"
            >
              #{idx + 1}: {preset.slice(0, 52)}…
            </button>
          ))}
        </div>

        {/* Message Stream */}
        <div
          data-testid="orchestrator-chat-stream"
          className="p-4 space-y-3 max-h-[460px] overflow-y-auto"
        >
          {orchestrationMessages.map(renderMessageCard)}
        </div>

        {/* Command Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="p-3 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
        >
          <input
            type="text"
            data-testid="orchestrator-prompt-input"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            placeholder="Nhập yêu cầu vận hành cho GEMINI_EXEC (ví dụ: Vá khóa file B03 và kiểm định GP-07)..."
            className="flex-1 h-10 px-3 bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[13.5px] text-[var(--text-primary)]"
          />
          <button
            type="submit"
            data-testid="orchestrator-send-btn"
            disabled={!promptInput.trim()}
            className="h-10 px-4 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[13px] font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer hover:opacity-90 disabled:opacity-45"
          >
            <Send className="w-4 h-4" />
            <span>Giao việc & Chạy GP-07</span>
          </button>
        </form>
      </div>
    </section>
  );
};
