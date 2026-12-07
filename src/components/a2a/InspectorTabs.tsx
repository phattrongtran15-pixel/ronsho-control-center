import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  FileJson,
  KeyRound,
  Lock,
  Paperclip,
  Play,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useA2AProtocol } from '../../state/A2AProtocolContext';
import { executeA2AJsonRpc, formatDurationMs } from '../../data/a2aProtocol';
import { StatusIndicator } from '../ui/Primitives';
import { SpotlightCard } from '../editorial/EditorialKit';
import type { A2AAgentCard, A2ATaskState } from '../../types/a2a';

const FAMILY_COLOR: Record<A2AAgentCard['provider_family'], string> = {
  Google: 'text-[var(--data-cyan)]',
  OpenAI: 'text-[var(--data-emerald)]',
  Multi: 'text-[var(--accent-kicker)]',
};

/* ============================================================================
   TAB 1 · AGENT CARDS (6 AI trong GRP-EXEC-CORE + Kiểm tra chuẩn A2A)
   ============================================================================ */

export const AgentCardsTab: React.FC = () => {
  const { dataset, validations, validateAgentCard } = useA2AProtocol();
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [expandedJsonId, setExpandedJsonId] = useState<string | null>(null);

  const handleValidate = async (actorId: string) => {
    setCheckingId(actorId);
    await validateAgentCard(actorId);
    setCheckingId(null);
  };

  const handleValidateAll = async () => {
    setCheckingId('ALL');
    for (const agent of dataset.agents) {
      await validateAgentCard(agent.actor_id);
    }
    setCheckingId(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
        <div className="text-[13px] text-[var(--text-secondary)]">
          Nhóm <span className="font-mono-tech font-bold text-[var(--text-primary)]">{dataset.group.group_id}</span>
          {' · '}
          Lead: <span className="font-mono-tech font-bold text-[var(--accent-kicker)]">{dataset.group.lead_actor_id}</span>
          {' · '}
          Trần chuyển tiếp: <span className="font-mono-tech tabular-nums text-[var(--text-primary)]">max_hop = {dataset.group.max_hop}</span>
        </div>
        <button
          type="button"
          onClick={() => void handleValidateAll()}
          disabled={checkingId !== null}
          className="h-8 px-3 border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] text-[12.5px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-[var(--data-emerald)]" />
          <span>{checkingId === 'ALL' ? 'Đang kiểm tra 6 thẻ...' : 'Kiểm tra chuẩn tất cả'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {dataset.agents.map((agent) => {
          const result = validations[agent.actor_id];
          const isChecking = checkingId === agent.actor_id || checkingId === 'ALL';
          const statusLevel =
            !agent.enabled
              ? 'unknown'
              : agent.status === 'ONLINE'
                ? 'nominal'
                : agent.status === 'BUSY'
                  ? 'warning'
                  : 'accent';

          return (
            <SpotlightCard
              key={agent.actor_id}
              className="flex flex-col justify-between"
              style={{ padding: 'var(--space-card)' }}
            >
              <div className="space-y-3">
                {/* Header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-mono-tech text-[14.5px] font-bold text-[var(--text-primary)]">
                        {agent.actor_id}
                      </h3>
                      <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
                      <span className={`font-mono-tech text-[12px] font-semibold ${FAMILY_COLOR[agent.provider_family]}`}>
                        {agent.model_family}
                      </span>
                    </div>
                    <p className="text-[13.5px] font-medium text-[var(--text-secondary)] mt-0.5">
                      {agent.display_name}
                    </p>
                  </div>
                  <StatusIndicator label={agent.enabled ? agent.status : 'DISABLED'} level={statusLevel} />
                </div>

                {/* Transport & Endpoint */}
                <div className="pt-2.5 border-t border-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12.5px]">
                  <div className="min-w-0">
                    <div className="text-[11.5px] text-[var(--text-muted)]">Transport</div>
                    <div className="font-mono-tech text-[var(--text-primary)] mt-0.5 break-all">
                      {agent.transport}
                      {agent.return_immediately && (
                        <span className="text-[var(--accent-kicker)] ml-1.5">· return_immediately: true</span>
                      )}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11.5px] text-[var(--text-muted)]">Endpoint</div>
                    <div className="font-mono-tech text-[var(--text-secondary)] mt-0.5 truncate" title={agent.endpoint}>
                      {agent.endpoint}
                    </div>
                  </div>
                </div>

                {/* Roles, Permissions, Tools (Clean Unboxed Metadata) */}
                <div className="space-y-2 text-[12.5px]">
                  <div>
                    <span className="text-[var(--text-muted)] mr-2">Roles:</span>
                    <span className="font-mono-tech text-[var(--text-primary)]">
                      {agent.roles.join(' · ')}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] mr-2">Permissions:</span>
                    <span className="font-mono-tech text-[var(--text-secondary)]">
                      {agent.permissions.join(' · ')}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] mr-2">Tools:</span>
                    <span className="font-mono-tech text-[var(--text-secondary)]">
                      {agent.tools.join(' · ')}
                    </span>
                  </div>
                </div>

                {/* Isolation Contract */}
                <div className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12px] space-y-1">
                  <div className="font-semibold text-[var(--text-primary)]">
                    Hợp đồng cách ly (isolation_contract)
                  </div>
                  <div className="font-mono-tech text-[11.5px] text-[var(--text-secondary)] flex flex-wrap gap-x-3 gap-y-1">
                    <span className={agent.isolation_contract.task_in_artifact_out_only ? 'text-[var(--status-ok)]' : 'text-[var(--status-danger)]'}>
                      task_in_artifact_out_only: {String(agent.isolation_contract.task_in_artifact_out_only)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={agent.isolation_contract.no_shared_internal_tools ? 'text-[var(--status-ok)]' : 'text-[var(--status-danger)]'}>
                      no_shared_internal_tools: {String(agent.isolation_contract.no_shared_internal_tools)}
                    </span>
                  </div>
                </div>

                {/* Validation result if checked */}
                {result && (
                  <div
                    data-testid={`agent-card-validation-${agent.actor_id}`}
                    className={`p-3 border text-[12.5px] space-y-2 ${
                      result.valid
                        ? 'border-[var(--status-ok)] bg-[var(--status-ok-bg)]'
                        : 'border-[var(--status-danger)] bg-[var(--status-danger-bg)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5">
                        {result.valid ? (
                          <CheckCircle2 className="w-4 h-4 text-[var(--status-ok)]" />
                        ) : (
                          <XCircle className="w-4 h-4 text-[var(--status-danger)]" />
                        )}
                        <span>
                          {result.valid ? 'Hợp chuẩn A2A JSON' : 'Phát hiện lỗi chuẩn A2A'}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedJsonId((cur) => (cur === agent.actor_id ? null : agent.actor_id))
                        }
                        className="font-mono-tech text-[11.5px] underline text-[var(--text-primary)] cursor-pointer"
                      >
                        {expandedJsonId === agent.actor_id ? 'Ẩn JSON' : 'Xem /.well-known/agent-card.json'}
                      </button>
                    </div>
                    <div className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
                      Nguồn: {result.source === 'LIVE_ENDPOINT' ? 'Live Endpoint' : 'Schema Validator (Demo)'} ·{' '}
                      {result.checks.filter((c) => c.passed).length}/{result.checks.length} tiêu chí đạt
                    </div>
                    {expandedJsonId === agent.actor_id && (
                      <pre className="p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[11px] text-[var(--text-primary)] overflow-x-auto max-h-56">
                        {JSON.stringify(result.raw_card, null, 2)}
                      </pre>
                    )}
                  </div>
                )}
              </div>

              {/* Card Action Footer */}
              <div className="mt-4 pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
                <span className="font-mono-tech text-[11.5px] text-[var(--text-muted)] truncate">
                  {agent.agent_card_url}
                </span>
                <button
                  type="button"
                  data-testid={`validate-card-${agent.actor_id}`}
                  onClick={() => void handleValidate(agent.actor_id)}
                  disabled={isChecking}
                  className="h-8 px-3 border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[12px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>{isChecking ? 'Đang kiểm tra...' : 'Kiểm tra chuẩn A2A'}</span>
                </button>
              </div>
            </SpotlightCard>
          );
        })}
      </div>
    </div>
  );
};

/* ============================================================================
   TAB 2 · CHAT & STREAM (JSON-RPC SendMessage / GetTask + Attachment + Artifact)
   ============================================================================ */

export const ChatStreamTab: React.FC = () => {
  const { mode, dataset, recordRpcArtifact } = useA2AProtocol();
  const [selectedActorId, setSelectedActorId] = useState<string>('OPENCLAW_EXEC');
  const [method, setMethod] = useState<'SendMessage' | 'GetTask'>('SendMessage');
  const [returnImmediately, setReturnImmediately] = useState<boolean>(true);
  const [workId, setWorkId] = useState<string>('WORK-2026-1206-A2A02');
  const [messageText, setMessageText] = useState<string>(
    'Kiểm tra trạng thái sức khỏe gateway OpenClaw và xuất báo cáo Artifact JSON theo chuẩn isolation_contract.'
  );
  const [attachedName, setAttachedName] = useState<string | null>(null);
  const [attachedJsonText, setAttachedJsonText] = useState<string>('');
  const [attachError, setAttachError] = useState<string | null>(null);

  const [isStreaming, setIsStreaming] = useState(false);
  const [streamChunks, setStreamChunks] = useState<string[]>([]);
  const [requestPreview, setRequestPreview] = useState<Record<string, unknown> | null>(null);
  const [artifactJson, setArtifactJson] = useState<Record<string, unknown> | null>(null);
  const [responseNote, setResponseNote] = useState<string | null>(null);
  const [copiedArtifact, setCopiedArtifact] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedAgent = useMemo(
    () => dataset.agents.find((a) => a.actor_id === selectedActorId) ?? dataset.agents[0],
    [dataset.agents, selectedActorId]
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      setAttachedName(file.name);
      setAttachedJsonText(content);
    };
    reader.readAsText(file);
  };

  const handleLoadSampleJson = () => {
    setAttachError(null);
    setAttachedName('task_envelope_sample.json');
    setAttachedJsonText(
      JSON.stringify(
        {
          scope: 'GRP-EXEC-CORE',
          max_hop: 4,
          require_gp07: true,
          target_endpoint: selectedAgent?.endpoint ?? 'http://127.0.0.1:18789/a2a/v1',
        },
        null,
        2
      )
    );
  };

  const handleSendRpc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAgent) return;
    if (method === 'SendMessage' && !messageText.trim()) return;

    let parsedAttachment: Record<string, unknown> | null = null;
    if (attachedJsonText.trim()) {
      try {
        const raw = JSON.parse(attachedJsonText);
        parsedAttachment = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : { value: raw };
        setAttachError(null);
      } catch {
        setAttachError('Nội dung đính kèm không phải JSON hợp lệ — vui lòng kiểm tra cú pháp.');
        return;
      }
    }

    setIsStreaming(true);
    setStreamChunks([]);
    setArtifactJson(null);
    setResponseNote(null);

    const res = await executeA2AJsonRpc({
      mode,
      agent: selectedAgent,
      method,
      workId: workId.trim() || 'WORK-2026-1206-A2A02',
      messageText: messageText.trim(),
      returnImmediately,
      attachedJson: parsedAttachment,
    });

    setRequestPreview(res.requestBody);
    setResponseNote(res.note);

    // Progressive streaming rendering
    for (let i = 0; i < res.chunks.length; i += 1) {
      await new Promise((r) => window.setTimeout(r, 110));
      setStreamChunks((prev) => [...prev, res.chunks[i]]);
    }

    setArtifactJson(res.artifactJson);
    recordRpcArtifact({
      actorId: selectedAgent.actor_id,
      workId: workId.trim() || 'WORK-2026-1206-A2A02',
      method,
      latencyMs: res.latencyMs,
      artifactJson: res.artifactJson,
    });
    setIsStreaming(false);
  };

  const handleCopyArtifact = () => {
    if (!artifactJson) return;
    navigator.clipboard?.writeText(JSON.stringify(artifactJson, null, 2)).catch(() => {});
    setCopiedArtifact(true);
    window.setTimeout(() => setCopiedArtifact(false), 1600);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      {/* Left: JSON-RPC Request Builder */}
      <form
        onSubmit={(e) => void handleSendRpc(e)}
        className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-4"
      >
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)]">
          <h3 className="font-display text-[14.5px] font-bold text-[var(--text-primary)]">
            Gửi lệnh JSON-RPC 2.0
          </h3>
          <span className="font-mono-tech text-[11.5px] text-[var(--text-muted)]">
            {selectedAgent?.endpoint}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[var(--text-secondary)]">AI đích (Actor)</span>
            <select
              value={selectedActorId}
              onChange={(e) => setSelectedActorId(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-strong)] text-[13px] font-mono-tech text-[var(--text-primary)]"
            >
              {dataset.agents.map((a) => (
                <option key={a.actor_id} value={a.actor_id}>
                  {a.actor_id} ({a.transport})
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1">
            <span className="text-[12px] font-semibold text-[var(--text-secondary)] block">Phương thức RPC</span>
            <div className="grid grid-cols-2 h-9 border border-[var(--border-strong)] bg-[var(--bg-canvas)] p-0.5">
              <button
                type="button"
                onClick={() => setMethod('SendMessage')}
                className={`text-[12px] font-mono-tech font-semibold cursor-pointer ${
                  method === 'SendMessage'
                    ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                SendMessage
              </button>
              <button
                type="button"
                onClick={() => setMethod('GetTask')}
                className={`text-[12px] font-mono-tech font-semibold cursor-pointer ${
                  method === 'GetTask'
                    ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                GetTask
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[var(--text-secondary)]">WORK ID / Task ID</span>
            <input
              type="text"
              value={workId}
              onChange={(e) => setWorkId(e.target.value)}
              className="w-full h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13px] font-mono-tech text-[var(--text-primary)]"
            />
          </label>

          <label className="flex items-center gap-2 h-9 px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={returnImmediately}
              onChange={(e) => setReturnImmediately(e.target.checked)}
              className="accent-[var(--accent-primary)]"
            />
            <span className="font-mono-tech text-[12px] text-[var(--text-primary)]">
              returnImmediately: true
            </span>
          </label>
        </div>

        {method === 'SendMessage' && (
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Nội dung nhiệm vụ (Task-In)</span>
            <textarea
              rows={3}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Nhập chỉ thị gửi tới AI..."
              className="w-full p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)] leading-relaxed resize-y"
            />
          </label>
        )}

        {/* File / JSON Attachment */}
        <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[12px] font-semibold text-[var(--text-secondary)]">
              Đính kèm File / JSON (tùy chọn)
            </span>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.txt"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="h-7 px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
              >
                <Paperclip className="w-3 h-3" />
                <span>Chọn file</span>
              </button>
              <button
                type="button"
                onClick={handleLoadSampleJson}
                className="h-7 px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
              >
                <FileJson className="w-3 h-3" />
                <span>Chèn JSON mẫu</span>
              </button>
              {attachedJsonText && (
                <button
                  type="button"
                  onClick={() => {
                    setAttachedJsonText('');
                    setAttachedName(null);
                    setAttachError(null);
                  }}
                  className="text-[11.5px] text-[var(--status-danger)] hover:underline cursor-pointer"
                >
                  Xóa
                </button>
              )}
            </div>
          </div>

          {attachedName && (
            <div className="font-mono-tech text-[11.5px] text-[var(--data-cyan)]">
              Tệp đính kèm: {attachedName}
            </div>
          )}

          <textarea
            rows={3}
            value={attachedJsonText}
            onChange={(e) => setAttachedJsonText(e.target.value)}
            placeholder='{"scope": "GRP-EXEC-CORE", "priority": "P1"}'
            className="w-full p-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[11.5px] text-[var(--text-primary)]"
          />
          {attachError && <p className="text-[12px] text-[var(--status-danger)]">{attachError}</p>}
        </div>

        <button
          type="submit"
          data-testid="a2a-rpc-send-btn"
          disabled={isStreaming}
          className="w-full h-10 px-4 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] font-bold text-[13px] inline-flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
          <span>{isStreaming ? 'Đang truyền stream...' : `Gửi ${method} tới ${selectedAgent?.actor_id}`}</span>
        </button>
      </form>

      {/* Right: Live Streaming Console + Returned Artifact JSON */}
      <div className="lg:col-span-7 space-y-4">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
            <h3 className="font-display text-[14.5px] font-bold text-[var(--text-primary)]">
              Phản hồi Streaming từng phần
            </h3>
            {isStreaming && <StatusIndicator label="STREAMING" level="accent" />}
            {!isStreaming && streamChunks.length > 0 && <StatusIndicator label="HOÀN TẤT" level="nominal" />}
          </div>

          {responseNote && (
            <p className="text-[12.5px] text-[var(--text-secondary)]">{responseNote}</p>
          )}

          <div
            data-testid="a2a-stream-output"
            className="bg-[var(--bg-canvas)] border border-[var(--border-hairline)] p-3 font-mono-tech text-[12px] space-y-2 min-h-[132px]"
          >
            {streamChunks.length === 0 ? (
              <div className="text-[var(--text-muted)]">
                Chưa có luồng dữ liệu. Nhấn nút “Gửi SendMessage” để kiểm thử streaming JSON-RPC và xem Artifact JSON trả về.
              </div>
            ) : (
              streamChunks.map((chunk, idx) => (
                <div key={idx} className="text-[var(--text-primary)] leading-relaxed">
                  <span className="text-[var(--text-muted)] mr-2 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  {chunk}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Returned Artifact JSON */}
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
            <h3 className="font-display text-[14.5px] font-bold text-[var(--text-primary)]">
              Artifact JSON trả về
            </h3>
            {artifactJson && (
              <button
                type="button"
                onClick={handleCopyArtifact}
                className="h-7 px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11.5px] text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedArtifact ? <Check className="w-3.5 h-3.5 text-[var(--status-ok)]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedArtifact ? 'Đã sao chép' : 'Sao chép JSON'}</span>
              </button>
            )}
          </div>

          {artifactJson ? (
            <pre
              data-testid="a2a-artifact-json"
              className="p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[11.5px] text-[var(--text-primary)] overflow-x-auto max-h-72"
            >
              {JSON.stringify(artifactJson, null, 2)}
            </pre>
          ) : (
            <div className="text-[12.5px] text-[var(--text-muted)] py-4">
              Artifact-Out sẽ hiển thị tại đây ngay sau khi phiên streaming kết thúc.
            </div>
          )}

          {requestPreview && (
            <details className="pt-2 border-t border-[var(--border-hairline)]">
              <summary className="text-[12px] font-semibold text-[var(--text-secondary)] cursor-pointer">
                Xem gói tin JSON-RPC Request đã gửi
              </summary>
              <pre className="mt-2 p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[11px] text-[var(--text-secondary)] overflow-x-auto max-h-56">
                {JSON.stringify(requestPreview, null, 2)}
              </pre>
            </details>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   TAB 3 · TASKS & PUSH NOTIFICATIONS + DLQ (/a2a/live/dlq)
   ============================================================================ */

export const TasksPushTab: React.FC = () => {
  const { dataset, pushConfig, cancelTask, retryDlq, updatePushConfig, testPushWebhook } = useA2AProtocol();
  const [stateFilter, setStateFilter] = useState<'ALL' | A2ATaskState>('ALL');

  const filteredTasks = useMemo(() => {
    if (stateFilter === 'ALL') return dataset.tasks;
    return dataset.tasks.filter((t) => t.state === stateFilter);
  }, [dataset.tasks, stateFilter]);

  const mapTaskLevel = (state: A2ATaskState) => {
    if (state === 'ACCEPTED' || state === 'VERIFIED') return 'nominal' as const;
    if (state === 'TASK_STATE_WORKING') return 'warning' as const;
    if (state === 'TASK_STATE_COMPLETED') return 'accent' as const;
    return 'critical' as const;
  };

  return (
    <div className="space-y-5">
      {/* Task Ledger by WORK ID */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
          <div>
            <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Bảng tác vụ A2A theo WORK ID
            </h3>
            <p className="text-[12.5px] text-[var(--text-secondary)]">
              Theo dõi vòng đời TASK_STATE_WORKING → TASK_STATE_COMPLETED → VERIFIED → ACCEPTED và hủy nóng tác vụ đang chạy.
            </p>
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            {(['ALL', 'TASK_STATE_WORKING', 'TASK_STATE_COMPLETED', 'VERIFIED', 'ACCEPTED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStateFilter(st)}
                className={`h-8 px-2.5 text-[11.5px] font-mono-tech border transition-colors cursor-pointer whitespace-nowrap ${
                  stateFilter === st
                    ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)] font-semibold'
                    : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
                }`}
              >
                {st === 'ALL' ? 'Tất cả' : st.replace('TASK_STATE_', '')}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[11.5px] font-mono-tech text-[var(--text-muted)]">
                <th className="py-2 pr-3">WORK ID / Task</th>
                <th className="py-2 pr-3">Nhiệm vụ</th>
                <th className="py-2 pr-3">Định tuyến</th>
                <th className="py-2 pr-3">Trạng thái</th>
                <th className="py-2 pr-3 text-right">Thời lượng</th>
                <th className="py-2 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] text-[13px]">
              {filteredTasks.map((task) => (
                <tr key={task.task_id} data-testid={`task-row-${task.task_id}`} className="hover:bg-[var(--bg-hover)]">
                  <td className="py-2.5 pr-3 align-top">
                    <div className="font-mono-tech text-[12px] font-bold text-[var(--text-primary)]">
                      {task.work_id}
                    </div>
                    <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                      {task.task_id} · Hop {task.hop}/4
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 align-top max-w-[300px]">
                    <div className="text-[var(--text-primary)] leading-snug">{task.title}</div>
                    {task.artifact_id && (
                      <div className="font-mono-tech text-[11px] text-[var(--data-cyan)] mt-0.5">
                        Artifact: {task.artifact_id}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 align-top font-mono-tech text-[12px] text-[var(--text-secondary)] whitespace-nowrap">
                    {task.from_actor} → {task.to_actor}
                  </td>
                  <td className="py-2.5 pr-3 align-top">
                    <StatusIndicator label={task.state} level={mapTaskLevel(task.state)} />
                  </td>
                  <td className="py-2.5 pr-3 align-top text-right font-mono-tech text-[12px] tabular-nums text-[var(--text-secondary)]">
                    {formatDurationMs(task.duration_ms)}
                  </td>
                  <td className="py-2.5 align-top text-right">
                    {task.state === 'TASK_STATE_WORKING' ? (
                      <button
                        type="button"
                        data-testid={`cancel-task-${task.task_id}`}
                        onClick={() => cancelTask(task.task_id)}
                        className="h-7 px-2.5 border border-[var(--status-danger)] text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] text-[12px] font-semibold whitespace-nowrap cursor-pointer"
                      >
                        Hủy Task
                      </button>
                    ) : (
                      <span className="font-mono-tech text-[11.5px] text-[var(--text-muted)]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Push / Webhook Config + DLQ Error Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Push / Webhook Config */}
        <div className="lg:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
            <h3 className="font-display text-[14.5px] font-bold text-[var(--text-primary)] inline-flex items-center gap-2">
              <Bell className="w-4 h-4 text-[var(--accent-primary)]" />
              <span>Cấu hình Push / Webhook</span>
            </h3>
            <label className="inline-flex items-center gap-1.5 text-[12px] cursor-pointer">
              <input
                type="checkbox"
                checked={pushConfig.enabled}
                onChange={(e) => updatePushConfig({ enabled: e.target.checked })}
                className="accent-[var(--accent-primary)]"
              />
              <span>{pushConfig.enabled ? 'Đang bật' : 'Đã tắt'}</span>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Webhook Endpoint URL</span>
            <input
              type="text"
              value={pushConfig.webhook_url}
              onChange={(e) => updatePushConfig({ webhook_url: e.target.value })}
              className="w-full h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Header xác thực</span>
            <input
              type="text"
              value={pushConfig.auth_header}
              onChange={(e) => updatePushConfig({ auth_header: e.target.value })}
              className="w-full h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
            />
          </label>

          <div className="text-[12px] text-[var(--text-secondary)]">
            Sự kiện đăng ký:{' '}
            <span className="font-mono-tech text-[var(--text-primary)]">{pushConfig.events.join(' · ')}</span>
          </div>

          <button
            type="button"
            onClick={testPushWebhook}
            className="h-8 px-3 border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[12px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
            <span>Gửi Ping kiểm thử Webhook</span>
          </button>

          {pushConfig.last_test_status && (
            <div className="p-2.5 border border-[var(--status-ok)] bg-[var(--status-ok-bg)] font-mono-tech text-[11.5px] text-[var(--text-primary)]">
              {pushConfig.last_test_status}
            </div>
          )}
        </div>

        {/* DLQ Error Queue */}
        <div className="lg:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-hairline)]">
            <div>
              <h3 className="font-display text-[14.5px] font-bold text-[var(--text-primary)]">
                Hàng đợi lỗi Dead Letter Queue (/a2a/live/dlq)
              </h3>
              <p className="text-[12px] text-[var(--text-muted)]">
                Các tác vụ lỗi quá hạn hoặc hết fencing token cần điều phối viên nhấn Retry để khôi phục.
              </p>
            </div>
            <span className="font-mono-tech text-[12px] font-bold tabular-nums text-[var(--status-danger)]">
              {dataset.dlq.length} mục
            </span>
          </div>

          {dataset.dlq.length === 0 ? (
            <div className="p-6 border border-dashed border-[var(--border-hairline)] text-center text-[13px] text-[var(--status-ok)]">
              Hàng đợi DLQ trống — không còn tác vụ lỗi tồn đọng.
            </div>
          ) : (
            <div className="space-y-2.5">
              {dataset.dlq.map((item) => (
                <div
                  key={item.dlq_id}
                  data-testid={`dlq-item-${item.dlq_id}`}
                  className="p-3 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap font-mono-tech text-[12px]">
                      <span className="font-bold text-[var(--status-danger)]">{item.dlq_id}</span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="text-[var(--text-primary)]">{item.work_id}</span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="text-[var(--accent-kicker)]">{item.actor_id}</span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="text-[var(--status-warn)]">{item.error_code}</span>
                    </div>
                    <p className="text-[12.5px] text-[var(--text-secondary)] leading-snug">{item.reason}</p>
                    <div className="font-mono-tech text-[11px] text-[var(--text-muted)] tabular-nums">
                      Đã thử lại: {item.retry_count} lần · Lỗi lúc: {item.failed_at}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`retry-dlq-${item.dlq_id}`}
                    onClick={() => retryDlq(item.dlq_id)}
                    className="h-8 px-3 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[12px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   TAB 4 · AUTH & GUARDRAILS (Bearer Token, Fail-Closed Firewall, File Locks)
   ============================================================================ */

export const AuthGuardrailsTab: React.FC = () => {
  const { dataset, simulateFailClosedProbe } = useA2AProtocol();
  const [revealToken, setRevealToken] = useState(false);

  return (
    <div className="space-y-5">
      {/* Bearer Token Status Card */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[var(--accent-primary)]" />
            <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)]">
              Trạng thái Bearer Token ({dataset.tokenStatus.token_name})
            </h3>
          </div>
          <StatusIndicator label={dataset.tokenStatus.status} level="nominal" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-[12.5px]">
          <div className="md:col-span-2 space-y-1">
            <div className="text-[11.5px] text-[var(--text-muted)]">Token định danh Bridge</div>
            <div className="flex items-center gap-2">
              <code className="px-2.5 py-1.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)] truncate">
                {revealToken ? 'ronsho_live_a2a_exec_core_99b8d4c17f9c' : dataset.tokenStatus.masked_preview}
              </code>
              <button
                type="button"
                onClick={() => setRevealToken((v) => !v)}
                aria-label={revealToken ? 'Ẩn token' : 'Hiện token'}
                className="h-8 w-8 inline-flex items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] cursor-pointer"
              >
                {revealToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div>
            <div className="text-[11.5px] text-[var(--text-muted)]">Cơ chế Fail-Closed</div>
            <div className="font-mono-tech font-bold text-[var(--status-ok)] mt-1">
              {dataset.tokenStatus.fail_closed_mode ? 'ENFORCED (BẮT BUỘC)' : 'DISABLED'}
            </div>
            <div className="text-[11.5px] text-[var(--text-muted)] mt-0.5">
              Client lạ → UNKNOWN_CLIENT / READ_ONLY
            </div>
          </div>

          <div>
            <div className="text-[11.5px] text-[var(--text-muted)]">Phạm vi quyền (Scopes)</div>
            <div className="font-mono-tech text-[11.5px] text-[var(--text-primary)] mt-1">
              {dataset.tokenStatus.scopes.join(' · ')}
            </div>
            <div className="font-mono-tech text-[11px] text-[var(--text-muted)] mt-0.5">
              Hạn: {dataset.tokenStatus.expires_at}
            </div>
          </div>
        </div>
      </div>

      {/* Fail-Closed Firewall Log */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
          <div>
            <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)] inline-flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[var(--status-danger)]" />
              <span>Tường lửa Fail-Closed (Hạ quyền Client lạ)</span>
            </h3>
            <p className="text-[12.5px] text-[var(--text-secondary)]">
              Mọi kết nối thiếu a2a-ronsho.token hoặc ngoài GRP-EXEC-CORE đều bị hạ về UNKNOWN_CLIENT / READ_ONLY.
            </p>
          </div>
          <button
            type="button"
            data-testid="simulate-fail-closed-btn"
            onClick={simulateFailClosedProbe}
            className="h-8 px-3 border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[12px] font-semibold text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
          >
            Giả lập kiểm thử Client lạ
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[740px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[11.5px] font-mono-tech text-[var(--text-muted)]">
                <th className="py-2 pr-3">Mã / Thời gian</th>
                <th className="py-2 pr-3">Client tự xưng & IP</th>
                <th className="py-2 pr-3">Quyền sau hạ cấp</th>
                <th className="py-2 pr-3">Đích truy cập</th>
                <th className="py-2">Diễn giải tường lửa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] text-[12.5px]">
              {dataset.firewallEvents.map((ev) => (
                <tr key={ev.event_id} className="hover:bg-[var(--bg-hover)]">
                  <td className="py-2.5 pr-3 align-top font-mono-tech">
                    <div className="font-bold text-[var(--text-primary)]">{ev.event_id}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{ev.timestamp}</div>
                  </td>
                  <td className="py-2.5 pr-3 align-top font-mono-tech">
                    <div className="text-[var(--text-primary)]">{ev.claimed_client}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{ev.source_ip}</div>
                  </td>
                  <td className="py-2.5 pr-3 align-top">
                    <StatusIndicator
                      label={`${ev.downgraded_identity} / ${ev.enforced_permission}`}
                      level={ev.action === 'BLOCKED_MUTATION' ? 'critical' : 'warning'}
                    />
                  </td>
                  <td className="py-2.5 pr-3 align-top font-mono-tech text-[12px] text-[var(--text-secondary)]">
                    {ev.attempted_route}
                  </td>
                  <td className="py-2.5 align-top text-[var(--text-secondary)] max-w-[300px]">
                    {ev.reason}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* File Lock Table (/a2a/live/locks) */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
          <div>
            <h3 className="font-display text-[15px] font-bold text-[var(--text-primary)] inline-flex items-center gap-2">
              <Lock className="w-4 h-4 text-[var(--data-cyan)]" />
              <span>Bảng khóa file chống ghi đè (/a2a/live/locks)</span>
            </h3>
            <p className="text-[12.5px] text-[var(--text-secondary)]">
              Cấp phát theo thứ tự FCFS kèm fencing_token đơn điệu tăng dần, ngăn xung đột ghi đè giữa các AI.
            </p>
          </div>
          <span className="font-mono-tech text-[12px] font-bold tabular-nums text-[var(--data-cyan)]">
            {dataset.locks.filter((l) => l.status === 'ACTIVE').length} ACTIVE
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[740px]">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[11.5px] font-mono-tech text-[var(--text-muted)]">
                <th className="py-2 pr-3">Lock ID / Phạm vi tệp</th>
                <th className="py-2 pr-3">WORK ID</th>
                <th className="py-2 pr-3">Chủ khóa (Actor)</th>
                <th className="py-2 pr-3">fencing_token</th>
                <th className="py-2 pr-3 text-right">TTL</th>
                <th className="py-2 text-right">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)] text-[12.5px]">
              {dataset.locks.map((lck) => (
                <tr key={lck.lock_id} className="hover:bg-[var(--bg-hover)]">
                  <td className="py-2.5 pr-3 align-top font-mono-tech">
                    <div className="font-bold text-[var(--text-primary)]">{lck.scope_path}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{lck.lock_id} · FCFS #{lck.fcfs_rank}</div>
                  </td>
                  <td className="py-2.5 pr-3 align-top font-mono-tech text-[var(--text-secondary)]">
                    {lck.work_id}
                  </td>
                  <td className="py-2.5 pr-3 align-top font-mono-tech font-semibold text-[var(--accent-kicker)]">
                    {lck.owner_actor_id}
                  </td>
                  <td className="py-2.5 pr-3 align-top font-mono-tech font-bold text-[var(--data-cyan)]">
                    {lck.fencing_token}
                  </td>
                  <td className="py-2.5 pr-3 align-top text-right font-mono-tech tabular-nums text-[var(--text-secondary)]">
                    {lck.ttl_seconds}s
                  </td>
                  <td className="py-2.5 align-top text-right">
                    <StatusIndicator label={lck.status} level={lck.status === 'ACTIVE' ? 'nominal' : 'unknown'} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   TAB 5 · TRAFFIC LOG (/a2a/live/wire, /verdicts VRF-*, /artifacts + JSON Drawer)
   ============================================================================ */

interface RawDrawerPayload {
  title: string;
  subtitle: string;
  endpoint: string;
  json: Record<string, unknown>;
}

export const TrafficLogTab: React.FC = () => {
  const { dataset } = useA2AProtocol();
  const [category, setCategory] = useState<'ALL' | 'WIRE' | 'VERDICTS' | 'ARTIFACTS'>('ALL');
  const [workFilter, setWorkFilter] = useState('');
  const [actorFilter, setActorFilter] = useState('ALL');
  const [drawerItem, setDrawerItem] = useState<RawDrawerPayload | null>(null);
  const [copiedDrawer, setCopiedDrawer] = useState(false);

  const actorOptions = useMemo(
    () => Array.from(new Set(dataset.agents.map((a) => a.actor_id))),
    [dataset.agents]
  );

  const unifiedRows = useMemo(() => {
    const q = workFilter.trim().toLowerCase();

    const wireRows = dataset.wireEvents.map((w) => ({
      id: w.event_id,
      kind: 'WIRE' as const,
      timestamp: w.timestamp,
      workId: w.work_id,
      actors: `${w.from_actor} → ${w.to_actor}`,
      actorList: [w.from_actor, w.to_actor],
      summary: `${w.method} (${w.transport}) · Hop ${w.hop}/4 · HTTP ${w.status_code} · ${w.latency_ms}ms`,
      endpoint: '/a2a/live/wire',
      json: w as unknown as Record<string, unknown>,
    }));

    const verdictRows = dataset.verdicts.map((v) => ({
      id: v.verdict_id,
      kind: 'VERDICTS' as const,
      timestamp: v.issued_at,
      workId: v.work_id,
      actors: `${v.builder_actor} → ${v.verifier_actor}`,
      actorList: [v.builder_actor, v.verifier_actor],
      summary: `[GP-07 ${v.verdict}] ${v.summary}`,
      endpoint: '/a2a/live/verdicts',
      json: v.raw,
    }));

    const artifactRows = dataset.artifacts.map((a) => ({
      id: a.artifact_id,
      kind: 'ARTIFACTS' as const,
      timestamp: a.created_at,
      workId: a.work_id,
      actors: a.producer_actor,
      actorList: [a.producer_actor],
      summary: `${a.summary} (${a.size_bytes}B · SHA ${a.sha256.slice(0, 10)}…)`,
      endpoint: '/a2a/live/artifacts',
      json: a.data,
    }));

    return [...wireRows, ...verdictRows, ...artifactRows]
      .filter((row) => {
        if (category !== 'ALL' && row.kind !== category) return false;
        if (actorFilter !== 'ALL' && !row.actorList.includes(actorFilter)) return false;
        if (q && !`${row.workId} ${row.id} ${row.summary} ${row.actors}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [actorFilter, category, dataset.artifacts, dataset.verdicts, dataset.wireEvents, workFilter]);

  const handleCopyDrawer = () => {
    if (!drawerItem) return;
    navigator.clipboard?.writeText(JSON.stringify(drawerItem.json, null, 2)).catch(() => {});
    setCopiedDrawer(true);
    window.setTimeout(() => setCopiedDrawer(false), 1600);
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 flex-wrap">
          {(
            [
              { id: 'ALL', label: `Tất cả (${dataset.wireEvents.length + dataset.verdicts.length + dataset.artifacts.length})` },
              { id: 'WIRE', label: `Wire (${dataset.wireEvents.length})` },
              { id: 'VERDICTS', label: `Verdicts VRF-* (${dataset.verdicts.length})` },
              { id: 'ARTIFACTS', label: `Artifacts (${dataset.artifacts.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`h-8 px-3 text-[12px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                category === tab.id
                  ? 'bg-[var(--filter-active-bg)] text-[var(--filter-active-ink)] border-[var(--filter-active-bg)]'
                  : 'bg-[var(--bg-canvas)] text-[var(--text-secondary)] border-[var(--border-hairline)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              data-testid="traffic-work-filter"
              value={workFilter}
              onChange={(e) => setWorkFilter(e.target.value)}
              placeholder="Lọc theo WORK ID / VRF-*..."
              className="h-8 pl-8 pr-2.5 w-52 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
            />
          </div>

          <select
            aria-label="Lọc theo actor_id"
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
            className="h-8 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)]"
          >
            <option value="ALL">Mọi actor_id</option>
            {actorOptions.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Traffic Table */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead>
            <tr className="border-b border-[var(--border-hairline)] text-[11.5px] font-mono-tech text-[var(--text-muted)]">
              <th className="py-2.5 px-3">Mã bản ghi / Kênh</th>
              <th className="py-2.5 px-3">WORK ID</th>
              <th className="py-2.5 px-3">Actor</th>
              <th className="py-2.5 px-3">Tóm tắt gói tin / Biên lai</th>
              <th className="py-2.5 px-3 text-right">JSON gốc</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-hairline)] text-[12.5px]">
            {unifiedRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[var(--text-muted)]">
                  Không tìm thấy gói tin hoặc biên lai khớp bộ lọc.
                </td>
              </tr>
            ) : (
              unifiedRows.map((row) => (
                <tr key={`${row.kind}-${row.id}`} className="hover:bg-[var(--bg-hover)]">
                  <td className="py-2.5 px-3 align-top font-mono-tech whitespace-nowrap">
                    <div className="font-bold text-[var(--text-primary)]">{row.id}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{row.endpoint}</div>
                  </td>
                  <td className="py-2.5 px-3 align-top font-mono-tech text-[var(--data-cyan)] whitespace-nowrap">
                    {row.workId}
                  </td>
                  <td className="py-2.5 px-3 align-top font-mono-tech text-[var(--text-secondary)] whitespace-nowrap">
                    {row.actors}
                  </td>
                  <td className="py-2.5 px-3 align-top text-[var(--text-primary)] leading-snug max-w-[380px]">
                    {row.summary}
                  </td>
                  <td className="py-2.5 px-3 align-top text-right">
                    <button
                      type="button"
                      data-testid={`open-json-${row.id}`}
                      onClick={() =>
                        setDrawerItem({
                          title: row.id,
                          subtitle: `${row.workId} · ${row.actors}`,
                          endpoint: row.endpoint,
                          json: row.json,
                        })
                      }
                      className="h-7 px-2.5 border border-[var(--border-strong)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-elevated)] font-mono-tech text-[11.5px] text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <FileJson className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      <span>Xem JSON</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Slide-Over Raw JSON Drawer */}
      {drawerItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`JSON gốc ${drawerItem.title}`}
          data-testid="traffic-json-drawer"
          className="fixed inset-0 z-50 flex justify-end"
        >
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setDrawerItem(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-xl bg-[var(--bg-surface)] border-l border-[var(--border-strong)] h-full flex flex-col shadow-2xl">
            <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-mono-tech text-[11.5px] text-[var(--accent-kicker)]">
                  {drawerItem.endpoint}
                </div>
                <h3 className="font-mono-tech text-[16px] font-bold text-[var(--text-primary)] truncate mt-0.5">
                  {drawerItem.title}
                </h3>
                <p className="font-mono-tech text-[12px] text-[var(--text-secondary)] truncate">
                  {drawerItem.subtitle}
                </p>
              </div>
              <button
                type="button"
                data-testid="close-json-drawer"
                onClick={() => setDrawerItem(null)}
                aria-label="Đóng ngăn xem JSON"
                className="w-8 h-8 inline-flex items-center justify-center border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex-1 overflow-y-auto space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[var(--text-secondary)]">
                  Payload JSON nguyên bản
                </span>
                <button
                  type="button"
                  onClick={handleCopyDrawer}
                  className="h-7 px-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[11.5px] text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedDrawer ? <Check className="w-3.5 h-3.5 text-[var(--status-ok)]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedDrawer ? 'Đã sao chép' : 'Sao chép JSON'}</span>
                </button>
              </div>

              <pre className="p-4 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12px] text-[var(--text-primary)] overflow-x-auto leading-relaxed">
                {JSON.stringify(drawerItem.json, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
