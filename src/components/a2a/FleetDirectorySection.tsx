import React, { useState } from 'react';
import { Activity, Edit3, Plus, Power, ShieldCheck, Trash2, X } from 'lucide-react';
import { useA2AProtocol } from '../../state/A2AProtocolContext';
import { StatusIndicator } from '../ui/Primitives';
import { SpotlightCard } from '../editorial/EditorialKit';
import type { A2AAgentCard, A2AAgentStatus, A2AProviderFamily } from '../../types/a2a';

interface AgentFormState {
  actor_id: string;
  display_name: string;
  model_family: string;
  provider_family: A2AProviderFamily;
  transport: string;
  endpoint: string;
  rolesText: string;
  permissionsText: string;
  toolsText: string;
  status: A2AAgentStatus;
  return_immediately: boolean;
}

const EMPTY_FORM: AgentFormState = {
  actor_id: '',
  display_name: '',
  model_family: 'GOOGLE_GEMINI',
  provider_family: 'Google',
  transport: 'BRIDGE_QUEUE',
  endpoint: 'bridge://queue/custom_worker',
  rolesText: 'SPECIALIST, BUILDER',
  permissionsText: 'READ_TASK_ENVELOPE, EMIT_ARTIFACT',
  toolsText: 'a2a.send_message, artifact.emit_json',
  status: 'ONLINE',
  return_immediately: false,
};

const FAMILY_STYLE: Record<A2AProviderFamily, { label: string; colorClass: string; gpNote: string }> = {
  Google: {
    label: 'Họ Google',
    colorClass: 'text-[var(--data-cyan)]',
    gpNote: 'Cần họ OpenAI/Multi kiểm định chéo GP-07',
  },
  OpenAI: {
    label: 'Họ OpenAI',
    colorClass: 'text-[var(--data-emerald)]',
    gpNote: 'Độc lập kiểm định chéo cho Builder họ Google',
  },
  Multi: {
    label: 'Họ Multi',
    colorClass: 'text-[var(--accent-kicker)]',
    gpNote: 'Đa mô hình · Tương thích kiểm định chéo GP-07',
  },
};

export const FleetDirectorySection: React.FC = () => {
  const { dataset, addAgent, updateAgent, deleteAgent, toggleAgentEnabled, pingAgent } = useA2AProtocol();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AgentFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [pingingId, setPingingId] = useState<string | null>(null);
  const [pingFeedback, setPingFeedback] = useState<Record<string, string>>({});

  const familyCounts = {
    Google: dataset.agents.filter((a) => a.provider_family === 'Google').length,
    OpenAI: dataset.agents.filter((a) => a.provider_family === 'OpenAI').length,
    Multi: dataset.agents.filter((a) => a.provider_family === 'Multi').length,
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (agent: A2AAgentCard) => {
    setEditingId(agent.actor_id);
    setForm({
      actor_id: agent.actor_id,
      display_name: agent.display_name,
      model_family: agent.model_family,
      provider_family: agent.provider_family,
      transport: agent.transport,
      endpoint: agent.endpoint,
      rolesText: agent.roles.join(', '),
      permissionsText: agent.permissions.join(', '),
      toolsText: agent.tools.join(', '),
      status: agent.status,
      return_immediately: Boolean(agent.return_immediately),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = form.actor_id.trim().toUpperCase().replace(/\s+/g, '_');
    const cleanName = form.display_name.trim();
    if (!cleanId || !cleanName) {
      setFormError('Vui lòng nhập đầy đủ Actor ID và Tên hiển thị.');
      return;
    }

    if (!editingId && dataset.agents.some((a) => a.actor_id === cleanId)) {
      setFormError(`Actor ID "${cleanId}" đã tồn tại trong nhóm GRP-EXEC-CORE.`);
      return;
    }

    const splitList = (raw: string) =>
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    const roles = splitList(form.rolesText);
    const permissions = splitList(form.permissionsText);
    const tools = splitList(form.toolsText);

    if (editingId) {
      updateAgent(editingId, {
        display_name: cleanName,
        model_family: form.model_family.trim() || 'CUSTOM_MODEL',
        provider_family: form.provider_family,
        transport: form.transport.trim() || 'BRIDGE_QUEUE',
        endpoint: form.endpoint.trim() || 'http://127.0.0.1:8001/a2a',
        roles: roles.length > 0 ? roles : ['SPECIALIST'],
        permissions: permissions.length > 0 ? permissions : ['READ_TASK_ENVELOPE'],
        tools: tools.length > 0 ? tools : ['a2a.send_message'],
        status: form.status,
        return_immediately: form.return_immediately,
      });
    } else {
      const nextAgent: A2AAgentCard = {
        actor_id: cleanId,
        display_name: cleanName,
        group_id: dataset.group.group_id,
        model_family: form.model_family.trim() || 'CUSTOM_MODEL',
        provider_family: form.provider_family,
        transport: form.transport.trim() || 'BRIDGE_QUEUE',
        endpoint: form.endpoint.trim() || 'http://127.0.0.1:8001/a2a',
        return_immediately: form.return_immediately,
        roles: roles.length > 0 ? roles : ['SPECIALIST'],
        permissions: permissions.length > 0 ? permissions : ['READ_TASK_ENVELOPE'],
        tools: tools.length > 0 ? tools : ['a2a.send_message'],
        status: form.status,
        enabled: true,
        latency_ms: 44,
        last_ping_at: new Date().toISOString(),
        protocol_version: 'a2a/v1.0-rc2',
        agent_card_url: `http://127.0.0.1:8001/.well-known/agent-card.json?actor=${cleanId}`,
        isolation_contract: {
          task_in_artifact_out_only: true,
          no_shared_internal_tools: true,
          max_hop: 4,
          cross_family_verifier_required: true,
        },
        description_vi: `Tác nhân bổ sung vào đội hình ${dataset.group.group_id}.`,
        description_en: `Custom agent added to ${dataset.group.group_id}.`,
      };
      addAgent(nextAgent);
    }

    setModalOpen(false);
  };

  const handlePing = async (actorId: string) => {
    setPingingId(actorId);
    const ms = await pingAgent(actorId);
    setPingFeedback((prev) => ({
      ...prev,
      [actorId]: `PONG ${ms}ms · ${new Date().toLocaleTimeString('vi-VN', { hour12: false })}`,
    }));
    setPingingId(null);
  };

  return (
    <section aria-label="Danh bạ Agent GRP-EXEC-CORE" className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
        <div className="space-y-1">
          <h2 className="font-display text-[17px] font-bold text-[var(--text-primary)]">
            01. Danh bạ Agent — Đội hình {dataset.group.group_id}
          </h2>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Quản lý CRUD đội ngũ AI thực thi, kiểm tra độ trễ Test Ping và tách bạch họ mô hình phục vụ kiểm định chéo GP-07:{' '}
            <span className="font-mono-tech text-[var(--data-cyan)] font-semibold">Google ({familyCounts.Google})</span>
            {' · '}
            <span className="font-mono-tech text-[var(--data-emerald)] font-semibold">OpenAI ({familyCounts.OpenAI})</span>
            {' · '}
            <span className="font-mono-tech text-[var(--accent-kicker)] font-semibold">Multi ({familyCounts.Multi})</span>
          </p>
        </div>

        <button
          type="button"
          data-testid="fleet-add-agent-btn"
          onClick={openCreateModal}
          className="h-9 px-3.5 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90"
        >
          <Plus className="w-4 h-4" />
          <span>Thêm Agent</span>
        </button>
      </div>

      {/* Agent Cards Grid */}
      <div
        data-testid="fleet-agent-grid"
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
      >
        {dataset.agents.map((agent) => {
          const family = FAMILY_STYLE[agent.provider_family];
          const statusLevel = !agent.enabled
            ? 'unknown'
            : agent.status === 'ONLINE'
              ? 'nominal'
              : agent.status === 'BUSY'
                ? 'warning'
                : 'accent';

          return (
            <SpotlightCard
              key={agent.actor_id}
              className={`flex flex-col justify-between ${!agent.enabled ? 'opacity-65' : ''}`}
              style={{ padding: 'var(--space-card)' }}
            >
              <div className="space-y-3">
                {/* Top row: Actor ID + Online Status */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-mono-tech text-[14.5px] font-bold text-[var(--text-primary)] truncate">
                      {agent.actor_id}
                    </h3>
                    <p className="text-[13px] text-[var(--text-secondary)] truncate mt-0.5">
                      {agent.display_name}
                    </p>
                  </div>
                  <StatusIndicator
                    label={agent.enabled ? agent.status : 'OFFLINE'}
                    level={statusLevel}
                  />
                </div>

                {/* Cross-Family GP-07 Indicator (Clean Unboxed Typographic Row) */}
                <div className="px-2.5 py-2 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[12px] space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-mono-tech font-bold ${family.colorClass}`}>
                      {family.label} · {agent.model_family}
                    </span>
                    <ShieldCheck className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
                  </div>
                  <div className="text-[11.5px] text-[var(--text-muted)]">{family.gpNote}</div>
                </div>

                {/* Transport & Roles */}
                <div className="space-y-1.5 text-[12px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-muted)]">Transport</span>
                    <span className="font-mono-tech text-[var(--text-primary)] truncate">
                      {agent.transport}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--text-muted)]">Độ trễ gần nhất</span>
                    <span className="font-mono-tech tabular-nums text-[var(--text-primary)]">
                      {agent.latency_ms}ms
                    </span>
                  </div>
                  <div className="pt-1 text-[var(--text-secondary)] font-mono-tech text-[11.5px] leading-snug">
                    {agent.roles.join(' · ')}
                  </div>
                </div>

                {pingFeedback[agent.actor_id] && (
                  <div
                    data-testid={`ping-result-${agent.actor_id}`}
                    className="font-mono-tech text-[11.5px] text-[var(--status-ok)]"
                  >
                    ✓ {pingFeedback[agent.actor_id]}
                  </div>
                )}
              </div>

              {/* CRUD + Ping Action Bar */}
              <div className="mt-4 pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-1.5 flex-wrap">
                <button
                  type="button"
                  data-testid={`ping-agent-${agent.actor_id}`}
                  onClick={() => void handlePing(agent.actor_id)}
                  disabled={pingingId === agent.actor_id}
                  className="h-8 px-2.5 border border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[12px] font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <Activity className="w-3.5 h-3.5 text-[var(--data-emerald)]" />
                  <span>{pingingId === agent.actor_id ? 'Đang ping...' : 'Test Ping'}</span>
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    data-testid={`edit-agent-${agent.actor_id}`}
                    onClick={() => openEditModal(agent)}
                    aria-label={`Sửa ${agent.actor_id}`}
                    title="Sửa cấu hình Agent"
                    className="h-8 px-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:bg-[var(--bg-hover)] text-[12px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Sửa</span>
                  </button>

                  <button
                    type="button"
                    data-testid={`toggle-agent-${agent.actor_id}`}
                    onClick={() => toggleAgentEnabled(agent.actor_id)}
                    aria-label={`${agent.enabled ? 'Tắt' : 'Bật'} ${agent.actor_id}`}
                    title={agent.enabled ? 'Tạm tắt Agent' : 'Bật lại Agent'}
                    className={`h-8 px-2 border text-[12px] inline-flex items-center gap-1 cursor-pointer ${
                      agent.enabled
                        ? 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        : 'border-[var(--status-ok)] bg-[var(--status-ok-bg)] text-[var(--status-ok)]'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    <span>{agent.enabled ? 'Tắt' : 'Bật'}</span>
                  </button>

                  <button
                    type="button"
                    data-testid={`delete-agent-${agent.actor_id}`}
                    onClick={() => deleteAgent(agent.actor_id)}
                    aria-label={`Xóa ${agent.actor_id}`}
                    title="Xóa Agent khỏi danh bạ"
                    className="h-8 w-8 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--status-danger)] hover:text-[var(--status-danger)] text-[var(--text-muted)] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </SpotlightCard>
          );
        })}
      </div>

      {/* Add / Edit Agent Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? `Sửa Agent ${editingId}` : 'Thêm Agent mới vào GRP-EXEC-CORE'}
          data-testid="fleet-agent-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div className="fixed inset-0 bg-black/70" onClick={() => setModalOpen(false)} aria-hidden="true" />
          <form
            onSubmit={handleSave}
            className="relative z-10 w-full max-w-lg bg-[var(--bg-surface)] border border-[var(--border-strong)] p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
              <h3 className="font-display text-[16px] font-bold text-[var(--text-primary)]">
                {editingId ? `Chỉnh sửa Agent · ${editingId}` : 'Thêm Agent mới vào GRP-EXEC-CORE'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Đóng biểu mẫu"
                className="w-8 h-8 inline-flex items-center justify-center border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 border border-[var(--status-danger)] bg-[var(--status-danger-bg)] text-[12.5px] text-[var(--status-danger)]">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0 max-w-full overflow-hidden">
              <label className="block space-y-1 min-w-0 max-w-full overflow-hidden">
                <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Actor ID *</span>
                <input
                  type="text"
                  data-testid="agent-form-id"
                  value={form.actor_id}
                  disabled={Boolean(editingId)}
                  onChange={(e) => setForm((f) => ({ ...f, actor_id: e.target.value }))}
                  placeholder="CLAUDE_EXEC"
                  className="w-full h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[13px] text-[var(--text-primary)] disabled:opacity-60"
                />
              </label>

              <label className="block space-y-1 min-w-0 max-w-full overflow-hidden">
                <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Tên hiển thị *</span>
                <input
                  type="text"
                  data-testid="agent-form-name"
                  value={form.display_name}
                  onChange={(e) => setForm((f) => ({ ...f, display_name: e.target.value }))}
                  placeholder="Security Auditor Worker"
                  className="w-full h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)]"
                />
              </label>

              <label className="block space-y-1 min-w-0 max-w-full overflow-hidden">
                <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Họ AI (Phân tách GP-07)</span>
                <select
                  value={form.provider_family}
                  onChange={(e) => setForm((f) => ({ ...f, provider_family: e.target.value as A2AProviderFamily }))}
                  className="w-full max-w-full min-w-0 truncate h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[13px] text-[var(--text-primary)]"
                >
                  <option value="Google">Google</option>
                  <option value="OpenAI">OpenAI</option>
                  <option value="Multi">Multi</option>
                </select>
              </label>

              <label className="block space-y-1 min-w-0 max-w-full overflow-hidden">
                <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Model Family</span>
                <input
                  type="text"
                  value={form.model_family}
                  onChange={(e) => setForm((f) => ({ ...f, model_family: e.target.value }))}
                  placeholder="OPENAI_GPT"
                  className="w-full h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[13px] text-[var(--text-primary)]"
                />
              </label>

              <label className="block space-y-1 min-w-0 max-w-full overflow-hidden">
                <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Transport</span>
                <input
                  type="text"
                  value={form.transport}
                  onChange={(e) => setForm((f) => ({ ...f, transport: e.target.value }))}
                  placeholder="BRIDGE_QUEUE"
                  className="w-full h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[13px] text-[var(--text-primary)]"
                />
              </label>

              <label className="block space-y-1 min-w-0 max-w-full overflow-hidden">
                <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Trạng thái</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as A2AAgentStatus }))}
                  className="w-full max-w-full min-w-0 truncate h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[13px] text-[var(--text-primary)]"
                >
                  <option value="ONLINE">ONLINE</option>
                  <option value="BUSY">BUSY</option>
                  <option value="IDLE">IDLE</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Endpoint</span>
              <input
                type="text"
                value={form.endpoint}
                onChange={(e) => setForm((f) => ({ ...f, endpoint: e.target.value }))}
                className="w-full h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12.5px] text-[var(--text-primary)]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[12px] font-semibold text-[var(--text-secondary)]">Roles (phân cách bằng dấu phẩy)</span>
              <input
                type="text"
                value={form.rolesText}
                onChange={(e) => setForm((f) => ({ ...f, rolesText: e.target.value }))}
                className="w-full h-9 px-2.5 bg-[var(--bg-canvas)] border border-[var(--border-hairline)] font-mono-tech text-[12.5px] text-[var(--text-primary)]"
              />
            </label>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border-hairline)]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 px-3.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[13px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                data-testid="agent-form-submit"
                className="h-9 px-4 bg-[var(--accent-primary)] text-[var(--accent-primary-ink)] text-[13px] font-bold cursor-pointer hover:opacity-90"
              >
                {editingId ? 'Lưu thay đổi' : 'Thêm vào đội hình'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
